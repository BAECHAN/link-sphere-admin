import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import query from '@tanstack/eslint-plugin-query';
import router from '@tanstack/eslint-plugin-router';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const BLOCKS = ['if', 'for', 'while', 'do', 'switch', 'try'];

export default tseslint.config(
  // 워크트리 안의 산출물까지 빼려면 앞에 **/ 가 있어야 한다
  { ignores: ['**/dist/**', '**/.claude/**', '**/*.gen.ts', '**/coverage/**'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat['recommended-latest'],
  jsxA11y.flatConfigs.recommended,
  query.configs['flat/recommended'],
  router.configs['flat/recommended'],
  prettier,
  {
    plugins: { '@stylistic': stylistic },
    languageOptions: { globals: { ...globals.browser } },
    settings: {
      // 받은 속성을 HTML 요소에 그대로 넘기는 공용 부품도 접근성 검사를 받게 한다
      'jsx-a11y': { components: { Button: 'button', Input: 'input', Label: 'label' } },
    },
    rules: {
      curly: ['error', 'all'],
      '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: ['return', ...BLOCKS] },
        { blankLine: 'always', prev: BLOCKS, next: '*' },
        { blankLine: 'always', prev: ['const', 'let'], next: '*' },
        { blankLine: 'any', prev: ['const', 'let'], next: ['const', 'let'] },
      ],
    },
  },
  {
    files: ['src/features/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(\\.\\./|@/(features|layout|routes)/)',
              message:
                '기능은 다른 기능이나 화면 틀을 가져다 쓰지 않는다. 여러 기능의 조립은 src/layout이나 src/routes에서 한다.',
            },
          ],
        },
      ],
    },
  },
  { files: ['scripts/**', '*.config.{js,ts}'], languageOptions: { globals: { ...globals.node } } }
);
