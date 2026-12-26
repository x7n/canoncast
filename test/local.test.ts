import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { Local, Invalid } from "../src/local.js";
import { initial } from "../src/workspace.js";
import { briefing } from "../src/plugins/brief.js";

test("workspace revisions, grants and events survive restart independently", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  const path = join(dir, "test.db");
  let app = new Local(path);
  t.after(() => {
    app.close();
    rmSync(dir, { recursive: true });
  });
  const { id } = app.request({ action: "create", name: "Alpha" });
  const other = app.request({ action: "create", name: "Beta" });
  for (const space of [id, other.id]) {
    const first = app.request({ action: "run", id: space, revision: 1 });
    assert.ok(
      first.result?.handoff.includes(`Workspace ${space} · revision 1`),
    );
  }
  const draft = {
    ...initial,
    notes: "Check totals",
    plan: "Compare",
    scope: "Synthetic rows",
  };
  app.request({ action: "save", id, revision: 1, draft });
  app.request({ action: "toggle", id, revision: 2 });
  app.close();
  app = new Local(path);
  const saved = app.request({ action: "open", id });
  assert.deepEqual(saved.draft, draft);
  assert.equal(saved.enabled, false);
  assert.equal(saved.events?.[0]?.transition, "disabled");
  const denied = app.request({
    action: "run",
    id,
    revision: 3,
    allowed: ["brief.render"],
  });
  assert.equal(denied.result, undefined);
  assert.equal(denied.events?.[0]?.transition, "denied");
  const beta = app.request({ action: "run", id: other.id, revision: 1 });
  assert.deepEqual(beta.draft, initial);
  assert.ok(beta.result);
  assert.ok(beta.events?.every((event) => event.space === other.id));
  app.request({ action: "toggle", id, revision: 3 });
  const run = app.request({ action: "run", id, revision: 4 });
  assert.match(run.result!.handoff, /Check totals/);
  assert.equal(run.events?.[0]?.execution, run.events?.[3]?.execution);
  assert.ok(run.events?.some((event) => event.transition === "denied"));
});

test("invalid or stale changes roll back and a failed render can be retried", (t) => {
  const app = new Local(":memory:");
  t.after(() => app.close());
  const { id } = app.request({ action: "create", name: "A" });
  app.request({ action: "create", name: "Review A" });
  for (const input of [
    { action: "create", name: "Review  A" },
    { action: "save", id, revision: 1, draft: {} },
    { action: "toggle", id, revision: 0 },
    { action: "open", id: "missing" },
    { action: "create", name: " A " },
  ]) {
    assert.throws(() => app.request(input), Invalid);
  }
  const render = t.mock.method(briefing, "run", () => {
    throw Error("fixture failure");
  });
  const failed = app.request({ action: "run", id, revision: 1 });
  assert.equal(failed.events?.[0]?.transition, "failed");
  assert.equal(failed.result, undefined);
  render.mock.restore();
  assert.ok(app.request({ action: "run", id, revision: 1 }).result);
});

test("future schema is refused without resetting it", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "canoncast-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, "test.db");
  const db = new DatabaseSync(path);
  db.exec("PRAGMA user_version=2");
  assert.throws(() => new Local(path), /Unsupported/);
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 2);
  db.close();
});
