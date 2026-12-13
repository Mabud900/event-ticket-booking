/**
 * Test report generator.
 *
 * Runs the suite with JSON output, then writes docs/test-report.md with:
 * totals, per-suite results and a coverage snapshot. The report is the
 * artifact required by the kata ("a test report showing the results of
 * your test suite").
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backend = path.resolve(__dirname, '..');

function run(cmd, args, env = {}) {
  return execFileSync(cmd, args, {
    cwd: backend,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    maxBuffer: 32 * 1024 * 1024
  });
}

const when = new Date().toISOString();
console.log('Running tests (JSON reporter)...');
const jsonOut = path.join(backend, 'coverage', 'vitest-results.json');
mkdirSync(path.dirname(jsonOut), { recursive: true });
run('npx', ['vitest', 'run', '--reporter=json', `--outputFile=${jsonOut}`]);

let summary;
try {
  summary = JSON.parse(readFileSync(jsonOut, 'utf8'));
} catch (e) {
  console.error('Could not parse vitest JSON output:', e.message);
  process.exit(1);
}

console.log('Running coverage...');
try {
  run('npx', ['vitest', 'run', '--coverage'], { CI: '1' });
} catch (e) {
  console.error('Coverage run failed (non-fatal):', e.message?.slice(0, 300));
}

const coverageSummaryPath = path.join(backend, 'coverage', 'coverage-summary.json');
let coverageTable = '_Coverage run unavailable._';
if (existsSync(coverageSummaryPath)) {
  const cov = JSON.parse(readFileSync(coverageSummaryPath, 'utf8'));
  const total = cov.total;
  const pct = (obj) => `${obj.pct.toFixed(2)}%`;
  coverageTable = [
    '| Metric | Coverage |',
    '| --- | --- |',
    `| Statements | ${pct(total.statements)} |`,
    `| Branches | ${pct(total.branches)} |`,
    `| Functions | ${pct(total.functions)} |`,
    `| Lines | ${pct(total.lines)} |`
  ].join('\n');
}

const fmt = (n) => (n === 1 ? '1 test' : `${n} tests`);
const passAll = summary.numPassedTests === summary.numTotalTests;

const lines = [];
lines.push('# Test Report — TicketVault Backend');
lines.push('');
lines.push(`Generated: ${when}`);
lines.push('');
lines.push('## Summary');
lines.push('');
lines.push(`- **Test files**: ${summary.numPassedTestSuites}/${summary.numTotalTestSuites} passed`);
lines.push(`- **Tests**: ${fmt(summary.numPassedTests)} passed, ${fmt(summary.numFailedTests)} failed, ${fmt(summary.numPendingTests)} skipped`);
lines.push(`- **Result**: ${passAll ? ' ALL PASSING' : ' FAILURES PRESENT'}`);
lines.push('');
lines.push('## Coverage (v8 provider)');
lines.push('');
lines.push(coverageTable);
lines.push('');
lines.push('## Suites');
lines.push('');
lines.push('| Suite | File | Tests |');
lines.push('| --- | --- | --- |');
for (const suite of summary.testResults) {
  const file = path.relative(backend, suite.name).replace(/\\/g, '/');
  const count = suite.assertionResults?.length ?? 0;
  const status = suite.status === 'passed' ? '' : '';
  lines.push(`| ${status} | \`${file}\` | ${count} |`);
}
lines.push('');
lines.push('## Per-test detail');
lines.push('');
for (const suite of summary.testResults) {
  lines.push(`### ${path.relative(backend, suite.name)}`);
  lines.push('');
  for (const t of suite.assertionResults ?? []) {
    lines.push(`- ${t.status === 'passed' ? '' : ''} ${t.fullName}`);
  }
  lines.push('');
}

const outPath = path.resolve(backend, '..', 'docs', 'test-report.md');
mkdirSync(path.dirname(outPath), { recursive: true });
writeFileSync(outPath, lines.join('\n'));
console.log(`Report written to ${path.relative(path.resolve(backend, '..'), outPath)}`);
if (!passAll) process.exitCode = 1;
