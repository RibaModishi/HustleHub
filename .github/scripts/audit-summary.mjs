// Prints a Markdown summary of an `npm audit --json` report, for the GitHub job summary.
// Usage: node audit-summary.mjs "<heading>" <report.json>
import { readFileSync } from 'node:fs';

const [heading, file] = process.argv.slice(2);
const report = JSON.parse(readFileSync(file, 'utf8'));

if (report.error) {
  console.log(`### ${heading}\n\nnpm audit failed to run: ${report.error.summary || report.error.code}\n`);
  process.exit(0);
}

const counts = report.metadata.vulnerabilities;
const order = ['critical', 'high', 'moderate', 'low', 'info'];

console.log(`### ${heading}\n`);
console.log('| Critical | High | Moderate | Low | Total |');
console.log('|---:|---:|---:|---:|---:|');
console.log(`| ${counts.critical} | ${counts.high} | ${counts.moderate} | ${counts.low} | ${counts.total} |\n`);

const serious = Object.entries(report.vulnerabilities)
  .filter(([, v]) => v.severity === 'critical' || v.severity === 'high')
  .sort(([, a], [, b]) => order.indexOf(a.severity) - order.indexOf(b.severity));

if (serious.length > 0) {
  console.log('| Severity | Package | Direct dependency | Fix available |');
  console.log('|---|---|---|---|');
  for (const [name, v] of serious) {
    const fix = v.fixAvailable === true ? 'yes' : v.fixAvailable ? `breaking change (${v.fixAvailable.name}@${v.fixAvailable.version})` : 'no';
    console.log(`| ${v.severity} | ${name} | ${v.isDirect ? 'yes' : 'no'} | ${fix} |`);
  }
  console.log('');
}
