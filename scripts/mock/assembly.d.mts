export const assemblyOrderId: string;
export const assemblyLineId: string;
export const assemblyOrderNumber: string;
export const assemblyPermissions: string[];
export function assemblyPermission(
  method: string,
  path: string,
  query?: URLSearchParams,
): string[] | null;
export function createAssemblyScenario(
  actor: string,
  actorName?: string,
): {
  entry: {
    order_number: string;
    order: { id: string } & Record<string, unknown>;
  };
  handle(
    method: string,
    path: string,
    query: URLSearchParams,
    body: unknown,
  ): { status: number; json: unknown; problem?: boolean } | null;
  receive(sku: string, count: number): void;
};
