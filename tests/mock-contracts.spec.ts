import { createHash, randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test, type Route } from '@playwright/test';
import { createSimulation } from '../scripts/mock/simulation.mjs';
import { Contracts } from './support/contracts';
import { holdWorkspaceAccessOnLoad } from './support/workspace-preferences';

// The mock sandbox stands in for the services. Walk the workspace on it and
// check every successful JSON answer against the services' contracts, so the
// sandbox cannot drift from the published APIs.

test.setTimeout(300_000);

const proxied =
  /^\/(?:v\d+(?:\/|$)|demo-oidc\.json$|release\.json$|maintenance\.json$|__mock(?:\/|$))/;
// The scenarios to walk, each with at most so many pages.
const scenarios: [string, number][] = [
  ['normal', 80],
  ['order-purchasing', 30],
  ['assembly', 30],
  ['stock-runs', 30],
  ['partial-fulfillment', 30],
  ['article-versions', 20],
];
// The test build trusts only this loopback issuer; it stands in for the mock's.
const issuer = 'https://127.0.0.1:9443/realms/nabs-preview';

let server: Server;
let api = '';
let token = '';
const answers: {
  method: string;
  path: string;
  status: number;
  body: string;
}[] = [];

test.beforeAll(async ({ baseURL }) => {
  const simulation = createSimulation(baseURL);
  server = createServer((request, response) => {
    const end = response.end.bind(response);
    response.end = ((chunk?: unknown, ...rest: never[]) => {
      if (typeof chunk === 'string' && /^[[{]/.test(chunk))
        answers.push({
          method: request.method ?? 'GET',
          path: new URL(request.url ?? '/', api).pathname,
          status: response.statusCode,
          body: chunk,
        });
      return end(chunk as string, ...rest);
    }) as typeof response.end;
    simulation(request, response).catch((error: unknown) => {
      console.error(error);
      response.end();
    });
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  api = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  token = await signIn(api, baseURL ?? '');
});

/** The mock's own sign-in, done once here instead of in the browser. */
async function signIn(api: string, origin: string) {
  const verifier = randomBytes(32).toString('base64url');
  const callback = `${origin}/auth/callback`;
  const auth = await fetch(
    `${api}/__mock/identity/protocol/openid-connect/auth?${new URLSearchParams({
      redirect_uri: callback,
      client_id: 'nabs-workspace',
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      state: randomBytes(32).toString('base64url'),
    })}`,
    { redirect: 'manual' },
  );
  const code = new URL(auth.headers.get('location') ?? '').searchParams.get(
    'code',
  );
  const answer = await fetch(
    `${api}/__mock/identity/protocol/openid-connect/token`,
    {
      method: 'POST',
      headers: { origin },
      body: new URLSearchParams({
        code: code ?? '',
        code_verifier: verifier,
        redirect_uri: callback,
        client_id: 'nabs-workspace',
        grant_type: 'authorization_code',
      }),
    },
  );
  return ((await answer.json()) as { access_token: string }).access_token;
}

test.afterAll(() => {
  server?.close();
});

test('the mock sandbox answers as the services publish', async ({
  page,
  baseURL,
}) => {
  const origin = new URL(baseURL ?? '').origin;
  let pending = 0;
  let last = Date.now();
  await page.context().route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (
      route.request().url().startsWith(`${issuer}/protocol/openid-connect/`)
    ) {
      if (url.pathname.endsWith('/token'))
        return route.fulfill({
          headers: { 'Access-Control-Allow-Origin': origin },
          json: { access_token: 'simulation', token_type: 'Bearer' },
        });
      const callback = new URL('/auth/callback', origin);
      callback.searchParams.set('state', url.searchParams.get('state') ?? '');
      callback.searchParams.set('code', 'simulation');
      return route.fulfill({
        contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(callback.href)})</script>`,
      });
    }
    if (url.origin !== origin || !proxied.test(url.pathname))
      return route.continue();
    pending += 1;
    try {
      return await forward(route, url);
    } finally {
      pending -= 1;
      last = Date.now();
    }
  });

  async function forward(route: Route, url: URL) {
    const request = route.request();
    const headers = request.headers();
    if (headers['authorization']) headers['authorization'] = `Bearer ${token}`;
    const response = await fetch(api + url.pathname + url.search, {
      method: request.method(),
      headers,
      body: request.postData() ?? undefined,
      redirect: 'manual',
    });
    if (url.pathname === '/demo-oidc.json') {
      // The test build accepts only its own loopback issuer; the flags stay.
      const config = (await response.json()) as Record<string, unknown>;
      return route.fulfill({
        json: { ...config, issuer },
      });
    }
    return route.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: Buffer.from(await response.arrayBuffer()),
    });
  }

  /** Waits until the page's mock calls have settled. */
  async function settled() {
    const until = Date.now() + 8_000;
    await page.waitForTimeout(150);
    while (Date.now() < until && (pending > 0 || Date.now() - last < 400))
      await page.waitForTimeout(100);
  }

  await holdWorkspaceAccessOnLoad(page);
  await page.goto('/local-access');
  await page.getByRole('button', { name: 'Sign in with Keycloak' }).click();
  await expect(page.getByLabel('Company and organization')).toBeVisible();

  // Each record page once per kind: IDs and numbers count as one place.
  const kind = (path: string) =>
    path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}|[A-Z]{2,3}-\d+|\d+/g, ':id');
  for (const [scenario, limit] of scenarios) {
    await fetch(`${api}/__mock`, {
      method: 'POST',
      headers: { origin },
      body: new URLSearchParams({ scenario }),
      redirect: 'manual',
    });
    const seen = new Set<string>(['/local-access']);
    const queue = ['/'];
    while (queue.length && seen.size < limit) {
      const next = queue.shift() as string;
      if (seen.has(kind(next))) continue;
      seen.add(kind(next));
      // In-app navigation: a reload would drop the in-memory session.
      await page.evaluate((path) => {
        history.pushState(null, '', path);
        dispatchEvent(new PopStateEvent('popstate'));
      }, next);
      await settled();
      const links = await page
        .locator('nav a[href^="/"], main a[href^="/"]')
        .evaluateAll((anchors) =>
          anchors.map((a) => new URL((a as HTMLAnchorElement).href).pathname),
        );
      for (const link of links)
        if (!seen.has(kind(link)) && !link.startsWith('/__mock'))
          queue.push(link);
    }
  }

  const contracts = new Contracts();
  const problems = new Set<string>();
  let checked = 0;
  for (const answer of answers) {
    if (answer.status < 200 || answer.status > 299 || !answer.body) continue;
    const result = contracts.check(
      answer.method,
      answer.path,
      answer.status,
      JSON.parse(answer.body),
    );
    if (result.contracted) checked += 1;
    for (const problem of result.problems) problems.add(problem);
  }
  expect(checked).toBeGreaterThan(20);
  expect([...problems]).toEqual([]);
});
