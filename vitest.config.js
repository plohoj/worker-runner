import { playwright } from '@vitest/browser-playwright'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

/**
 * Tests import the packages through their public barrels. Mapping the barrels to the
 * sources keeps `npm start` honest: no build is needed after a source change.
 */
const workspacePackage = (name) => fileURLToPath(new URL(`packages/${name}/index.ts`, import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      '@worker-runner/core': workspacePackage('core'),
      '@worker-runner/promise': workspacePackage('promise'),
      '@worker-runner/rx': workspacePackage('rx'),
    },
  },
  test: {
    setupFiles: ['./test/support/setup.ts'],
    browser: {
      provider: playwright(),
      enabled: true,
      headless: true,
      instances: [
        { browser: 'chromium' },
        { browser: 'firefox' },
      ],
      screenshotFailures: false,
    },
    coverage: {
      enabled: false,
      provider: 'istanbul',
    },
  },
});
