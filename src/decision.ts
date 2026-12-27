import { DatabaseSync } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";

interface DecisionKey {
  version: 1;
  runId: string;
  decisionId: string;
  revision: number;
}

export interface DecisionRequest extends DecisionKey {
  question: string;
  options: string[];
  evidence: { id: string; revision: string }[];
  reviewer: string;
}

export interface DecisionResolution extends DecisionKey {
  option: string;
}

export type DecisionRun =
  | { status: "waiting"; request: DecisionRequest }
  | {
      status: "resumed";
      request: DecisionRequest;
      resolution: DecisionResolution;
    };

function fields(
  value: unknown,
  names: string[],
): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === names.length &&
    names.every((name) => Object.hasOwn(value, name))
  );
}

function id(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._-]{1,128}$/.test(value);
}

function key(
  value: unknown,
  extra: string[],
): value is DecisionKey & Record<string, unknown> {
  return (
    fields(value, ["version", "runId", "decisionId", "revision", ...extra]) &&
    value.version === 1 &&
    id(value.runId) &&
    id(value.decisionId) &&
    Number.isSafeInteger(value.revision) &&
    Number(value.revision) > 0
  );
}

function validRequest(value: unknown): value is DecisionRequest {
  return (
    key(value, ["question", "options", "evidence", "reviewer"]) &&
    id(value.reviewer) &&
    typeof value.question === "string" &&
    !!value.question.trim() &&
    Array.isArray(value.options) &&
    value.options.length >= 2 &&
    Array.from(value.options).every(id) &&
    new Set(value.options).size === value.options.length &&
    Array.isArray(value.evidence) &&
    value.evidence.length > 0 &&
    Array.from(value.evidence).every(
      (ref) =>
        fields(ref, ["id", "revision"]) && id(ref.id) && id(ref.revision),
    )
  );
}

function validResolution(value: unknown): value is DecisionResolution {
  return key(value, ["option"]) && id(value.option);
}

// One local decision per run. A non-null resolution IS the resumed state.
export class DecisionGate {
  private db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    try {
      this.db.exec(`
        PRAGMA busy_timeout=5000;
        CREATE TABLE IF NOT EXISTS decision_runs(
          run TEXT PRIMARY KEY, request TEXT NOT NULL, resolution TEXT
        ) STRICT;`);
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  close() {
    this.db.close();
  }

  private write<T>(change: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = change();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      if (this.db.isTransaction) this.db.exec("ROLLBACK");
      throw error;
    }
  }

  private read(runId: string): DecisionRun | undefined {
    const row = this.db
      .prepare("SELECT * FROM decision_runs WHERE run=?")
      .get(runId);
    if (!row) return;
    const request: unknown = JSON.parse(String(row.request));
    if (!validRequest(request) || request.runId !== runId)
      throw Error("Invalid stored decision request");
    if (row.resolution === null) return { status: "waiting", request };
    const resolution: unknown = JSON.parse(String(row.resolution));
    if (
      !validResolution(resolution) ||
      resolution.runId !== runId ||
      resolution.decisionId !== request.decisionId ||
      resolution.revision !== request.revision ||
      !request.options.includes(resolution.option)
    )
      throw Error("Invalid stored decision resolution");
    return { status: "resumed", request, resolution };
  }

  view(runId: string, actor: string) {
    if (!id(runId)) return;
    const run = this.read(runId);
    if (run && run.request.reviewer === actor) return run;
  }

  // Only the trusted workflow creates or revises requests.
  pause(input: unknown) {
    if (!validRequest(input)) throw Error("Invalid decision request");
    const request = structuredClone(input);
    if (!validRequest(request)) throw Error("Invalid decision request");
    this.write(() => {
      const current = this.read(request.runId);
      if (current && isDeepStrictEqual(current.request, request)) return;
      if (
        current?.status === "resumed" ||
        (current && current.request.decisionId !== request.decisionId) ||
        request.revision !== (current?.request.revision ?? 0) + 1
      )
        throw Error("Conflicting decision request");
      this.db
        .prepare(
          `INSERT INTO decision_runs(run,request) VALUES (?,?)
        ON CONFLICT(run) DO UPDATE SET request=excluded.request`,
        )
        .run(request.runId, JSON.stringify(request));
    });
  }

  resolve(input: unknown, actor: string) {
    if (!validResolution(input)) return "invalid";
    const { version, runId, decisionId, revision, option } = input;
    const resolution = { version, runId, decisionId, revision, option };
    if (!validResolution(resolution)) return "invalid";
    return this.write<
      "stale" | "invalid" | "unauthorized" | "duplicate" | "resumed"
    >(() => {
      const run = this.read(resolution.runId);
      if (!run) return "stale";
      const { request } = run;
      if (actor !== request.reviewer) return "unauthorized";
      if (
        resolution.decisionId !== request.decisionId ||
        resolution.revision !== request.revision
      )
        return "stale";
      if (!request.options.includes(resolution.option)) return "invalid";
      if (run.status === "resumed")
        return run.resolution.option === resolution.option
          ? "duplicate"
          : "stale";
      this.db
        .prepare("UPDATE decision_runs SET resolution=? WHERE run=?")
        .run(JSON.stringify(resolution), request.runId);
      return "resumed";
    });
  }
}
