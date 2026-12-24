import { expect, test, type Page } from '@playwright/test';
import { createMailScenario, mailPermission } from '../scripts/mock/mail.mjs';
import { openFixtureWorkspace } from './support/fixture';

// Administration → Mail (core#820): the company's mailboxes with their
// purposes, the connection test and the mailbox dialog. Synthetic data only.
const visit = (page: Page, path: string) =>
  page.evaluate((target) => {
    history.pushState(null, '', target);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);

test('fixture: an administrator tests, switches off and adds mailboxes', async ({
  page,
  baseURL,
}) => {
  const mail = createMailScenario(new Date().toISOString().slice(0, 10));
  const saved: unknown[] = [];
  const unexpected = await openFixtureWorkspace(
    page,
    baseURL,
    [
      'documents.mail.read',
      'documents.mail.configure',
      'documents.mailbox.manage',
    ],
    (route, url) => {
      const method = route.request().method();
      if (!mailPermission(method, url.pathname)) return undefined;
      const body =
        method === 'GET' ? undefined : route.request().postDataJSON();
      if (method === 'POST' && url.pathname === '/v1/documents/mailboxes')
        saved.push(body);
      const result = mail(method, url.pathname, url.searchParams, body);
      return route.fulfill({ status: result.status, json: result.json });
    },
  );
  await visit(page, '/administration/mail');
  const main = page.getByRole('main');
  const list = main.getByRole('table', { name: 'Mailboxes' });
  const sales = list.getByRole('row', { name: /vertrieb@novamotion\.example/ });
  const buying = list.getByRole('row', { name: /einkauf@novamotion\.example/ });
  await expect(sales).toContainText('Sales');
  await expect(sales).toContainText('General');
  await expect(buying).toContainText('Incoming invoices');
  await expect(buying).toContainText('did not answer');
  await expect(main).toContainText(
    'No active mailbox has these purposes: Service.',
  );
  await expect(main).not.toContainText('password');

  await buying
    .getByRole('button', { name: 'Test connection: Einkauf' })
    .click();
  await expect(main).toContainText(/Einkauf – receiving: does not work/);
  await sales.getByRole('button', { name: 'Switch off: Vertrieb' }).click();
  await expect(sales).toContainText('Off');

  await main.getByRole('button', { name: 'Add mailbox' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add mailbox' });
  // The form counts what is missing and names what is wrong.
  const save = dialog.getByRole('button', { name: 'Save mailbox' });
  await save.click();
  await expect(dialog).toContainText('7 fields still missing');
  await dialog.getByLabel('Name').fill('Service');
  const inbox = dialog.getByRole('group', { name: 'Receiving (IMAP)' });
  const outbox = dialog.getByRole('group', { name: 'Sending (SMTP)' });
  await inbox.getByLabel('Server').fill('imap.example.com');
  await inbox.getByLabel('User').fill('service@novamotion.example');
  await inbox.getByLabel('Password').fill('wrong');
  await outbox.getByLabel('Server').fill('smtp.example.com');
  await outbox.getByLabel('User').fill('service@novamotion.example');
  await outbox.getByLabel('Password').fill('synthetic-secret');
  await outbox.getByLabel('Sender address').fill('service');
  await save.click();
  await expect(dialog).toContainText('Choose at least one purpose.');
  await dialog.getByRole('checkbox', { name: 'Service' }).click();
  await save.click();
  await expect(dialog).toContainText('Enter the sender as an email address');
  await outbox.getByLabel('Sender address').fill('service@novamotion.example');
  await save.click();
  await expect(dialog).toContainText('Not saved: Receiving (IMAP)');
  await inbox.getByLabel('Password').fill('synthetic-secret');
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(main).toContainText('The mailbox was saved.');
  await expect(
    list.getByRole('row', { name: /service@novamotion\.example/ }),
  ).toContainText('Service');
  expect(saved).toHaveLength(2);
  expect(saved[1]).toMatchObject({ name: 'Service', purposes: ['service'] });

  // The system account only sends: no inbox to fill in, no other purpose.
  await main.getByRole('button', { name: 'Add mailbox' }).click();
  await dialog.getByRole('checkbox', { name: 'Sales' }).click();
  await dialog.getByRole('checkbox', { name: 'System mail' }).click();
  await expect(
    dialog.getByRole('checkbox', { name: 'Sales' }),
  ).not.toBeChecked();
  await expect(inbox).toHaveCount(0);
  await outbox.getByLabel('Server').fill('smtp.example.com');
  await outbox.getByLabel('User').fill('noreply@novamotion.example');
  await outbox.getByLabel('Password').fill('synthetic-secret');
  await outbox.getByLabel('Sender address').fill('noreply@novamotion.example');
  await dialog.getByRole('button', { name: 'Save mailbox' }).click();
  await expect(dialog).toHaveCount(0);
  const system = list.getByRole('row', { name: /noreply@novamotion/ });
  await expect(system).toContainText('System mail');
  expect(saved[2]).toMatchObject({ purposes: ['system'] });
  expect(saved[2]).not.toHaveProperty('imap');
  await system.getByRole('button', { name: /^Test connection/ }).click();
  await expect(main).toContainText(/– sending: works/);
  expect(unexpected).toEqual([]);
});

test('fixture: mailboxes from the mail file are shown, not edited', async ({
  page,
  baseURL,
}) => {
  const endpoint = {
    host: 'imap.example.com',
    port: 993,
    tls: 'tls',
    user: 'office@example.com',
    password_set: true,
  };
  const unexpected = await openFixtureWorkspace(
    page,
    baseURL,
    ['documents.mail.read', 'documents.mail.configure'],
    (route, url) => {
      if (url.pathname === '/v1/documents/mailbox')
        return route.fulfill({
          json: { configured: true, mailboxes: [], fallback_purposes: [] },
        });
      if (url.pathname === '/v1/documents/mailboxes')
        return route.fulfill({
          json: {
            source: 'file',
            editable: false,
            fallback_purposes: [],
            items: [
              {
                id: 'default',
                name: null,
                purposes: ['general'],
                enabled: true,
                imap: { ...endpoint, folder: 'INBOX' },
                smtp: {
                  ...endpoint,
                  host: 'smtp.example.com',
                  from: 'office@example.com',
                },
              },
            ],
          },
        });
      return undefined;
    },
  );
  await visit(page, '/administration/mail');
  const main = page.getByRole('main');
  await expect(main).toContainText('come from the mail file on the server');
  await expect(main).toContainText('office@example.com');
  await expect(main.getByRole('button', { name: 'Add mailbox' })).toHaveCount(
    0,
  );
  await expect(main.getByRole('button', { name: /^Edit/ })).toHaveCount(0);
  await expect(main.getByRole('button', { name: /^Delete/ })).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test('fixture: without a mailbox nothing is said about a general mailbox', async ({
  page,
  baseURL,
}) => {
  const fallback_purposes = ['general', 'sales', 'purchasing'];
  await openFixtureWorkspace(
    page,
    baseURL,
    [
      'documents.mail.read',
      'documents.mail.configure',
      'documents.mailbox.manage',
    ],
    (route, url) => {
      if (url.pathname === '/v1/documents/mailbox')
        return route.fulfill({
          json: { configured: false, mailboxes: [], fallback_purposes },
        });
      if (url.pathname === '/v1/documents/mailboxes')
        return route.fulfill({
          json: {
            source: 'none',
            editable: true,
            fallback_purposes,
            items: [],
          },
        });
      return undefined;
    },
  );
  await visit(page, '/administration/mail');
  const main = page.getByRole('main');
  await expect(main).toContainText(
    'No mailbox is set up for this company yet.',
  );
  await expect(main).not.toContainText('general mailbox');
});
