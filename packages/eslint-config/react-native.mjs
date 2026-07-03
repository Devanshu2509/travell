import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import base from './base.mjs';

/**
 * ESLint preset for the Expo / React Native mobile application.
 *
 * @type {import('typescript-eslint').ConfigArray}
 */
export default tseslint.config(
  ...base,
  {
    files: ['**/*.{ts,tsx}'],
    ...react.configs.flat.recommended,
    languageOptions: {
      ...react.configs.flat.recommended.languageOptions,
      globals: {
        ...globals.browser,
      },
    },
    settings: {
      react: { version: 'detect' },
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Not needed with the automatic JSX runtime (Expo/Babel).
      'react/react-in-jsx-scope': 'off',
      // TypeScript already validates component props; propTypes are redundant.
      'react/prop-types': 'off',
    },
  },
);
