import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(viteConfig, defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'electron/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'src/App.tsx',
        'src/features/anonsurf/hooks/**/*.ts',
        'src/features/anonsurf/**/*.tsx',
        'src/features/multitor/config/**/*.ts',
        'src/features/multitor/import-export/**/*.ts',
        'electron/ipc/**/*.ts',
        'electron/backend/core/**/*.ts',
      ],
    },
  },
}));
