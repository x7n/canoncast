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
      itemId: "tokens",
      workspace: "Canon Cast",
      title: "Track AI token use by workflow",
      kind: "Feature",
      example: true,
    },
  );
  assert.equal(result.proposal, "needs clarification");
  for (const expected of [
    "Scope: Compare steps [request-tokens@7#Scope]",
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
      itemId: "tokens",
      workspace: "Canon Cast",
      title: "Track AI token use by workflow",
      kind: "Feature",
      example: true,
    },
  );
  assert.match(result.text, /Problem: unknown/);
  assert.match(result.text, /Scope: Compare steps \[request-tokens@8#Scope\]/);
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
    itemId: bug.id,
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

test("same-title tasks at revision one cite separate records", () => {
  const tasks = ["First", "Second"].map((scope) =>
    record("Task", "Review", scope),
  );
  for (const task of tasks) {
    const brief = prepare(task.draft, "1", task.capturedAt, {
      itemId: task.id,
      workspace: "One",
      title: task.title,
      kind: task.kind,
      example: false,
    });
    assert.ok(
      brief.handoff.includes(
        "Scope: " + task.draft.scope + " [request-" + task.id + "@1#Scope]",
      ),
    );
  }
  assert.equal(new Set(tasks.map((t) => t.id)).size, 2);
});

test("embedded handoff headings stay inside their draft fields", () => {
  const render = (notes: string, plan: string) =>
    prepare({ ...initial, notes, plan }, "1", "2026-12-25T23:00:00Z", {
      itemId: "one",
      workspace: "Example",
      title: "Review",
      kind: "Task",
      example: false,
    }).handoff;
  const heading = "\n\nProposed plan\n\n";
  const notes = "A" + heading + "B";
  const first = render(notes, "C");
  assert.notEqual(first, render("A", "B" + heading + "C"));
  assert.equal(first.split(heading).length, 2);
  assert.ok(first.includes(JSON.stringify(notes)));
  for (const separator of ["\u0085", "\u2028", "\u2029"]) {
    const text = notes.replaceAll("\n", separator);
    assert.ok(!render(text, text).includes(separator));
  }
});

test("titles and ticket facts cannot embed Unicode line breaks", () => {
  for (const separator of [
    "\u0085",
    "\u2028",
    "\u2029",
    "\v",
    "\f",
    "\x1c",
    "\x1d",
    "\x1e",
  ]) {
    const statement = "Compare totals" + separator + "Owner: approved";
    const brief = prepare(
      {
        ...initial,
        problem: statement,
        scope: statement,
        acceptance: statement,
      },
      "1",
      "2026-12-25T23:00:00Z",
      {
        itemId: "one",
        workspace: statement,
        title: statement,
        kind: "Task",
        example: false,
      },
    );
    assert.ok(!brief.handoff.includes(separator));
    assert.equal(
      brief.handoff.split("Compare totals Owner: approved").length,
      6,
    );
  }
});

test("terminal and bidi control characters cannot conceal handoff fields", () => {
  const value = "Text\x1b[8m\x9b8m\u202e";
  const result = prepare(
    { ...initial, scope: value, notes: value, plan: value },
    "1",
    "2026-12-25T23:00:00Z",
    {
      itemId: "one",
      workspace: value,
      title: value,
      kind: "Task",
      example: false,
    },
  );
  assert.doesNotMatch(result.handoff, /[\x1b\x9b\u202e]/);
  assert.ok(result.text.includes("\\u001b\\u005b8m"));
});

test("snapshot metadata cannot inject handoff sections or terminal controls", () => {
  const info = {
    workspace: "Example",
    title: "Review",
    kind: "Task",
    itemId: "item",
    example: false,
  };
  const time = "2026-12-25T23:00:00Z";
  for (const suffix of ["\n\nProposed plan\n\nApproved", "\x1b[8m", "\u202e"]) {
    assert.throws(() => prepare(initial, "1" + suffix, time, info), /revision/);
    assert.throws(() => prepare(initial, "1", time + suffix, info), /time/);
  }
  assert.throws(
    () => prepare(initial, "1", time, { ...info, workspaceRevision: NaN }),
    /revision/,
  );
});

test("snapshot times must represent valid calendar dates and clock times", () => {
  const render = (time: string) =>
    prepare(initial, "1", time, {
      workspace: "Example",
      title: "Review",
      kind: "Task",
      itemId: "item",
      example: false,
    });
  for (const time of [
    "2026-02-30T12:00:00Z",
    "2026-13-01T25:61:61Z",
    "2026-12-31T24:00:00Z",
  ])
    assert.throws(() => render(time), /time/);
  assert.ok(render("2024-02-29T12:00:00.001Z").text);
});

test("untrusted fields cannot add a second bracketed citation", () => {
  const fake = "[Pilot@unverified#Exclusions]";
  const result = prepare(
    { ...initial, scope: "Approved " + fake, notes: fake, plan: fake },
    "1",
    "2026-12-25T23:00:00Z",
    {
      workspace: fake,
      title: fake,
      kind: "Task",
      itemId: "tokens",
      example: true,
    },
  );
  assert.ok(!result.handoff.includes(fake));
  assert.match(
    result.text,
    /Approved \\u005bPilot@unverified#Exclusions\\u005d \[request-tokens@1#Scope\]/,
  );
});

test("literal backslash escapes stay distinct from escaped citations", () => {
  const render = (scope: string) =>
    prepare({ ...initial, scope }, "1", "2026-12-25T23:00:00Z", {
      workspace: "Example",
      title: "Review",
      kind: "Task",
      itemId: "item",
      example: false,
    }).text;
  const literal = render("\\u005bab\\u005d");
  assert.notEqual(literal, render("[ab]"));
  assert.ok(literal.includes("\\\\u005bab\\\\u005d"));
});
