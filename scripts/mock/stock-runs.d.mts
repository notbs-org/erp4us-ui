export const stockRunPermissions: string[];
export function stockRunPermission(
  method: string,
  path: string,
): string[] | null;
export function createStockRunScenario(actor: string): ((
  method: string,
  path: string,
  query: URLSearchParams,
  body: unknown,
) => { status: number; json: unknown }) & {
  available: (sku: string) => number;
};
export const stockRunArticles: readonly {
  id: string;
  sku: string;
  name: string;
}[];
export function stockRunVersions(articleId: string): {
  current_version_id: string;
  items: { id: string; label: string }[];
};
