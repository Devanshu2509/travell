import { defineConfig, globalIgnores } from 'eslint/config';

import apiConfig from './apps/api/eslint.config.mjs';
import mobileConfig from './apps/mobile/eslint.config.mjs';
import configPackageConfig from './packages/config/eslint.config.mjs';

/**
 * Authoritative ESLint configuration for the whole monorepo.
 *
 * Flat config resolves a single config file per run, searching from the cwd
 * upward. Tools that run from the repository root — notably lint-staged in the
 * Husky pre-commit hook — need a config here, and per-workspace `eslint .` runs
 * (e.g. via `turbo lint`) also resolve upward to this file when run from root.
 *
 * Each workspace still owns its own `eslint.config.mjs` (the single source of
 * truth for which shared preset it uses, and what `turbo lint` runs per
 * package). This root config simply composes those per-workspace configs and
 * scopes each to its paths via `files`, so the correct rule set applies to the
 * correct code during a repo-wide run.
 */
export default defineConfig([
  globalIgnores([
    '**/dist/**',
    '**/build/**',
    '**/coverage/**',
    '**/.turbo/**',
    '**/.expo/**',
    '**/node_modules/**',
  ]),
  {
    files: ['apps/api/**/*.ts'],
    extends: [apiConfig],
  },
  {
    files: ['apps/mobile/**/*.{ts,tsx}'],
    extends: [mobileConfig],
  },
  {
    files: ['packages/config/**/*.ts'],
    extends: [configPackageConfig],
  },
]);
