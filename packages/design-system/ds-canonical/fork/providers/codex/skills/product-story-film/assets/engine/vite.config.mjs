import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  root: '__WORKDIR__/video',
  cacheDir: '__WORKDIR__/.vite-film',
  plugins: [react(), tailwindcss()],
  server: { port: 5190, strictPort: true, fs: { allow: ['__WORKDIR__'] } },
})
