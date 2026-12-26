import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { invoke, type Grant } from "./kernel.js";
import { briefing } from "./plugins/brief.js";
import { intake } from "./plugins/intake.js";
import { initial, prepare } from "./workspace.js";

export class Invalid extends Error {}
class PluginFailure extends Error {}
const now = () => new Date().toISOString();

function validateDraft(value: unknown) {
  if (!value || typeof value !== "object") throw new Invalid();
  const draft = { ...initial };
  for (const key of Object.keys(initial) as (keyof typeof initial)[]) {
    const field = (value as Record<string, unknown>)[key];
    if (typeof field !== "string" || field.length > 10000) throw new Invalid();
    draft[key] = field;
  }
  return draft;
}

export class Local {
  private db: DatabaseSync;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    try {
      this.transaction(() => {
        const version = this.db
          .prepare("PRAGMA user_version")
          .get()?.user_version;
        if (version === 0) {
          this.db.exec(`
            CREATE TABLE spaces(id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL) STRICT;
            CREATE TABLE revisions(space TEXT REFERENCES spaces, revision INTEGER, captured TEXT, draft TEXT, enabled INTEGER, PRIMARY KEY(space, revision)) STRICT;
            CREATE TABLE events(seq INTEGER PRIMARY KEY, space TEXT, revision INTEGER, time TEXT, execution TEXT, plugin TEXT, transition TEXT, api INTEGER, actor TEXT,
              FOREIGN KEY(space, revision) REFERENCES revisions(space, revision)) STRICT;
            CREATE INDEX history ON events(space,seq);
            PRAGMA user_version=1;`);
          this.create("Canon Cast");
        } else if (version !== 1) throw Error("Unsupported workspace schema");
      });
    } catch (error) {
      this.close();
      throw error;
    }
  }
  close() {
    this.db.close();
  }
  private transaction<T>(work: () => T) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  private create(name: string) {
    const id = randomUUID();
    this.db.prepare("INSERT INTO spaces VALUES(?,?)").run(id, name);
    this.db
      .prepare("INSERT INTO revisions VALUES(?,1,?,?,1)")
      .run(id, now(), JSON.stringify(initial));
    return id;
  }

  request(input: Record<string, unknown>) {
    return this.transaction(() => {
      const spaces = () =>
        this.db.prepare("SELECT id,name FROM spaces ORDER BY rowid").all();
      const { action } = input;
      if (action === "list") return { spaces: spaces() };
      let id = input.id;
      if (action === "create") {
        if (typeof input.name !== "string") throw new Invalid();
        const name = input.name.trim().replace(/ +/g, " ");
        if (
          !name ||
          name.length > 48 ||
          /[\x00-\x1f]/.test(name) ||
          this.db.prepare("SELECT 1 FROM spaces WHERE name=?").get(name)
        )
          throw new Invalid();
        id = this.create(name);
      }
      if (typeof id !== "string") throw new Invalid();
      const scope = id;
      const row = this.db
        .prepare(
          "SELECT * FROM revisions WHERE space=? ORDER BY revision DESC LIMIT 1",
        )
        .get(scope);
      if (!row) throw new Invalid();
      let revision = Number(row.revision);
      let draft = validateDraft(JSON.parse(String(row.draft)));
      let enabled = row.enabled === 1;
      const actor = "local-reviewer";
      const execution = randomUUID();
      const log = (plugin: string, transition: string) =>
        this.db
          .prepare(
            "INSERT INTO events(space,revision,time,execution,plugin,transition,api,actor) VALUES(?,?,?,?,?,?,1,?)",
          )
          .run(scope, revision, now(), execution, plugin, transition, actor);
      let result, failure;
      if (action === "create") log(briefing.id, "enabled");
      else if (action !== "open") {
        if (input.revision !== revision) throw new Invalid();
        if (action === "save" || action === "toggle") {
          if (action === "save") draft = validateDraft(input.draft);
          else enabled = !enabled;
          this.db
            .prepare("INSERT INTO revisions VALUES(?,?,?,?,?)")
            .run(
              scope,
              ++revision,
              now(),
              JSON.stringify(draft),
              Number(enabled),
            );
          if (action === "toggle")
            log(briefing.id, enabled ? "enabled" : "disabled");
        } else if (action === "run") {
          const grant: Grant = {
            actor,
            scope,
            allowed: enabled
              ? ["snapshot.read", "brief.render"]
              : ["snapshot.read"],
          };
          // Only these built-ins are registered. Pin the capability per identity.
          const run: typeof invoke = (access, plugin, data) => {
            const expected =
              plugin.id === intake.id
                ? "snapshot.read"
                : plugin.id === briefing.id
                  ? "brief.render"
                  : null;
            if (
              plugin.api !== 1 ||
              expected !== plugin.capability ||
              !grant.allowed.includes(plugin.capability)
            ) {
              log(plugin.id, "denied");
              throw new PluginFailure();
            }
            log(plugin.id, "started");
            let output;
            try {
              output = invoke(access, plugin, data);
            } catch {
              log(plugin.id, "failed");
              throw new PluginFailure();
            }
            log(plugin.id, "completed");
            return output;
          };
          try {
            result = prepare(
              draft,
              String(revision),
              String(row.captured),
              grant,
              run,
            );
          } catch (error) {
            if (!(error instanceof PluginFailure)) throw error;
            failure = enabled
              ? "Plugin failed. Check history."
              : "Enable Cited fields in Plugins to generate a brief.";
          }
        } else throw new Invalid();
      }
      const events = this.db
        .prepare(
          "SELECT * FROM events WHERE space=? ORDER BY seq DESC LIMIT 50",
        )
        .all(scope);
      return {
        id,
        spaces: spaces(),
        revision,
        draft,
        enabled,
        events,
        result,
        failure,
      };
    });
  }
}
