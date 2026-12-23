export const deliveredUnitPermission: (
  method: string,
  path: string,
) => string | null;
export const createDeliveredUnitScenario: (
  shipments: () => unknown[],
  release: (articleId: string) => { article_id: string; version_id: string },
  actor: { actor_id: string; display_name: string },
) => (
  path: string,
  query: URLSearchParams,
  method?: string,
  body?: unknown,
) => { status: number; json: object };
