import { defineConfig, devices } from '@playwright/test'
import { resolve } from 'node:path'

import { API_URL, APP_URL } from './e2e/support/addresses'

/** Where the backend is. By default, where it is next to this project; `E2E_BACKEND` changes it. */
const BACKEND: string = resolve(process.env['E2E_BACKEND'] ?? '../../NodeJS_APIs/Backend_PersonalFinances')

const isCI: boolean = process.env['CI'] !== undefined

/**
 * The tests use the real application: this frontend, its backend and a SQL
 * Server database only for them. Playwright starts both servers.
 */
export default defineConfig({
	testDir: './e2e',
	// The emails of every test arrive at the same mailbox
	workers: 1,
	timeout: 60_000,
	expect: { timeout: 10_000 },
	forbidOnly: isCI,
	retries: isCI ? 1 : 0,
	reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
	use: {
		...devices['Desktop Chrome'],
		baseURL: APP_URL,
		locale: 'es-MX',
		timezoneId: 'America/Mexico_City',
		// A test that fails leaves what it saw, step by step
		trace: 'retain-on-failure'
	},
	webServer: [
		{ command: 'npm run start:e2e', cwd: BACKEND, url: `${API_URL}bank`, timeout: 180_000, reuseExistingServer: !isCI },
		{ command: 'npx ng serve --configuration e2e --port 4210', url: APP_URL, timeout: 180_000, reuseExistingServer: !isCI }
	]
})
