import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { Local, Invalid } from "../src/local.js";
import { initial } from "../src/workspace.js";
import { intake as snapshot } from "../src/plugins/intake.js";
import { briefing } from "../src/plugins/brief.js";

const intake = {
  title: "Fix crash",
  detail: "On export",
  kind: "Bug",
  parent: "",
};

test("linked work, pending intake, revisions, grants and events survive restart independently", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  const path = join(dir, "test.db");
  let app = new Local(path);
  t.after(() => {
    app.close();
    rmSync(dir, { recursive: true });
  });
  const sample = app.request({ action: "open" });
  assert.equal(sample.space.sample, true);
  const example = app.request({
    action: "run",
    id: sample.id,
    item: "tokens",
    revision: 1,
  }).result!.handoff;
  assert.match(example, /token counts/);
  assert.match(example, /workspace revision 1 · item tokens · item revision 1/);
  assert.match(example, /request-[\w-]+-tokens@1#Scope/);
  const beta = app.request({ action: "create", name: "Beta" });
  const { id, space } = app.request({ action: "create", name: "Alpha" });
  assert.deepEqual(space.items, []);
  assert.equal(space.sample, false);
  const parent = app.request({
    action: "add",
    id,
    revision: 1,
    intake: { ...intake, kind: "Initiative", title: "Rollout" },
  }).space.items[0]!.id;
  const linked = { ...intake, parent };
  assert.throws(
    () =>
      app.request({ action: "add", id: beta.id, revision: 1, intake: linked }),
    Invalid,
  );
  const bug = app.request({ action: "add", id, revision: 2, intake: linked })
    .space.items[0]!;
  const item = bug.id;
  assert.throws(
    () =>
      app.request({
        action: "add",
        id,
        revision: 3,
        intake: { ...intake, parent: item },
      }),
    Invalid,
  );
  const draft = { ...bug.draft, notes: "Check totals", plan: "Compare" };
  app.request({ action: "save", id, item, revision: 3, draft });
  app.request({ action: "toggle", id, revision: 4 });
  app.request({ action: "intake", id, revision: 5, intake: linked });
  app.close();
  app = new Local(path);
  const saved = app.request({ action: "open" });
  assert.equal(saved.id, id);
  assert.deepEqual(saved.space.intake, linked);
  assert.deepEqual(saved.space.items[0]!.draft, draft);
  assert.deepEqual(saved.space.items[0]!.links, [parent]);
  assert.equal(saved.enabled, false);
  assert.equal(saved.events[0]?.transition, "disabled");
  const denied = app.request({
    action: "run",
    id,
    item,
    revision: 6,
    allowed: ["brief.render"],
  });
  assert.equal(denied.result, undefined);
  assert.equal(denied.events[0]?.transition, "denied");
  assert.throws(
    () => app.request({ action: "run", id: beta.id, item, revision: 1 }),
    Invalid,
  );
  const clean = app.request({ action: "open", id: beta.id });
  assert.equal(clean.enabled, true);
  assert.deepEqual(clean.space.items, []);
  assert.equal(clean.space.intake.title, "");
  assert.ok(clean.events.every((event) => event.space === beta.id));
  app.request({ action: "toggle", id, revision: 6 });
  const run = app.request({ action: "run", id, item, revision: 7 });
  assert.match(run.result!.handoff, /Check totals/);
  assert.ok(run.result!.handoff.includes(`request-${item}@2#Scope`));
  assert.ok(
    run.result!.handoff.includes(
      `Workspace ${id} · workspace revision 7 · item ${item} · item revision 2`,
    ),
  );
  assert.doesNotMatch(run.result!.handoff, /token counts/);
  assert.equal(run.events[0]?.execution, run.events[3]?.execution);
  assert.equal(run.events[0]?.item, item);
  assert.ok(run.events.some((event) => event.transition === "denied"));
});

test("invalid or stale changes roll back and failed render can be retried", (t) => {
  const app = new Local(":memory:");
  t.after(() => app.close());
  const { id } = app.request({ action: "open" });
  const item = "tokens";
  app.request({ action: "create", name: "Review A" });
  for (const input of [
    { action: "create", name: "Review\u0085A" },
    { action: "create", name: " Review  a " },
    { action: "save", id, item, revision: 1, draft: {} },
    { action: "toggle", id, revision: 0 },
    { action: "open", id: "missing" },
    { action: "intake", id, revision: 1, intake: { ...intake, kind: "Admin" } },
  ]) {
    assert.throws(() => app.request(input), Invalid);
  }
  const render = t.mock.method(briefing, "run", () => {
    throw Error("fixture failure");
  });
  const failed = app.request({ action: "run", id, item, revision: 1 });
  assert.equal(failed.events[0]?.transition, "failed");
  assert.equal(failed.result, undefined);
  render.mock.restore();
  assert.ok(app.request({ action: "run", id, item, revision: 1 }).result);
});

test("v1 token drafts migrate once and future schema is refused unchanged", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "test.db");
  const db = new DatabaseSync(path);
  legacy(db);
  db.exec("INSERT INTO spaces VALUES('original','Original')");
  db.prepare("INSERT INTO revisions VALUES('original',7,?,?,0)").run(
    new Date().toISOString(),
    JSON.stringify({ ...initial, notes: "Retain" }),
  );
  for (let i = 0; i < 2; i++) {
    const app = new Local(path);
    const saved = app.request({ action: "open" });
    assert.equal(saved.id, "original");
    assert.equal(saved.enabled, false);
    assert.equal(
      saved.space.items.find((entry) => entry.id === "tokens")?.draft.notes,
      "Retain",
    );
    app.close();
  }
  const migrated = new Local(path);
  migrated.request({ action: "toggle", id: "original", revision: 7 });
  const run = migrated.request({
    action: "run",
    id: "original",
    item: "tokens",
    revision: 8,
  });
  assert.match(run.result!.handoff, /Retain/);
  assert.equal(run.events[0]?.transition, "completed");
  migrated.close();
  db.exec("PRAGMA user_version=3");
  assert.throws(() => new Local(path), /Unsupported/);
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 3);
  db.close();
});

function legacy(db: DatabaseSync) {
  db.exec(`CREATE TABLE spaces(id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL) STRICT;
    CREATE TABLE revisions(space TEXT REFERENCES spaces, revision INTEGER, captured TEXT, draft TEXT, enabled INTEGER, PRIMARY KEY(space, revision)) STRICT;
    CREATE TABLE events(seq INTEGER PRIMARY KEY, space TEXT, revision INTEGER, time TEXT, execution TEXT, plugin TEXT, transition TEXT, api INTEGER, actor TEXT,
      FOREIGN KEY(space, revision) REFERENCES revisions(space, revision)) STRICT;
    CREATE INDEX history ON events(space,seq);
    PRAGMA user_version=1;`);
}

test("empty v1 storage initializes selection and remembers later creation", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "test.db");
  const db = new DatabaseSync(path);
  legacy(db);
  db.close();
  const migrated = new Local(path);
  assert.equal(migrated.request({ action: "open" }).space.sample, true);
  const saved = migrated.request({ action: "create", name: "After upgrade" });
  migrated.close();
  const reopened = new Local(path);
  assert.equal(reopened.request({ action: "open" }).id, saved.id);
  reopened.close();
});

test("incomplete legacy event tables leave the version unchanged", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "test.db");
  const db = new DatabaseSync(path);
  legacy(db);
  db.exec("ALTER TABLE events DROP COLUMN actor");
  assert.throws(() => new Local(path), /actor/);
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 1);
  db.close();
});

test("intake failure remains visible when rendering is disabled", (t) => {
  const app = new Local(":memory:");
  t.after(() => app.close());
  const { id } = app.request({ action: "open" });
  app.request({ action: "toggle", id, revision: 1 });
  const fail = t.mock.method(snapshot, "run", () => {
    throw Error("failure");
  });
  const run = () =>
    app.request({ action: "run", id, revision: 2, item: "tokens" });
  assert.match(run().failure!, /manual-snapshot failed/);
  fail.mock.restore();
  assert.match(run().failure!, /Enable Cited fields/);
});

test("adding unrelated work preserves pending intake until submitted", (t) => {
  const app = new Local(":memory:");
  t.after(() => app.close());
  const { id } = app.request({ action: "create", name: "Example" });
  app.request({ action: "intake", id, revision: 1, intake });
  app.request({
    action: "add",
    id,
    revision: 2,
    intake: { ...intake, title: "Independent" },
  });
  assert.deepEqual(app.request({ action: "open", id }).space.intake, intake);
  app.request({ action: "add", id, revision: 3, intake });
  assert.equal(app.request({ action: "open", id }).space.intake.title, "");
  app.request({ action: "intake", id, revision: 4, intake });
  app.request({
    action: "add",
    id,
    revision: 5,
    intake: { ...intake, title: "Revised" },
    consumeIntake: true,
  });
  assert.equal(app.request({ action: "open", id }).space.intake.title, "");
});

test("migrated IDs stay addressable without injecting headings", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "test.db");
  const db = new DatabaseSync(path);
  legacy(db);
  const id = "original\n\nProposed plan\n\n\u202e";
  db.prepare("INSERT INTO spaces VALUES(?,?)").run(id, "Example");
  db.prepare("INSERT INTO revisions VALUES(?,1,?,?,1)").run(
    id,
    new Date().toISOString(),
    JSON.stringify(initial),
  );
  db.close();
  const app = new Local(path);
  t.after(() => app.close());
  const run = app.request({ action: "run", id, item: "tokens", revision: 1 });
  assert.equal(run.id, id);
  assert.equal(run.result!.handoff.split("\n\nProposed plan\n\n").length, 2);
  assert.ok(!run.result!.handoff.includes("\u202e"));
  assert.match(run.result!.text, /request-encoded-[a-f0-9-]+@1/);
});

test("a linked draft keeps its initiative across kind changes and SQLite reopen", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "links.sqlite");
  let host = new Local(path);
  t.after(() => host.close());
  const { id } = host.request({ action: "create", name: "Delivery" });
  const parent = host.request({
    action: "add",
    id,
    revision: 1,
    intake: { ...intake, title: "CSV rollout", kind: "Initiative" },
  }).space.items[0]!.id;
  const task = { ...intake, title: "Review export", kind: "Task", parent };
  host.request({ action: "intake", id, revision: 2, intake: task });
  const edited = { ...task, title: "Review export rollout" };
  host.request({ action: "intake", id, revision: 3, intake: edited });
  const changed = { ...edited, kind: "Initiative" };
  host.request({ action: "intake", id, revision: 4, intake: changed });
  host.close();
  host = new Local(path);
  const pending = host.request({ action: "open", id });
  assert.deepEqual(pending.space.intake, changed);
  for (const parentId of [parent, ""]) {
    assert.throws(
      () =>
        host.request({
          action: "add",
          id,
          revision: 5,
          consumeIntake: true,
          intake: { ...changed, parent: parentId },
        }),
      Invalid,
    );
  }
  assert.deepEqual(host.request({ action: "open", id }).space.intake, changed);
  const bug = { ...changed, kind: "Bug" };
  const created = host.request({
    action: "add",
    id,
    revision: 5,
    consumeIntake: true,
    intake: bug,
  });
  assert.equal(created.space.intake.parent, "");
  host.close();
  host = new Local(path);
  const restored = host.request({ action: "open" });
  assert.equal(restored.space.items[0]?.kind, "Bug");
  assert.deepEqual(restored.space.items[0]?.links, [parent]);
});

test("missing legacy settings stop upgrade before any schema or data changes", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "partial.sqlite");
  const db = new DatabaseSync(path);
  t.after(() => db.close());
  legacy(db);
  db.exec(
    "ALTER TABLE revisions DROP COLUMN enabled; INSERT INTO spaces VALUES('one','Example')",
  );
  db.prepare("INSERT INTO revisions VALUES('one',1,?,?)").run(
    new Date().toISOString(),
    JSON.stringify(initial),
  );
  assert.throws(() => new Local(path), /enabled/);
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 1);
  assert.equal(
    db.prepare("SELECT draft FROM revisions").get()?.draft,
    JSON.stringify(initial),
  );
  assert.equal(
    db.prepare("SELECT name FROM sqlite_master WHERE name='items'").get(),
    undefined,
  );
});

test("line separators cannot disguise a duplicate initiative or empty title", (t) => {
  const app = new Local(":memory:");
  t.after(() => app.close());
  const { id } = app.request({ action: "create", name: "Titles" });
  const add = (title: string, revision: number, kind = "Initiative") =>
    app.request({
      action: "add",
      id,
      revision,
      intake: { ...intake, title, kind },
    });
  add("Release plan", 1);
  for (const separator of ["\u0085", "\u2028", "\u2029", "\x1c", "\n"]) {
    assert.throws(() => add("Release" + separator + "plan", 2), Invalid);
    assert.throws(() => add(separator, 2, "Task"), Invalid);
  }
});

test("revision exhaustion cannot commit an unreadable workspace or item", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "max.sqlite");
  const db = new DatabaseSync(path);
  t.after(() => db.close());
  legacy(db);
  db.exec("INSERT INTO spaces VALUES('one','Example')");
  const revision = Number.MAX_SAFE_INTEGER;
  db.prepare("INSERT INTO revisions VALUES('one',?,?,?,1)").run(
    revision,
    new Date().toISOString(),
    JSON.stringify(initial),
  );
  const app = new Local(path);
  t.after(() => app.close());
  const saved = app.request({ action: "open" });
  assert.equal(saved.revision, revision);
  assert.throws(
    () => app.request({ action: "add", id: saved.id, revision, intake }),
    Invalid,
  );
  assert.deepEqual(app.request({ action: "open" }), saved);
  const { id } = app.request({ action: "create", name: "Separate" });
  const added = app.request({ action: "add", id, revision: 1, intake });
  const item = added.space.items[0]!;
  db.prepare("UPDATE items SET entry=? WHERE space=?").run(
    JSON.stringify({ ...item, revision }),
    id,
  );
  assert.throws(
    () =>
      app.request({
        action: "save",
        id,
        item: item.id,
        revision: 2,
        draft: initial,
      }),
    Invalid,
  );
  const unchanged = app.request({ action: "open", id });
  assert.equal(unchanged.revision, 2);
  assert.equal(unchanged.space.items[0]?.revision, revision);
  assert.deepEqual(unchanged.space.items[0]?.draft, item.draft);
});

test("unrenderable legacy snapshot metadata rolls back migration", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "legacy.sqlite");
  const db = new DatabaseSync(path);
  t.after(() => db.close());
  legacy(db);
  db.exec("INSERT INTO spaces VALUES('one','Example')");
  db.prepare(
    "INSERT INTO revisions VALUES('one',1,'2026-12-25 12:00:00',?,1)",
  ).run(JSON.stringify(initial));
  assert.throws(() => new Local(path), /snapshot time/);
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 1);
  db.exec("UPDATE revisions SET captured='2026-12-25T12:00:00Z',enabled=2");
  assert.throws(() => new Local(path), Invalid);
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 1);
});

test("legacy event sequences survive the JavaScript safe integer boundary", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  t.after(() => rmSync(dir, { recursive: true }));
  for (const seq of [9007199254740991n, 9007199254740992n]) {
    const path = join(dir, String(seq) + ".sqlite");
    const db = new DatabaseSync(path);
    legacy(db);
    db.exec("INSERT INTO spaces VALUES('one','Example')");
    db.prepare("INSERT INTO revisions VALUES('one',1,?,?,1)").run(
      new Date().toISOString(),
      JSON.stringify(initial),
    );
    db.prepare(
      "INSERT INTO events(seq,space,revision,transition) VALUES(?,'one',1,'completed')",
    ).run(seq);
    db.close();
    const app = new Local(path);
    try {
      assert.equal(
        String(app.request({ action: "open" }).events[0]?.seq),
        String(seq),
      );
      const updated = app.request({ action: "toggle", id: "one", revision: 1 });
      assert.equal(updated.events[0]?.seq, String(seq + 1n));
      assert.doesNotThrow(() => JSON.stringify(updated));
    } finally {
      app.close();
    }
  }
});
