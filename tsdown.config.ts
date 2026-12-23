import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: 'src/index.ts',
  format: 'esm',
  target: 'node18',
  platform: 'neutral',
  dts: true,
  fixedExtension: false,
});
