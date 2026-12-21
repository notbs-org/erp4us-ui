// Copy the published API contracts from a core checkout, so the browser tests
// can check that the mock sandbox answers as the services do:
//   node scripts/sync-contracts.mjs ../core
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const core = resolve(process.argv[2] ?? '../core');
const target = resolve('tests/contracts');
const revision = execFileSync('git', ['-C', core, 'rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();
for (const part of ['openapi', 'schemas']) {
  rmSync(join(target, part), { recursive: true, force: true });
  mkdirSync(join(target, part), { recursive: true });
  cpSync(join(core, 'contracts', part), join(target, part), {
    recursive: true,
  });
}
writeFileSync(join(target, 'core-revision'), `${revision}\n`);
console.log(`Contracts of core ${revision} copied to tests/contracts.`);
