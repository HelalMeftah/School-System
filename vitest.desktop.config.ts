import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests-desktop/**/*.test.ts', 'server/src/**/*.test.ts'],
  },
})
