import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { cifraProxyPlugin } from './server/cifraProxy.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), cifraProxyPlugin()],
  server: {
    host: true,
    port: 5173,
  },
})
