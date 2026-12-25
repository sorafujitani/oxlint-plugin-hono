import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts', 'src/oxlint.ts'],
  format: ['esm', 'cjs'],
  fixedExtension: true,
  platform: 'node',
  dts: true,
  clean: true,
  deps: {
    neverBundle: [/^eslint(\/|$)/, /^@typescript-eslint\//, /^typescript$/],
  },
});
