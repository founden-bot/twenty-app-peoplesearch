/** The same function answers the record menu (an HTTP body), a workflow step (records) and Twenty's AI (ids). */
type RecordInput = string | { id?: string | null } | null | undefined;
export type Input = { body?: Record<string, unknown> | null } & Record<string, unknown>;

export const argsOf = (input: Input): Record<string, unknown> => (input.body && typeof input.body === 'object' ? input.body : input);

export const idsOf = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value]).map((r: RecordInput) => (typeof r === 'string' ? r : r?.id)).filter((id): id is string => !!id);
