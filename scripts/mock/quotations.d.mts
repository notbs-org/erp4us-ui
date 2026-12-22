/** Answers a quotation request of the sandbox. */
export function createQuotationScenario(
  actor: string,
  customer: { id: string; code: string; name: string },
): (
  method: string,
  path: string,
  query: URLSearchParams,
  body: unknown,
  options?: { empty?: boolean; customers?: string[]; partners?: object[] },
) => { status: number; json?: unknown; pdf?: Buffer; name?: string };

/** The permissions a request needs; null for an unknown one. */
export function quotationPermission(
  method: string,
  path: string,
): string[] | null;
