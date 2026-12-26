import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.api-spec.ts'],
    globalSetup: 'test/support/global-setup.ts',
    // All files use the same database.
    fileParallelism: false,
  },
});
