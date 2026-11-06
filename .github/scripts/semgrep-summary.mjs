// Prints a Markdown summary of a Semgrep JSON report, for the GitHub job summary.
// Usage: node semgrep-summary.mjs <semgrep.json>
import { readFileSync } from 'node:fs';

const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const findings = report.results;
const scanned = report.paths?.scanned?.length;

console.log('### Static analysis (Semgrep)\n');
console.log(`Scanned ${scanned ?? 'all'} files: **${findings.length} finding${findings.length === 1 ? '' : 's'}**.\n`);

if (findings.length > 0) {
  console.log('| Severity | Rule | Location |');
  console.log('|---|---|---|');
  for (const f of findings) {
    console.log(`| ${f.extra.severity} | \`${f.check_id.split('.').slice(-1)[0]}\` | ${f.path}:${f.start.line} |`);
  }
  console.log('');
}

if (report.errors.length > 0) {
  console.log(`Semgrep reported ${report.errors.length} scan error(s); see the report artifact.\n`);
}
