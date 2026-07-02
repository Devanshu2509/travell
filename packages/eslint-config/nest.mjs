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
  },
});
