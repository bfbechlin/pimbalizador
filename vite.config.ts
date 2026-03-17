import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import webExtension from 'vite-plugin-web-extension';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig(({ mode }) => ({
  root: resolve(__dirname, 'src'),
  base: '',
  define: {
    __DEBUG__: JSON.stringify(mode === 'development'),
  },
  plugins: [
    tailwindcss(),
    preact(),
    webExtension({
      manifest: () => JSON.parse(readFileSync(resolve(__dirname, 'manifest.json'), 'utf-8')),
    }),
  ],
  publicDir: resolve(__dirname, 'public'),
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: true,
  },
}));
