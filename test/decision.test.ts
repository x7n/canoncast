import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { DecisionGate, type DecisionRequest } from "../src/decision.js";

const fixture = JSON.parse(readFileSync("fixtures/waiting-run.json", "utf8"));
const request: DecisionRequest = fixture.request;
const { version, runId, decisionId, revision, reviewer } = request;
const answer = { version, runId, decisionId, revision, option: "editors" };

test("the pause and single accepted choice survive restart and retries", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "decision-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "runs.db");
  const writer = new DecisionGate(path);
  writer.pause(request);
  writer.close();

  const first = new DecisionGate(path);
  const second = new DecisionGate(path);
  assert.deepEqual(first.view(runId, reviewer), fixture);
  assert.equal(first.view(runId, "other"), undefined);
  const nested = JSON.parse("[".repeat(100000) + "0" + "]".repeat(100000));
  assert.equal(first.resolve(nested, reviewer), "invalid");
  assert.equal(first.resolve({ ...answer, option: nested }, reviewer), "invalid");
  assert.equal(first.resolve(answer, "other"), "unauthorized");
  assert.equal(first.resolve({ ...answer, reviewer }, "other"), "invalid");
  for (const change of [
    { revision: 2 },
    { decisionId: "other" },
    { runId: "other" },
  ])
    assert.equal(first.resolve({ ...answer, ...change }, reviewer), "stale");
  for (const change of [
    { version: 2 },
    { option: "other" },
    { revision: 0 },
    { option: null },
  ])
    assert.equal(first.resolve({ ...answer, ...change }, reviewer), "invalid");
  assert.deepEqual(second.view(runId, reviewer), fixture);
  assert.equal(first.resolve(answer, reviewer), "resumed");
  assert.equal(second.resolve(answer, reviewer), "duplicate");
  assert.equal(
    second.resolve({ ...answer, option: "viewers" }, reviewer),
    "stale",
  );
  second.pause(request);
  assert.throws(() => second.pause({ ...request, revision: 2 }));
  first.close();
  second.close();

  const reopened = new DecisionGate(path);
  assert.equal(reopened.resolve(answer, reviewer), "duplicate");
  assert.deepEqual(reopened.view(runId, reviewer), {
    status: "resumed",
    request,
    resolution: answer,
  });
  reopened.close();
});

test("only a fresh request revision may change evidence and reviewer", () => {
  const gate = new DecisionGate(":memory:");
  for (const change of [
    { version: 2 },
    { options: ["a", "a"] },
    { evidence: [] },
    { reviewer: "" },
    { revision: 2 },
  ])
    assert.throws(() => gate.pause({ ...request, ...change }));
  assert.equal(gate.view(runId, reviewer), undefined);
  gate.pause(request);
  const next = {
    ...request,
    reviewer: "new",
    evidence: [{ id: "ticket", revision: "4" }],
  };
  assert.throws(() => gate.pause(next));
  gate.pause({ ...next, revision: 2 });
  assert.throws(() => gate.pause(request));
  assert.equal(gate.view(runId, reviewer), undefined);
  assert.equal(gate.resolve(answer, "new"), "stale");
  const current = { ...answer, revision: 2 };
  assert.equal(gate.resolve(current, reviewer), "unauthorized");
  assert.equal(gate.resolve(current, "new"), "resumed");
  gate.close();
});
