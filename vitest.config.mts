import { configDefaults, defineConfig } from 'vitest/config';

// Unter .claude liegen Arbeitskopien anderer Branches mit eigenen Tests.
export default defineConfig({ test: { exclude: [...configDefaults.exclude, '.claude/**'] } });
