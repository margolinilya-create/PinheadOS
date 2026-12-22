import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './e2e', testMatch: /shots\.ftmp\.spec\.ts/, outputDir: `/private/tmp/claude-501/s/880615775881/scratchpad/pwout-${process.pid}`, use: { baseURL: 'http://localhost:5297', timezoneId: 'Europe/Moscow' } });
