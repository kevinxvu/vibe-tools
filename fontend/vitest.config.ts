import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts: tests need neither React nor the production obfuscation
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } });
