import process from 'node:process'

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Link previews need the full address of the image. Vercel gives the site's address during its build,
// and VITE_SITE_URL can replace it, for example for a custom domain.
const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL
const siteUrl = (process.env.VITE_SITE_URL || (vercelDomain ? `https://${vercelDomain}` : '')).replace(/\/$/, '')

const siteUrlPlugin = {
  name: 'sinop-site-url',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', siteUrl) },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), siteUrlPlugin],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
