# Canon Cast

**[Vision, principles and non-goals](VISION.md)** · [Contributing and proposing features](CONTRIBUTING.md)

Canon Cast aims to turn individual AI productivity into repeatable team delivery. A team should be able to trace a problem through decisions, coordinated work and rollout, then use evidence to improve both the product and how the team delivers it.

This repository contains product discovery and a runnable rehearsal of one read-only refinement brief. It uses synthetic data only. There are no connected integrations or pilot results.

| Start here | What it covers |
| --- | --- |
| [Product direction](docs/product.md) | Owner requirements, team workflows and three illustrative scenarios |
| [Architecture notes](docs/architecture.md) | Design constraints, proposed boundaries, assurance and replaceable workflows |
| [MVP and pilot](docs/pilot.md) | Read-only refinement brief, four-week evaluation, decision gates and roadmap |
| [Local decision gate](docs/decision.md) | Waiting run fixture, reviewer access and durable resolution |

**Recommended next step** — In week one, convene one pod, choose a Jira queue and reconstruct five recent refinement decisions from approved snapshots. Agree on the readiness rubric and baseline before generating any briefs.

For future contributors and agents, keep owner requirements separate from design proposals. Record a decision with its rationale, evidence, approver and date when a proposal is accepted. Keep raw team data out of this repository.

## Run the rehearsal

Install Node.js 22.17+ on 22.x or 24+ with npm. From the repository root run

```sh
npm ci
npm run check
npm run build
npm test
npm run demo
```

The last two commands rebuild automatically. The demo needs no credentials or network. Look for **blocked**. Compare the ticket's editor-only scope with the viewer request in the comment. Each citation such as `[comment-6@1#Scope]` gives the source ID, revision and field in [the fixture](fixtures/export.ts). A human verifies the claims, decides readiness and handles any posting or status change separately.

## Where things live

```text
docs/                   Product, architecture and pilot plan
fixtures/export.ts      Synthetic ticket, comment and study excerpt
src/
  demo.ts               Host that supplies the grant and wires two calls
  kernel.ts             Versioned plugin contract and invocation checks
  domain.ts             Snapshot, scoped context and brief types
  plugins/
    intake.ts           Integration and knowledge context
    brief.ts            Refinement rules and reporting
test/pilot.test.ts      End-to-end examples and denial cases
```

This single npm package uses strict TypeScript and the Node test runner, with no runtime dependencies. The kernel checks a supplied actor, scope, revision and capability on each call. Both first-party plugins use the same interface. The domain has no runtime or plugin dependencies. The remaining [architecture responsibilities](docs/architecture.md) can wait until a trial shows a need.

The host and compiled plugins are trusted. Scope labels simulate access checks in memory. There is no authentication, plugin isolation, persistent audit history or live retrieval. Use only synthetic fixtures. Each field holds one statement per source. Different strings flag a possible conflict, and missing fields prompt clarification. Presence cannot establish factual accuracy or testability.

## Try another plugin

For a plain-text preview, add this after the existing imports and calls in `src/demo.ts` and rerun `npm run demo`. It reuses the existing rendering grant and shows only the proposed disposition. Reviewers still need the full cited brief.

```ts
import type { Plugin } from "./kernel.js";
import type { Context } from "./domain.js";

const preview: Plugin<Context, string> = {
  api: 1,
  id: "preview",
  capability: "brief.render",
  run(input) {
    return invoke(reviewer, briefing, input).proposal;
  }
};
console.log(invoke(reviewer, preview, context));
```

## Next MVP slice

Add a second synthetic snapshot that resolves the export conflict. Show the changed conclusion with both revisions and test that newly restricted evidence stays hidden. Keep the human decision and the [pilot clearance and measurement gates](docs/pilot.md) in place.

## Local storage foundation

The [local host](src/local.ts) is a synchronous TypeScript module for a
trusted single user. Node supplies experimental SQLite. No browser, web
server, live connector or plugin loader is included. Use synthetic data only.
Run `npm test` to exercise the host against disposable databases. After
`npm run build`, try this in a Node ES module from the repository root.

```js
import { Local } from "./dist/src/local.js";
const app = new Local(":memory:");
try {
  const { id, revision } = app.request({ action: "create", name: "Example" });
  const saved = app.request({
    action: "add", id, revision,
    intake: { title: "Check totals", detail: "", kind: "Task", parent: "" }
  });
  const item = saved.space.items[0].id;
  console.log(app.request({ action: "run", id, revision: saved.revision, item }).result.handoff);
} finally {
  app.close();
}
```

For persistence pass a file path outside the checkout in a private directory.
Close and back up the database before upgrades. Schema 2 creates a sample on
first use and migrates schema 1 token drafts, settings and history in place.
New workspaces start empty. The most recently opened workspace is shared
across clients. All mutations to existing workspaces require the latest
workspace revision. A stale write throws Invalid. Reopen and reconcile.
History grows without pruning and storage is unencrypted. Recovery requires
restoring a stopped database from backup. Isolation is logical. The caller
can open any workspace. Only trusted built-in plugins run in process.

The [tests](test/local.test.ts) cover linked work, intake, restart, migration,
scope and plugin failures. Cited fields can be toggled per workspace. Runs
use the saved item and record the item and workspace revisions. The API
returns the latest 50 events. A failed transaction rolls back its events too.
This module covers request refinement only. No workflow release management,
real approvals, agent execution or external writes are provided.

### Intake and migration

An empty legacy store receives the initial sample. Missing required legacy
columns stop migration. Back up before upgrading. The schema 2 file format
retains existing workspace, item and initiative IDs.

Save pending work with the `intake` action. Suggestions are advisory. The host
uses the supplied kind even when a title changes. Only Task, Bug and Feature
can link to an initiative in the same workspace. A pending draft can retain
its parent during a type change. To submit a standalone item from that draft,
first save the intake with an empty parent. Adding unrelated work preserves
the draft. An exact match consumes it. Pass `consumeIntake: true` when
submitting a revised or inferred draft.

### Reading handoffs

The renderer folds line breaks in titles, workspace labels and ticket facts
to spaces. It quotes nonblank notes and plans as JSON strings and escapes
Unicode line separators, terminal controls and directional controls. Unusual
IDs use a reserved encoded prefix and hexadecimal Unicode code points in
handoffs. Stored keys are unchanged. Execution failures name the failing
plugin separately from access denials.
The renderer accepts positive safe integer revisions and UTC timestamps ending in Z with seconds or milliseconds.
Impossible dates and times are rejected. Title checks fold line separators before checking for blank titles and duplicate initiative names.
Writes that would exceed the safe integer revision range throw Invalid and leave the saved state readable.
Migration validates the latest legacy capture time, revision and enabled flag before committing. The renderer escapes square brackets in untrusted fields to distinguish generated citations.
Event integers outside the JavaScript safe range are returned as decimal strings. Sequence exhaustion at the SQLite integer limit rolls back logging operations.
Literal backslashes in single-line statements are doubled before escaping controls and brackets.
