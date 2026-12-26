# Canon Cast

**[Vision, principles and non-goals](VISION.md)** · [Contributing and proposing features](CONTRIBUTING.md)

Canon Cast aims to turn individual AI productivity into repeatable team delivery. A team should be able to trace a problem through decisions, coordinated work and rollout, then use evidence to improve both the product and how the team delivers it.

This repository contains product discovery and a runnable rehearsal of one read-only refinement brief. It uses synthetic data only. There are no connected integrations or pilot results.

| Start here | What it covers |
| --- | --- |
| [Product direction](docs/product.md) | Owner requirements, team workflows and three illustrative scenarios |
| [Architecture notes](docs/architecture.md) | Design constraints, proposed boundaries, assurance and replaceable workflows |
| [MVP and pilot](docs/pilot.md) | Read-only refinement brief, four-week evaluation, decision gates and roadmap |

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

## Preview the Canon Cast workspace

With Node 22.17+ on 22.x or 24+ (built-in experimental SQLite) and `npm ci` complete, run `npm start` and open
[the local workspace](http://127.0.0.1:4174/). Restart after source changes.
Stop with Ctrl+C. Use a trusted single-user machine. The loopback API
checks Host and browser Origin but local programs can access every workspace.
Only use public-safe synthetic data. No external writes or live connectors.

Create a workspace with **+ New workspace**. Switch with the name menu.
Each starts with the same example. Repeated spaces in names collapse to one. Bookmark the URL including its workspace
ID to reopen it. Save before closing and wait for Saved. Navigating within
the app also saves. Each field allows 10,000 UTF-16 units. If another tab
saved first, copy your edits elsewhere, reload and reconcile manually.

1. Check Knowledge against the linked project sources at merge 478f3ac.
   Links open GitHub on demand and may require repository access. Orca and
   Codex credits describe the build tools. Dates and revisions identify merges.
2. Edit the synthetic token analytics request. Check that Brief reflects the
   change, collapses line breaks within each fact, cites the pilot exclusions
   and still flags unknown evidence and ownership. This fixed template uses
   the existing intake and briefing plugins. It cannot infer a new topic,
   detect arbitrary contradictions or revise the proposed steps for you.
3. Edit Plan and compare both changes in Handoff. Download the plain text
   and compare with Copy brief in a local editor. Clipboard access depends
   on browser permissions. Review before manually pasting into Orca.
4. Add Brief notes and save. In Plugins disable Cited fields. Try Brief
   and inspect the denial. Switch workspaces and verify unchanged notes and
   settings there. Restart the server, reopen the first workspace, enable
   Cited fields and verify notes in Handoff and both runs in Plugins.
5. Inspect Simulation. Repeat at phone width.
   Check the same angular mark in the sidebar and browser tab. Use Tab and
   Shift+Tab to check the visible focus ring and Enter to open a step.
   The connected layers on Home are an illustration of the workflow.
   No runners, live data or telemetry are connected.
   Clipboard copies and downloaded files survive reload. Use synthetic input only.

This design rehearsal tests whether a reviewer can transfer both edits,
sources and unresolved decisions in one pass compared with manually assembling
the demo output and notes. Stop and discard the draft if any blocker or
citation disappears. No effort or product impact has been measured.

### Storage and plugin contract

SQLite lives in `~/.canoncast/workspace.sqlite` (override the directory
with `CANONCAST_HOME` outside the checkout). Schema migration 0 → 1 creates
workspaces, immutable draft/configuration revisions and events atomically.
Unknown versions stop startup. Data is unencrypted and history grows without
pruning. Stop before backing up the whole directory. On damage preserve it,
restore a known good copy or start with a fresh directory. No history restore UI.

The [SDK](src/kernel.ts) uses synchronous Plugin API 1. Only reviewed,
statically imported code runs in process, without a sandbox. The [host](src/local.ts)
binds local-reviewer to one workspace and revision. Manual snapshot always
has snapshot.read. Cited fields gets brief.render only while enabled.
Opening Brief, Plan or Handoff invokes the pipeline. Disabling stops new
renders, leaving prior copies and history intact. Plugins shows the latest
50 events with execution ID, actor, API, revision and outcome. Failed runs
can be retried. A storage failure rolls back the transaction including events.

Optional browser regression with a running disposable instance, Chrome and
Playwright Core installed separately (creates one synthetic workspace per run):
`PLAYWRIGHT_CORE=/absolute/path/to/playwright-core/index.mjs node scripts/browser.mjs`.
It checks same-tab bookmark switching with unsaved notes, refreshed citations
after Save, plugin transitions and narrow layouts.
Oversized fields stay editable in the tab and block save and navigation until shortened.
Reopen Plugins to refresh the event list after activity in another tab.
The browser suite also saves and restores a maximum-size escaped draft through the HTTP API.
