# Local decision gate v1

[Issue #7](https://github.com/x7n/canoncast/issues/7) covers a synthetic local run waiting for one human choice. The pilot and plugin grants stay unchanged. There is no external action, execution callback or automatic posting.

After `npm ci` and `npm run build`, run this example from the repository root using Node in module mode with a fresh local database.

```js
import { readFileSync } from "node:fs";
import { DecisionGate } from "./dist/src/decision.js";

const { request } = JSON.parse(readFileSync("fixtures/waiting-run.json", "utf8"));
const gate = new DecisionGate("example.sqlite");
try {
  gate.pause(request);
  const actor = "reviewer-1"; // trusted caller context in this rehearsal
  console.log(gate.view("run-1", actor));
  console.log(gate.resolve({
    version: 1, runId: "run-1", decisionId: "scope", revision: 1, option: "editors"
  }, actor));
} finally {
  gate.close();
}
```

Pass parsed JSON values. The gate checks the shallow response shape before copying any fields. Use plain JSON matching the [waiting fixture](../fixtures/waiting-run.json) and resolution above. Both payloads have exact fields. IDs, reviewer, option tokens and evidence revisions use 1–128 ASCII letters, digits, dots, underscores or hyphens. Supply a nonblank question, at least two distinct options and one or more revision-pinned references.

Only a trusted workflow may pause a run. Use unique run IDs within a dedicated local database. Start at revision 1. While waiting, increment by one for any change including new evidence or a reviewer change, keeping the decision ID fixed. The workflow must track freshness and submit changes before accepting further responses. Identical current requests are harmless retries. Other conflicts and malformed requests throw.

The host authenticates the actor separately and protects the database. Never derive identity from the response or expose the database to untrusted callers. Only the current reviewer sees the waiting fixture shape or the resumed shape with an added `resolution`. Other viewers and missing runs get `undefined`.

Resolution returns `invalid` for malformed JSON values or unknown choices, `unauthorized` for the wrong actor and `stale` for missing runs or outdated decisions. A SQLite write transaction serializes checks and stores the accepted choice as the transition to `resumed`. The same choice then returns `duplicate` and a conflicting choice returns `stale`. After an error or lost reply, reopen and inspect the run before retrying. The guarantee covers the persisted state transition only. Stop the rehearsal by closing the gate and discard the synthetic database to reset.
