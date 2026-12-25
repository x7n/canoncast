import assert from "node:assert/strict";
import test from "node:test";
import { snapshot } from "../fixtures/export.js";
import { invoke, type Grant } from "../src/kernel.js";
import { intake } from "../src/plugins/intake.js";
import { briefing } from "../src/plugins/brief.js";

const grant: Grant = {
  actor: "reviewer", scope: "demo-pod", allowed: ["snapshot.read", "brief.render"]
};
const context = invoke(grant, intake, snapshot);

test("conflicting scope blocks with both source locations and a draft", () => {
  const { text, proposal } = invoke(grant, briefing, context);
  assert.equal(proposal, "blocked");
  for (const citation of ["DEMO-17@4#Scope", "comment-6@1#Scope", "study-2@3#Evidence"]) {
    assert.ok(text.includes(citation));
  }
  assert.match(text, /Draft comment: .*conflict in scope/);
  assert.ok(text.includes(snapshot.capturedAt));
});

test("missing evidence is explicit and prevents ready", () => {
  const result = invoke(grant, briefing, invoke(grant, intake, { ...snapshot, supporting: [] }));
  assert.equal(result.proposal, "needs clarification");
  assert.match(result.text, /Evidence: unknown/);
});

test("a complete consistent record can only propose readiness", () => {
  const clean = { ...snapshot, supporting: snapshot.supporting.slice(1) };
  const result = invoke(grant, briefing, invoke(grant, intake, clean));
  assert.equal(result.proposal, "ready");
  assert.match(result.text, /human review required/);
});

test("inaccessible supporting data is withheld and blocks readiness", () => {
  const restricted = { ...snapshot.ticket, scope: "private", id: "hidden", facts: { Owner: "secret" } };
  const input = { ...snapshot, supporting: [...snapshot.supporting.slice(1), restricted] };
  const result = invoke(grant, briefing, invoke(grant, intake, input));
  assert.equal(result.proposal, "blocked");
  assert.match(result.text, /inaccessible/);
  assert.doesNotMatch(result.text, /hidden|secret/);
  assert.throws(() => invoke(grant, intake, { ...snapshot, ticket: restricted }), /unavailable/);
  assert.throws(() => invoke(grant, briefing, { ...context, sources: [restricted] }), /Scope changed/);
});

test("both calls require explicit authority", () => {
  assert.throws(() => invoke({ ...grant, actor: "" }, intake, snapshot), /denied/);
  assert.throws(() => invoke({ ...grant, scope: "other" }, intake, snapshot), /denied/);
  assert.throws(() => invoke({ ...grant, allowed: ["snapshot.read"] }, briefing, context), /denied/);
});

test("reject incomplete or ambiguous provenance", () => {
  for (const input of [
    { ...snapshot, revision: "" },
    { ...snapshot, capturedAt: "" },
    { ...snapshot, supporting: [snapshot.ticket] },
    { ...snapshot, ticket: { ...snapshot.ticket, revision: "" } }
  ]) assert.throws(() => invoke(grant, intake, input));
});
