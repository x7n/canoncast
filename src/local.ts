import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { invoke, type Grant } from "./kernel.js";
import { briefing } from "./plugins/brief.js";
import { intake } from "./plugins/intake.js";
import {
  canon,
  groups,
  initial,
  prepare,
  record,
  singleLine,
  validateCapturedAt,
  workspace,
  type Entry,
} from "./workspace.js";

export class Invalid extends Error {}
class PluginFailure extends Error {}
const now = () => new Date().toISOString();

function nextRevision(current: number) {
  if (
    !Number.isSafeInteger(current) ||
    current < 1 ||
    current >= Number.MAX_SAFE_INTEGER
  )
    throw new Invalid();
  return current + 1;
}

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
        if (version !== 0 && version !== 1 && version !== 2)
          throw Error("Unsupported workspace schema");
        if (version !== 0) {
          // Fail before upgrading a partial database or treating absent grants as disabled.
          this.db.prepare("SELECT id,name FROM spaces LIMIT 0");
          this.db.prepare(
            "SELECT space,revision,captured,draft,enabled FROM revisions LIMIT 0",
          );
          this.db.prepare(
            "SELECT seq,space,revision,time,execution,plugin,transition,api,actor FROM events LIMIT 0",
          );
        }
        if (version === 2) {
          this.db.prepare("SELECT sample,source,intake FROM spaces LIMIT 0");
          this.db.prepare("SELECT item,itemRevision FROM events LIMIT 0");
          this.db.prepare("SELECT space,id,entry FROM items LIMIT 0");
          this.db.prepare("SELECT key,space FROM selection LIMIT 0");
          return;
        }
        if (version === 0) {
          this.db.exec(`
            CREATE TABLE spaces(id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL) STRICT;
            CREATE TABLE revisions(space TEXT REFERENCES spaces, revision INTEGER, captured TEXT, draft TEXT, enabled INTEGER, PRIMARY KEY(space, revision)) STRICT;
            CREATE TABLE events(seq INTEGER PRIMARY KEY, space TEXT, revision INTEGER, time TEXT, execution TEXT, plugin TEXT, transition TEXT, api INTEGER, actor TEXT,
              FOREIGN KEY(space, revision) REFERENCES revisions(space, revision)) STRICT;
            CREATE INDEX history ON events(space,seq);`);
        }
        this.db.exec(`
          ALTER TABLE spaces ADD COLUMN sample INTEGER DEFAULT 1;
          ALTER TABLE spaces ADD COLUMN source TEXT;
          UPDATE spaces SET source=id;
          ALTER TABLE spaces ADD COLUMN intake TEXT;
          ALTER TABLE events ADD COLUMN item TEXT;
          ALTER TABLE events ADD COLUMN itemRevision INTEGER;
          CREATE TABLE items(space TEXT REFERENCES spaces, id TEXT, entry TEXT NOT NULL, PRIMARY KEY(space,id)) STRICT;
          CREATE TABLE selection(key INTEGER PRIMARY KEY CHECK(key=1), space TEXT REFERENCES spaces) STRICT;
          PRAGMA user_version=2;`);
        if (!this.db.prepare("SELECT 1 FROM spaces LIMIT 1").get())
          this.create(canon());
        else {
          // Every v1 workspace was a token example. Preserve its ID and current edits.
          for (const { id } of this.db.prepare("SELECT id FROM spaces").all()) {
            const latest = this.latest(String(id));
            validateCapturedAt(String(latest.captured));
            if (
              !Number.isSafeInteger(latest.revision) ||
              Number(latest.revision) < 1 ||
              (latest.enabled !== 0 && latest.enabled !== 1)
            )
              throw new Invalid();
            for (const item of canon().items) {
              if (item.id === "tokens") {
                item.draft = validateDraft(JSON.parse(String(latest.draft)));
                item.revision = Number(latest.revision);
                item.capturedAt = String(latest.captured);
              }
              this.insert(String(id), item);
            }
          }
          this.db.exec(
            "UPDATE events SET item='tokens', itemRevision=revision WHERE transition IN ('started','completed','failed','denied')",
          );
        }
        this.db.exec(
          "INSERT INTO selection SELECT 1,id FROM spaces ORDER BY rowid LIMIT 1",
        );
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
  private latest(id: string) {
    const row = this.db
      .prepare(
        "SELECT * FROM revisions WHERE space=? ORDER BY revision DESC LIMIT 1",
      )
      .get(id);
    if (!row) throw new Invalid();
    return row;
  }
  private insert(id: string, item: Entry) {
    this.db
      .prepare("INSERT INTO items VALUES(?,?,?)")
      .run(id, item.id, JSON.stringify(item));
  }
  private create(space: ReturnType<typeof workspace>) {
    const { id, name, sample, items } = space;
    this.db
      .prepare("INSERT INTO spaces(id,name,sample,source) VALUES(?,?,?,?)")
      .run(id, name, Number(sample), sample ? randomUUID() : id);
    this.db
      .prepare(
        "INSERT INTO revisions(space,revision,captured,draft,enabled) VALUES(?,1,?,?,1)",
      )
      .run(id, now(), JSON.stringify(space));
    for (const item of items) this.insert(id, item);
    return id;
  }

  request(input: Record<string, unknown>) {
    return this.transaction(() => {
      const spaces = () =>
        this.db
          .prepare(
            "SELECT id,name,(SELECT count(*) FROM items WHERE space=spaces.id) AS count FROM spaces ORDER BY rowid",
          )
          .all();
      const { action } = input;
      let id = input.id;
      if (action === "create") {
        if (typeof input.name !== "string") throw new Invalid();
        const name = input.name.replace(/[\s\u0085]+/g, " ").trim();
        if (
          !name ||
          name.length > 64 ||
          /[\x00-\x1f]/.test(name) ||
          spaces().some(
            (s) =>
              String(s.name)
                .replace(/[\s\u0085]+/g, " ")
                .trim()
                .toLowerCase() === name.toLowerCase(),
          )
        )
          throw new Invalid();
        id = this.create(workspace(name));
      }
      if (action === "open" && id === undefined)
        id = this.db.prepare("SELECT space FROM selection").get()?.space;
      if (typeof id !== "string") throw new Invalid();
      const scope = id;
      const row = this.latest(scope);
      const meta = this.db
        .prepare("SELECT * FROM spaces WHERE id=?")
        .get(scope)!;
      const space = workspace(String(meta.name), scope);
      space.sample = meta.sample === 1;
      if (meta.intake) space.intake = JSON.parse(String(meta.intake));
      space.items = this.db
        .prepare("SELECT entry FROM items WHERE space=? ORDER BY rowid DESC")
        .all(scope)
        .map((row) => JSON.parse(String(row.entry)));
      let revision = Number(row.revision);
      let enabled = row.enabled === 1;
      const actor = "local-reviewer";
      const execution = randomUUID();
      const item = space.items.find((entry) => entry.id === input.item);
      const log = (plugin: string, transition: string) =>
        this.db
          .prepare(
            "INSERT INTO events(seq,space,revision,time,execution,plugin,transition,api,actor,item,itemRevision) VALUES((SELECT COALESCE(MAX(seq),0)+1 FROM events),?,?,?,?,?,?,1,?,?,?)",
          )
          .run(
            scope,
            revision,
            now(),
            execution,
            plugin,
            transition,
            actor,
            action === "run" ? item!.id : null,
            action === "run" ? item!.revision : null,
          );
      let result, failure;
      if (action === "create" || action === "open") {
        this.db
          .prepare("INSERT OR REPLACE INTO selection(key,space) VALUES(1,?)")
          .run(scope);
        if (action === "create") log(briefing.id, "enabled");
      } else {
        if (input.revision !== revision) throw new Invalid();
        if (action === "run") {
          if (!item || !groups.Work.some((kind) => kind === item.kind))
            throw new Invalid();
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
              throw new PluginFailure(
                plugin.id === briefing.id && !enabled
                  ? "Enable Cited fields with the toggle action to generate a brief."
                  : "Plugin access denied. Check history.",
              );
            }
            log(plugin.id, "started");
            let output;
            try {
              output = invoke(access, plugin, data);
            } catch {
              log(plugin.id, "failed");
              throw new PluginFailure(plugin.id + " failed. Check history.");
            }
            log(plugin.id, "completed");
            return output;
          };
          try {
            result = prepare(
              item.draft,
              String(item.revision),
              item.capturedAt,
              {
                workspace: space.name,
                itemId: item.id,
                workspaceRevision: revision,
                sourcePrefix: space.sample ? meta.source + "-" : "",
                title: item.title,
                kind: item.kind,
                example: space.sample && item.id === "tokens",
              },
              grant,
              run,
            );
          } catch (error) {
            if (!(error instanceof PluginFailure)) throw error;
            failure = error.message;
          }
        } else {
          revision = nextRevision(revision);
          let change;
          if (action === "toggle") {
            enabled = !enabled;
            change = { enabled };
          } else if (action === "save") {
            if (!item || !groups.Work.some((kind) => kind === item.kind))
              throw new Invalid();
            const draft = validateDraft(input.draft);
            if (
              item.id !== "tokens" &&
              (singleLine(item.title) === singleLine(item.draft.problem) ||
                item.title === "Untitled work")
            )
              item.title = singleLine(draft.problem) || "Untitled work";
            item.draft = draft;
            item.revision = nextRevision(item.revision);
            item.capturedAt = now();
            this.db
              .prepare("UPDATE items SET entry=? WHERE space=? AND id=?")
              .run(JSON.stringify(item), scope, item.id);
            change = item;
          } else if (action === "intake" || action === "add") {
            const data = input.intake as typeof space.intake;
            if (
              !data ||
              ![data.title, data.detail, data.kind, data.parent].every(
                (value) => typeof value === "string" && value.length <= 10000,
              ) ||
              (data.kind &&
                !Object.values(groups)
                  .flat()
                  .some((kind) => kind === data.kind)) ||
              (data.parent &&
                !space.items.some(
                  (candidate) =>
                    candidate.id === data.parent &&
                    candidate.kind === "Initiative",
                ))
            )
              throw new Invalid();
            const { title, detail, kind, parent } = data;
            if (action === "add") {
              if (
                // A type change must not silently discard a saved initiative.
                (input.consumeIntake === true &&
                  space.intake.parent &&
                  !parent) ||
                !singleLine(title) ||
                !kind ||
                (parent && !groups.Work.some((k) => k === kind))
              )
                throw new Invalid();
              if (
                kind === "Initiative" &&
                space.items.some(
                  (i) =>
                    i.kind === kind &&
                    singleLine(i.title).toLowerCase().replace(/\s+/g, " ") ===
                      singleLine(title).toLowerCase().replace(/\s+/g, " "),
                )
              )
                throw new Invalid();
              const created = record(
                kind,
                title.trim(),
                detail.trim(),
                parent ? [parent] : [],
              );
              this.insert(scope, created);
              space.items.unshift(created);
              const pending = space.intake;
              if (
                input.consumeIntake === true ||
                (pending.title === title &&
                  pending.detail === detail &&
                  pending.kind === kind &&
                  pending.parent === parent)
              )
                space.intake = workspace(space.name, scope).intake;
              change = created;
            } else change = space.intake = { title, detail, kind, parent };
            this.db
              .prepare("UPDATE spaces SET intake=? WHERE id=?")
              .run(JSON.stringify(space.intake), scope);
          } else throw new Invalid();
          this.db
            .prepare(
              "INSERT INTO revisions(space,revision,captured,draft,enabled) VALUES(?,?,?,?,?)",
            )
            .run(
              scope,
              revision,
              now(),
              JSON.stringify(change),
              Number(enabled),
            );
          if (action === "toggle")
            log(briefing.id, enabled ? "enabled" : "disabled");
        }
      }
      const history = this.db.prepare(
        "SELECT * FROM events WHERE space=? ORDER BY seq DESC LIMIT 50",
      );
      history.setReadBigInts(true);
      const events = history.all(scope);
      for (const event of events) {
        for (const [name, value] of Object.entries(event)) {
          if (typeof value === "bigint")
            event[name] = Number.isSafeInteger(Number(value))
              ? Number(value)
              : value.toString();
        }
      }
      return {
        id,
        spaces: spaces(),
        revision,
        space,
        enabled,
        events,
        result,
        failure,
      };
    });
  }
}
