import { expect, test, type Page, type Route } from '@playwright/test';
import { openFixtureWorkspace, scope } from './support/fixture';
import {
  assistantSheet,
  openWorkspaceSearch,
  workspaceSearchDialog,
} from './support/workspace-search';

// The documents inbox (Documents 1.19): files that belong to no record yet
// are assigned to a record, turned into an article or deleted. Synthetic
// data only.
const query = `tenant=${scope.tenant_id}&organization=${scope.organization_id}`;
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const visit = (page: Page, path: string) =>
  page.evaluate((target) => {
    history.pushState(null, '', target);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);

const permissions = [
  'documents.document.read',
  'documents.directory.read',
  'documents.version.read',
  'documents.upload',
  'documents.link.write',
  'master-data.partner.read',
];

function inboxDocument(n: number, title: string, file: string, extra = {}) {
  return {
    document_id: id(n),
    title,
    description: null,
    category: null,
    revision: 1,
    references: [] as { kind: string; id: string; linked_at: string }[],
    current: {
      version: 1,
      file_name: file,
      media_type: 'application/pdf',
      size_bytes: 1200,
      released_at: '2026-12-21T08:12:00Z',
      released_by: id(901),
      released_by_name: 'Sam Example',
    },
    created_at: '2026-12-21T08:12:00Z',
    updated_at: '2026-12-21T08:12:00Z',
    ...extra,
  };
}

async function openInbox(page: Page, baseURL: string | undefined) {
  const inbox = new Map([
    [id(1), inboxDocument(1, 'Angebot 4711', 'Angebot-4711.pdf')],
    [
      id(2),
      inboxDocument(2, 'Lieferschein', 'lieferschein.pdf', {
        received_from: 'einkauf@beispielwerk.example',
      }),
    ],
  ]);
  const writes: { method: string; path: string; body?: unknown }[] = [];
  const respond = (route: Route, url: URL) => {
    const request = route.request();
    const method = request.method();
    const path = url.pathname;
    if (method === 'GET' && path === '/v1/documents/inbox')
      return route.fulfill({
        json: { items: [...inbox.values()], next_cursor: null },
      });
    if (method === 'POST' && path === '/v1/partners:search') {
      const { role } = request.postDataJSON() as { role: string };
      return route.fulfill({
        json: {
          truncated: false,
          matches:
            role === 'supplier'
              ? [
                  {
                    id: id(11),
                    code: 'L-30018',
                    name: 'Beispielwerk Ventile GmbH',
                    roles: ['supplier'],
                  },
                ]
              : [],
        },
      });
    }
    const link = /^\/v1\/documents\/([^/]+)\/links$/.exec(path);
    if (method === 'POST' && link) {
      const body = request.postDataJSON() as {
        reference: { kind: string; id: string };
      };
      writes.push({ method, path, body });
      const filed = inbox.get(link[1]);
      if (!filed) return route.fulfill({ status: 404 });
      inbox.delete(link[1]);
      return route.fulfill({
        json: {
          ...filed,
          revision: 2,
          references: [
            { ...body.reference, linked_at: '2026-12-21T09:00:00Z' },
          ],
        },
      });
    }
    const one = /^\/v1\/documents\/([^/]+)$/.exec(path);
    if (method === 'DELETE' && one) {
      writes.push({ method, path: `${path}${url.search}` });
      inbox.delete(one[1]);
      return route.fulfill({ status: 204 });
    }
    return undefined;
  };
  const unexpected = await openFixtureWorkspace(
    page,
    baseURL,
    permissions,
    respond,
  );
  return { unexpected, writes };
}

test('fixture: an inbox file is assigned to a supplier and another is deleted', async ({
  page,
  baseURL,
}) => {
  const { unexpected, writes } = await openInbox(page, baseURL);
  await visit(page, `/documents/inbox?${query}`);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Inbox' })).toBeVisible();
  // A sub-area of Documents in the sidebar.
  await expect(
    page.getByRole('link', { name: 'Inbox', exact: true }),
  ).toBeVisible();
  const quotation = main.getByRole('row', { name: /Angebot 4711/ });
  await expect(quotation).toContainText('Sam Example');
  await expect(main.getByRole('row', { name: /Lieferschein/ })).toContainText(
    'einkauf@beispielwerk.example',
  );

  await quotation.getByRole('button', { name: 'Assign' }).click();
  const dialog = page.getByRole('dialog', { name: 'Assign Angebot 4711' });
  await dialog
    .getByRole('combobox', { name: 'Customer or supplier' })
    .fill('Beispiel');
  await page.getByRole('option', { name: /Beispielwerk Ventile/ }).click();
  await dialog
    .getByRole('button', { name: 'Assign to Beispielwerk Ventile GmbH' })
    .click();
  await expect(dialog).toBeHidden();
  await expect(main).toContainText(
    'Angebot 4711 is assigned to Beispielwerk Ventile GmbH.',
  );
  await expect(main.getByRole('row', { name: /Angebot 4711/ })).toHaveCount(0);
  expect(writes[0]).toMatchObject({
    path: `/v1/documents/${id(1)}/links`,
    body: {
      expected_revision: 1,
      reference: { kind: 'partner', id: id(11) },
    },
  });

  const note = main.getByRole('row', { name: /Lieferschein/ });
  await note.getByRole('button', { name: 'Delete · Lieferschein' }).click();
  await note.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(main).toContainText('Lieferschein is deleted.');
  await expect(main).toContainText('Nothing to sort.');
  expect(writes[1]).toMatchObject({
    method: 'DELETE',
    path: `/v1/documents/${id(2)}?expected_revision=1`,
  });
  expect(unexpected).toEqual([]);
});

test('fixture: a file given to the assistant goes to the inbox and becomes an article proposal', async ({
  page,
  baseURL,
}) => {
  const documentId = id(31);
  const asked: unknown[] = [];
  let declared: Record<string, unknown> = {};
  const document = inboxDocument(31, 'Angebot-4711', 'Angebot-4711.pdf');
  const upload = (state: string) => ({
    upload_id: id(41),
    document_id: documentId,
    state,
    expected_version: 0,
    file_name: declared['file_name'],
    media_type: declared['media_type'],
    size_bytes: declared['size_bytes'],
    sha256: declared['sha256'],
    content_path: `/v1/documents/uploads/${id(41)}/content`,
    expires_at: '2099-01-01T00:00:00Z',
    version: state === 'released' ? 1 : null,
    reason: null,
  });
  const version = () => ({
    document_id: documentId,
    version: 1,
    file_name: declared['file_name'],
    media_type: declared['media_type'],
    size_bytes: declared['size_bytes'],
    sha256: declared['sha256'],
    released_at: '2026-12-21T08:12:00Z',
    released_by: id(901),
    released_by_name: 'Sam Example',
  });
  const unexpected = await openFixtureWorkspace(
    page,
    baseURL,
    [...permissions, 'master-data.article.register'],
    (route, url) => {
      const request = route.request();
      const method = request.method();
      const path = url.pathname;
      if (method === 'POST' && path === '/v1/documents/uploads') {
        declared = request.postDataJSON() as Record<string, unknown>;
        return route.fulfill({ status: 201, json: upload('staged') });
      }
      if (method === 'PUT' && path.endsWith('/content'))
        return route.fulfill({ json: upload('stored') });
      if (method === 'POST' && path.endsWith('/finalize'))
        return route.fulfill({
          status: 201,
          json: { document, version: version() },
        });
      if (method === 'GET' && path === `/v1/documents/${documentId}`)
        return route.fulfill({ json: document });
      if (method === 'GET' && path === `/v1/documents/${documentId}/versions/1`)
        return route.fulfill({ json: version() });
      if (method === 'POST' && path === '/v1/workspace/goals') {
        const body = request.postDataJSON() as { document_id?: string };
        asked.push(body);
        const summary =
          'Aus Angebot 4711 (Angebot-4711.pdf): Artikel MV-24-2 „Magnetventil 24 V DC“ als Entwurf anlegen.';
        return route.fulfill({
          json: {
            kind: 'assistant_answer',
            source: 'deterministic',
            grounding: 'verified',
            answer: summary,
            sources: [],
            steps: [],
            proposal: {
              id: id(51),
              status: 'pending',
              expires_at: '2099-01-01T00:00:00Z',
              confirm: `/v1/workspace/proposals/${id(51)}/confirmation`,
              command: 'article_registration',
              summary,
              permission: 'master-data.article.register',
              details: {
                article: { sku: 'MV-24-2', name: 'Magnetventil 24 V DC' },
                source: {
                  kind: 'document',
                  id: body.document_id,
                  label: 'Angebot 4711',
                },
              },
            },
          },
        });
      }
      return undefined;
    },
    [],
    { settings: { workspaceAssistant: true } },
  );
  await page.route('**/v1/workspace/goals', (route) =>
    route.request().method() === 'HEAD'
      ? route.fulfill({
          status: 204,
          headers: { 'X-Nabs-Workspace-Assistant-Contract': 'assistant-v1' },
        })
      : route.fallback(),
  );
  await openWorkspaceSearch(page);
  await workspaceSearchDialog(page)
    .locator('input[type=file]')
    .setInputFiles({
      name: 'Angebot-4711.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n% synthetic quotation\n%%EOF\n'),
    });
  await expect(assistantSheet(page)).toContainText(
    'Artikel MV-24-2 „Magnetventil 24 V DC“ als Entwurf anlegen',
  );
  // Stored without a record: it waits in the inbox until the proposal is confirmed.
  expect(declared).toMatchObject({
    file_name: 'Angebot-4711.pdf',
    document: { title: 'Angebot-4711' },
  });
  expect(declared['document']).not.toHaveProperty('references');
  expect(asked).toEqual([
    expect.objectContaining({
      text: 'Create an article from this file',
      document_id: documentId,
    }),
  ]);
  expect(unexpected).toEqual([]);
});
