import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    proxy: { '/api/service-autopilot': { target: 'http://127.0.0.1:4317' } },
  },
  build: {
    outDir: 'dist/service-autopilot',
    rolldownOptions: { input: resolve(import.meta.dirname, 'service-autopilot.html') },
  },
  test: { include: ['src/features/service-autopilot/**/*.test.{ts,tsx}'], environment: 'node', maxWorkers: 2 },
});
