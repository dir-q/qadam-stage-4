import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => {
  const standalone = mode === 'offline'
  const env = loadEnv(mode, '.', 'VITE_')
  const selected = standalone || mode === 'demo' ? 'demo' : env.VITE_QADAM_MODE || 'demo'
  if (!['demo', 'live'].includes(selected)) throw Error('VITE_QADAM_MODE: demo | live')
  const live = selected === 'live'
  const url = env.VITE_SUPABASE_URL || ''
  if (
    live &&
    (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
      !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY || ''))
  )
    throw Error('Live mode requires an HTTPS Supabase project origin and sb_publishable_ key')
  return {
    define: { __QADAM_LIVE__: JSON.stringify(live) },
    plugins: [
      react(),
      standalone && viteSingleFile(),
      {
        name: 'qadam-connection-policy',
        apply: 'build',
        transformIndexHtml() {
          return [
            {
              tag: 'meta',
              attrs: {
                'http-equiv': 'Content-Security-Policy',
                content: 'connect-src ' + (live ? url : "'none'"),
              },
              injectTo: 'head-prepend' as const,
            },
          ]
        },
      },
    ],
    build: {
      target: 'chrome90',
      outDir: standalone ? 'offline' : 'dist',
      assetsInlineLimit: standalone ? 1_000_000 : 0,
    },
  }
})
