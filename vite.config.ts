import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// Safari 15+ (older iPads and iPhones): the 3D map library uses class static blocks (Safari 16.4), so the build lowers them
// (owner, 5 Dec 2026: the 3D map did not open on his iPad or phone). The map's worker is built the same way (city3d.tsx).
const target = ['es2020', 'safari15', 'chrome100', 'firefox100', 'edge100']
export default defineConfig(({ mode }) => {
  // `vite build --mode offline` (scripts/build-offline.mjs): one script, one stylesheet, fonts and pictures inside them, so the
  // whole site fits in a single HTML file that opens by double-click with no internet (owner, 5 Dec 2026). It always runs on
  // the local demo data: no accounts, no AI, whatever .env holds.
  const offline = mode === 'offline'
  // `vite build --mode mirror` (owner, 8 Dec 2026): the same demo data as the offline kit, but as a normal multi-file site for free
  // static hosting (the backup demo the audience opens by QR): no accounts, no AI, whatever .env holds.
  const demoOnly = offline || mode === 'mirror'
  return {
    plugins: [react()],
    base: offline ? './' : '/',
    build: {
      target,
      ...(offline ? { assetsInlineLimit: () => true, cssCodeSplit: false, modulePreload: false, rollupOptions: { output: { inlineDynamicImports: true } } } : {}),
    },
    worker: { format: 'es' as const },
    ...(demoOnly ? { define: { 'import.meta.env.VITE_SUPABASE_URL': '""', 'import.meta.env.VITE_SUPABASE_ANON_KEY': '""', 'import.meta.env.VITE_GOOGLE_CLIENT_ID': '""', 'import.meta.env.VITE_DEMO_MIRROR': '"1"', 'import.meta.env.VITE_OFFLINE': '"1"' } } : {}),
  }
})
