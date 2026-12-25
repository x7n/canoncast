export interface Scoped {
  readonly scope: string;
  readonly revision: string;
}

export type Capability = "snapshot.read" | "brief.render";

export interface Plugin<Input extends Scoped, Output> {
  readonly api: 1;
  readonly id: string;
  readonly capability: Capability;
  run(input: Input): Output;
}

export interface Grant {
  readonly actor: string;
  readonly scope: string;
  readonly allowed: readonly Capability[];
}

export function invoke<I extends Scoped, O>(grant: Grant, plugin: Plugin<I, O>, input: I): O {
  if (plugin.api !== 1 || !plugin.id.trim()) throw new Error("Invalid plugin");
  if (!grant.actor.trim() || !grant.scope.trim() || input.scope !== grant.scope ||
      !grant.allowed.includes(plugin.capability)) {
    throw new Error("Access denied");
  }
  if (!input.revision.trim()) throw new Error("Missing revision");
  return plugin.run(input);
}
