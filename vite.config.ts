import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// Safari 15+ (older iPads and iPhones): the 3D map library uses class static blocks (Safari 16.4), so the build lowers them
// (owner, 5 Dec 2026: the 3D map did not open on his iPad or phone). The map's worker is built the same way (city3d.tsx).
const target = ['es2020', 'safari15', 'chrome100', 'firefox100', 'edge100']
export default defineConfig({ plugins: [react()], build: { target }, worker: { format: 'es' } })
