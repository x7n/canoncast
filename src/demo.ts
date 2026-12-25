import { snapshot } from "../fixtures/export.js";
import { invoke, type Grant } from "./kernel.js";
import { intake } from "./plugins/intake.js";
import { briefing } from "./plugins/brief.js";

const reviewer: Grant = {
  actor: "demo-reviewer",
  scope: "demo-pod",
  allowed: ["snapshot.read", "brief.render"]
};

const context = invoke(reviewer, intake, snapshot);
console.log(invoke(reviewer, briefing, context).text);
