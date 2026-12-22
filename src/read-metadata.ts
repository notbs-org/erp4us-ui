import { readBoundedJson } from './bounded-json';

export async function readMetadata(
  path: string,
  limit: number,
  signal?: AbortSignal,
) {
  const timeout = AbortSignal.timeout(5000);
  return fetch(path, {
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
    .then((response) =>
      response.ok &&
      response.headers.get('content-type')?.includes('application/json')
        ? readBoundedJson(response, limit)
        : null,
    )
    .catch(() => null);
}
