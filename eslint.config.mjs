// @ts-check
import js from '@eslint/js';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const WEB_FILES = ['apps/web/**/*.{ts,tsx,js,mjs}'];

/**
 * eslint-config-next를 apps/web에만 적용한다.
 * - 'next/typescript' 항목은 뺀다: typescript-eslint 플러그인을 다시 등록해서 아래 루트 설정과 충돌한다.
 * - files가 없는 규칙 항목(next/core-web-vitals)도 apps/web으로 좁힌다. 그대로 두면 패키지에까지 적용된다.
 */
const nextConfigsForWeb = nextCoreWebVitals
  .filter((config) => config.name !== 'next/typescript')
  .map((config) => {
    // ignores만 있는 항목은 전역 무시 목록이므로 그대로 둔다
    const isIgnoresOnly = Object.keys(config).every((key) => key === 'ignores' || key === 'name');
    if (isIgnoresOnly) return config;
    // 나머지(규칙·플러그인)는 files가 없더라도 apps/web으로 범위를 좁힌다
    return { ...config, files: WEB_FILES, settings: { ...config.settings, next: { rootDir: 'apps/web' } } };
  });

export default defineConfig(
  globalIgnores(['**/node_modules/**', '**/.next/**', '**/dist/**', '**/coverage/**', '**/next-env.d.ts']),

  js.configs.recommended,

  // Next 설정은 자체 파서를 지정한다. 아래 typescript-eslint 블록이 파서를 다시 덮어쓰도록 반드시 앞에 둔다
  // (flat config는 나중 설정이 이긴다).
  ...nextConfigsForWeb,

  // 타입 정보를 쓰는 규칙 (no-floating-promises, no-unsafe-* 등). any 금지 규칙도 여기 포함된다.
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      // 템플릿 리터럴에 숫자를 넣는 것은 에러 메시지에서 흔하고 안전하다
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },

  // 설정 파일과 JS 파일에는 타입 정보 규칙을 끈다 (tsconfig 대상이 아님)
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },

  // ADR-0004: 엔진은 결정적이어야 한다. 시간과 난수는 주입받는다.
  {
    files: ['packages/engine/src/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: '엔진에서는 주입받은 Rng를 쓴다 (ADR-0004).' },
        { object: 'Date', property: 'now', message: '엔진은 현재 시각을 읽지 않는다. 시각은 주입받는다 (ADR-0004).' },
        { object: 'Math', property: 'exp', message: '근사 허용 함수는 엔진마다 결과가 달라 결정성을 깬다 (ADR-0008).' },
        { object: 'Math', property: 'log', message: '근사 허용 함수는 엔진마다 결과가 달라 결정성을 깬다.' },
        { object: 'Math', property: 'pow', message: '근사 허용 함수는 엔진마다 결과가 달라 결정성을 깬다. ** 연산자도 같다.' },
        { object: 'Math', property: 'sin', message: '근사 허용 함수는 엔진마다 결과가 달라 결정성을 깬다.' },
        { object: 'Math', property: 'cos', message: '근사 허용 함수는 엔진마다 결과가 달라 결정성을 깬다.' },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date']", message: '엔진은 Date를 쓰지 않는다. 시각은 주입받는다 (ADR-0004).' },
        { selector: "BinaryExpression[operator='**']", message: '** 는 Math.pow와 같이 근사가 허용되어 결정성을 깬다. 정수 거듭제곱은 곱셈으로 쓴다.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: '엔진은 DOM을 모른다 (ADR-0004).' },
        { name: 'document', message: '엔진은 DOM을 모른다 (ADR-0004).' },
        { name: 'fetch', message: '엔진은 네트워크를 모른다 (ADR-0004).' },
      ],
    },
  },

  // ADR-0005: 의존 방향. 엔진과 팩은 앱이나 React를 import하지 않는다.
  {
    files: ['packages/engine/src/**/*.ts', 'packages/pack-fantasy/src/**/*.ts', 'packages/shared/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-dom', 'next', 'next/*', 'next-intl', 'next-intl/*'], message: '패키지는 UI 프레임워크에 의존하지 않는다 (ADR-0005).' },
            { group: ['@slop/web', '**/apps/**'], message: '패키지에서 앱을 import하지 않는다 (ADR-0005 의존 방향).' },
          ],
        },
      ],
    },
  },
  {
    files: ['packages/engine/src/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-dom', 'next', 'next/*', 'next-intl', 'next-intl/*'], message: '엔진은 UI 프레임워크에 의존하지 않는다 (ADR-0004).' },
            { group: ['@slop/*'], message: '엔진은 다른 워크스페이스 패키지에 의존하지 않는다 (ADR-0005 의존 방향).' },
          ],
        },
      ],
    },
  },
);
