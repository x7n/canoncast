export const fields = [
  "Problem", "Evidence", "Measure", "Scope", "Exclusions", "Acceptance",
  "Dependencies", "Owner"
] as const;

export interface Source {
  readonly id: string;
  readonly revision: string;
  readonly scope: string;
  readonly facts: Readonly<Partial<Record<typeof fields[number], string>>>;
}

export interface Snapshot {
  readonly ticket: Source;
  readonly supporting: readonly Source[];
  readonly capturedAt: string;
  readonly revision: string;
  readonly scope: string;
}

export interface Context {
  readonly ticketId: string;
  readonly capturedAt: string;
  readonly revision: string;
  readonly scope: string;
  readonly sources: readonly Source[];
  readonly gaps: readonly string[];
}

export interface Brief {
  readonly proposal: "blocked" | "needs clarification" | "ready";
  readonly text: string;
}
