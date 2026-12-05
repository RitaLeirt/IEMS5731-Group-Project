import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const env = {
  ...process.env,
  IEMS5731_TEST_IPC: '1',
  TRAVEL_BROWSER_TRANSPORT: process.argv.includes('--pipe') ? 'pipe' : 'tcp',
  TRAVEL_TEST_SITE:''
};
function run(label, files, extra = {}) {
  console.log('\n' + label);
  const result = spawnSync(process.execPath, ['--test', '--test-concurrency=1', '--test-timeout=90000', ...files], {
    stdio: 'inherit',
    env: {
      ...env,
      ...extra
    }
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}
let failed = 0;
for (const source of ['json', 'sqlite']) failed |= run(source + ' fixture · Node HTTP', ['backend/flight-search.test.mjs'], {
  TEST_FLIGHT_SOURCE: source
});
const files = readdirSync(new URL('../tests/', import.meta.url)).filter(f => f.endsWith('.test.mjs')).map(f => 'tests/' + f);
failed |= run('Integration · Chrome (' + env.TRAVEL_BROWSER_TRANSPORT + ') and Node HTTP', files);
process.exitCode = failed ? 1 : 0;
