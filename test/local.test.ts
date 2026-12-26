import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { Local, Invalid } from "../src/local.js";
import { initial } from "../src/workspace.js";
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
  db.exec(`CREATE TABLE spaces(id TEXT PRIMARY KEY,name TEXT);
 CREATE TABLE revisions(space TEXT, revision INTEGER, captured TEXT, draft TEXT, enabled INTEGER);
 CREATE TABLE events(seq INTEGER PRIMARY KEY, space TEXT, revision INTEGER, transition TEXT);
 INSERT INTO spaces VALUES('original','Original');
 PRAGMA user_version=1`);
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
  db.exec("PRAGMA user_version=3");
  assert.throws(() => new Local(path), /Unsupported/);
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 3);
  db.close();
});
