import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import contentApi from './cms/contentApi.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), contentApi()],
  server: {
    watch: {
      // Saving in the admin writes a backup here; don't reload the page for it.
      ignored: ['**/cms/backups/**'],
    },
  },
})
