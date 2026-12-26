import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts'],
  fixedExtension: true,
  platform: 'node',
  deps: { onlyBundle: ['hono'] },
  dts: true,
  clean: true,
});
