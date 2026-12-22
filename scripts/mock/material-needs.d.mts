export const materialNeedsPath: string;
export const materialNeedsPermissions: string[];
export function materialNeeds(
  root: { sku: string; revision: string; name: string },
  tree: readonly object[],
  quantity: number,
  available: (sku: string) => number,
  drafted?: (sku: string) => number,
  drafts?: readonly object[],
): {
  builds: { sku: string; ready: boolean }[];
  purchases: object[];
  purchase_orders: object[];
  unresolved: object[];
  drafts: readonly object[];
};
