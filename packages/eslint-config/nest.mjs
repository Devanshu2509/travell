import tseslint from 'typescript-eslint';
import base from './base.mjs';

/**
 * ESLint preset for the NestJS API application.
 * Decorator-heavy code relaxes a couple of base rules that fight framework idioms.
 *
 * @type {import('typescript-eslint').ConfigArray}
 */
export default tseslint.config(...base, {
  rules: {
    '@typescript-eslint/interface-name-prefix': 'off',
    '@typescript-eslint/explicit-function-return-type': 'off',
    '@typescript-eslint/explicit-module-boundary-types': 'off',
    // NestJS relies on `emitDecoratorMetadata`: constructor-injected classes must
    // be VALUE imports so their runtime reference survives for DI metadata. The
    // consistent-type-imports autofix rewrites them to `import type`, which the
    // compiler elides and silently breaks dependency injection. Disable it for
    // Nest code.
    '@typescript-eslint/consistent-type-imports': 'off',
  },
});
