/** @type {import('@commitlint/types').UserConfig} */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      1,
      'always',
      ['api', 'mobile', 'config', 'eslint-config', 'tsconfig', 'repo', 'docker', 'ci', 'deps'],
    ],
  },
};
