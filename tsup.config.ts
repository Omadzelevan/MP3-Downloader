import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { worker: 'src/worker/index.ts' },
  format: ['cjs'],
  target: 'node20',
  platform: 'node',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  minify: false,
  splitting: false,
  outExtension: () => ({ js: '.cjs' }),
  tsconfig: 'tsconfig.json'
});
