// @ts-check
import tseslint from 'typescript-eslint';
import angular from '../../tooling/eslint/angular.mjs';
import nestjs from '../../tooling/eslint/nestjs.mjs';

export default tseslint.config(
  ...angular({
    tsconfigRootDir: import.meta.dirname,
    tsFiles: ['frontend-app/**/*.ts'],
    htmlFiles: ['frontend-app/**/*.html'],
    selectorPrefix: ['app'],
  }),
  ...nestjs({
    tsconfigRootDir: import.meta.dirname,
    files: ['backend-core/**/*.ts'],
  }),
  {
    files: ['**/*.ts'],
    rules: {
      // Numbers in log lines and URLs are fine.
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // `value as T` is how this code narrows after a check; the style rule would turn it into `value!`, which no-non-null-assertion forbids.
      '@typescript-eslint/non-nullable-type-assertion-style': 'off',
    },
  },
  {
    // @angular-eslint rules must stay scoped to files where the plugin is registered.
    files: ['frontend-app/**/*.ts'],
    rules: {
      // The architecture this app copies from trackify uses Eager change detection throughout.
      '@angular-eslint/prefer-on-push-component-change-detection': 'off',
      // A component without logic is an empty class with a decorator.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
    },
  },
);
