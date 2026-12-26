import angular from 'angular-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    '**/dist/',
    '**/.angular/',
    '**/node_modules/',
    'backend/src/generated/',
    'frontend/test-results/',
    'frontend/playwright-report/',
    'documentation/',
    'dormitory-maintenance-backend/',
    'dormitory-maintenance-frontend/',
  ]),
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    files: ['shared/**/*.ts'],
    rules: {
      // Everything in shared can end up in the browser, so it must not reach the other two.
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/backend/**', '**/frontend/**', '@nestjs/*', '@prisma/*', '@angular/*'],
              message: 'shared must not import from the backend or the frontend.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['frontend/src/**/*.ts'],
    extends: [angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
  },
  {
    files: ['frontend/src/**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
  },
);
