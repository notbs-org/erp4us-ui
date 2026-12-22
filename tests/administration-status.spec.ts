import { expect, test } from '@playwright/test';
import {
  expectScope,
  openWorkspaceAccess,
} from './support/workspace-preferences';

const tenant = 'ddcae139-c1e8-47d2-8b48-349cb6f30ce5';
const organization = '3e793fb5-75a7-45f6-8f66-45a58fcec674';

test('the administration overview names a mailbox that fails and a server short of space', async ({
  page,
}) => {
  await page.route('**/v1/**', (route) => route.fulfill({ status: 404 }));
  await page.route('**/v1/session', (route) =>
    route.fulfill({
      json: {
        display_name: 'Ada Operator',
        grants: [
          {
            tenant_id: tenant,
            organization_id: organization,
            organization_name: 'Plant North',
            permissions: ['documents.mail.read'],
          },
        ],
        platform_permissions: [
          'platform.health.read',
          'platform.services.read',
        ],
      },
    }),
  );
  await page.route('**/v1/documents/mailbox', (route) =>
    route.fulfill({
      json: {
        configured: true,
        fallback_purposes: [],
        mailboxes: [
          {
            id: 'default',
            name: 'Office',
            purposes: ['general'],
            enabled: true,
            last_poll_at: '2026-12-22T09:00:00Z',
            last_success_at: null,
            last_error: 'The server rejected the user name or password',
          },
        ],
      },
    }),
  );
  await page.route('**/v1/admin/service-releases', (route) =>
    route.fulfill({
      json: {
        deployment_id: 'b0a1c2d3-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
        services: [],
        history: [],
        host: {
          disk_free_bytes: 4e9,
          disk_total_bytes: 80e9,
          memory_available_bytes: 3e9,
          memory_total_bytes: 16e9,
          last_backup_at_unix_ms: null,
        },
      },
    }),
  );
  await page.goto('/');
  await openWorkspaceAccess(page);
  await page.getByLabel('Demo token').fill('synthetic-administrator');
  await page.getByRole('button', { name: 'Use for this session' }).click();
  await expectScope(page);
  await page
    .getByRole('navigation', { name: 'Modules' })
    .getByRole('link', { name: 'Administration' })
    .click();

  const mail = page.getByRole('listitem').filter({ hasText: 'Incoming mail' });
  await expect(mail).toContainText('Mail is not arriving');
  await expect(mail).toContainText('Never');
  const server = page
    .getByRole('listitem')
    .filter({ hasText: 'Little space left' });
  await expect(server).toContainText('4 GB of 80 GB');
  await expect(server).toContainText('None yet');
  if (process.env['SHOT']) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: process.env['SHOT'] + '-wide.png' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: process.env['SHOT'] + '-phone.png',
      fullPage: true,
    });
    await page.setViewportSize({ width: 1280, height: 720 });
  }

  await mail.getByRole('link', { name: 'Check mailbox' }).click();
  await expect(page).toHaveURL(/\/administration\/mail/);
  await expect(
    page.getByText('The server rejected the user name or password.'),
  ).toBeVisible();
});
