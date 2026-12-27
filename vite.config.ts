import { defineConfig } from 'vite';

/* Porta fixa: a partida salva no navegador fica ligada ao endereço. */
export default defineConfig({
  base: './',
  server: { port: 5175, strictPort: true },
  build: { chunkSizeWarningLimit: 1200 },
});
