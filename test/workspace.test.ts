import test from "node:test";
import assert from "node:assert/strict";
import {
  canon,
  workspace,
  record,
  suggest,
  initial,
  prepare,
  sources,
} from "../src/workspace.js";

test("manual handoff preserves edits, uncertainty and pinned sources", () => {
  const result = prepare(
    { ...initial, scope: "Compare steps", plan: "Ask reviewer" },
    "7",
    "2026-12-25T23:00:00Z",
    {
      workspace: "Canon Cast",
      title: "Track AI token use by workflow",
      kind: "Feature",
      example: true,
    },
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
    {
      workspace: "Canon Cast",
      title: "Track AI token use by workflow",
      kind: "Feature",
      example: true,
    },
  );
  assert.match(result.text, /Problem: unknown/);
  assert.match(result.text, /Scope: Compare steps \[request@8#Scope\]/);
  assert.match(result.handoff, /Missing plan/);
});

test("empty workspaces and their drafts stay independent of examples", () => {
  const first = workspace("One"),
    second = workspace("Two");
  first.intake.title = "Fix crash";
  const bug = record(suggest(first.intake.title), first.intake.title);
  first.items.push(bug);
  assert.notEqual(first.id, second.id);
  assert.equal(second.intake.title, "");
  assert.deepEqual(second.items, []);
  assert.equal(bug.kind, "Bug");
  assert.equal(suggest("Plan rollout"), "Initiative");
  assert.equal(suggest("Allow export"), "Feature");
  assert.equal(suggest("Review design"), "Task");
  const result = prepare(bug.draft, "1", bug.capturedAt, {
    workspace: first.name,
    title: bug.title,
    kind: bug.kind,
    example: false,
  });
  assert.match(result.handoff, /One \/ Bug \/ Fix crash/);
  assert.doesNotMatch(result.handoff, /token|counter|Canon Cast|github/i);
  const example = canon();
  for (const item of example.items)
    for (const link of item.links)
      assert.ok(example.items.some((target) => target.id === link));
  assert.deepEqual(JSON.parse(JSON.stringify(example)), example);
});
