import { existsSync } from 'node:fs';
import { cruise } from 'dependency-cruiser';
import config from '../dependency-cruiser.config.ts';

const targets = ['domains', 'src'].filter((dir) => existsSync(dir));
const result = await cruise(targets, {
  validate: true,
  ruleSet: { forbidden: config.forbidden },
  doNotFollow: config.options?.doNotFollow,
  tsConfig: config.options?.tsConfig,
  enhancedResolveOptions: config.options?.enhancedResolveOptions
});

const output = result.output;
if (typeof output === 'string') {
  console.log(output);
  process.exit(0);
}

const violations = output.summary.violations;
const errors = violations.filter((v) => v.rule.severity === 'error');
const warnings = violations.filter((v) => v.rule.severity === 'warn');

for (const v of violations) {
  console.error(`  ${v.rule.severity} ${v.rule.name}: ${v.from} -> ${v.to}`);
}

const stats = `${output.summary.totalCruised} modules, ${output.summary.totalDependenciesCruised} dependencies cruised`;
if (errors.length > 0) {
  console.error(`\n${errors.length} boundary error(s), ${warnings.length} warning(s). ${stats}.`);
  process.exit(1);
}

console.log(`Boundaries clean (${stats}).`);
