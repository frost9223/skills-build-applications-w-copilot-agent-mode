// CodeQL uploads alerts even when analysis succeeds. Enforce the release policy separately.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
const files = readdirSync(dir).filter(path => path.endsWith('.sarif'));
let runs = 0;
let blocked = 0;
for (const file of files) {
  const report = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  for (const run of report.runs) {
    const driver = run.tool.driver;
    if (driver.name !== 'CodeQL') continue;
    runs++;
    const rules = new Map();
    for (const component of [driver, ...(run.tool.extensions ?? [])]) {
      for (const rule of component.rules ?? []) {
        const severity = Number(rule.properties?.['security-severity']);
        if (Number.isFinite(severity)) rules.set(rule.id, severity);
      }
    }
    for (const result of run.results) {
      const id = result.ruleId ?? result.rule?.id;
      const score = rules.get(id);
      if (score >= 7) {
        const location = result.locations?.[0]?.physicalLocation;
        console.error('Release blocked by', id, 'with security severity', score,
          'in', location?.artifactLocation?.uri, 'at line', location?.region?.startLine);
        blocked++;
      }
    }
  }
}
if (!runs) throw new Error('Missing CodeQL results');
console.log('CodeQL reports scanned:', runs, 'High or critical findings:', blocked);
if (blocked) process.exitCode = 1;
