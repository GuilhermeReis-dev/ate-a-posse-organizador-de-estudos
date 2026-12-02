/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Caminhos relativos no build.
  base: './',
  // Portas próprias da versão pública (5173, 5174 e 5175 são de outro app:
  // mesma porta = o navegador mistura os dados guardados no aparelho).
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
  test: { environment: 'node' },
});
