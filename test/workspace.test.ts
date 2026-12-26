import test from "node:test";
import assert from "node:assert/strict";
import { initial, prepare, sources } from "../src/workspace.js";

test("manual handoff preserves edits, uncertainty and pinned sources", () => {
  const result = prepare(
    { ...initial, scope: "Compare steps", plan: "Ask reviewer" },
    "7",
    "2026-12-25T23:00:00Z",
  );
  assert.equal(result.proposal, "needs clarification");
  for (const expected of [
    "Scope: Compare steps [request@7#Scope]",
    "Ask reviewer",
    "Owner: unknown",
    "Evidence: unknown",
    result.questions,
    ...sources.map((source) => source[2]),
  ]) {
    assert.ok(result.handoff.includes(expected), expected);
  }
  assert.ok(!result.handoff.includes(initial.scope));
});

test("blank and multiline ticket fields remain a single scoped statement each", () => {
  const result = prepare(
    { ...initial, problem: "  ", scope: "Compare\nsteps", plan: " " },
    "8",
    "2026-12-25T23:00:00Z",
  );
  assert.match(result.text, /Problem: unknown/);
  assert.match(result.text, /Scope: Compare steps \[request@8#Scope\]/);
  assert.match(result.handoff, /Missing plan/);
});
