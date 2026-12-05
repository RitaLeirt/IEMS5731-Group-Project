import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react(), {
    name: 'explore-terrain-renderer',
    resolveId(id) {
      if (id === 'virtual:explore-terrain-renderer') return '\0' + id
    },
    async load(id) {
      if (id !== '\0virtual:explore-terrain-renderer') return
      const renderer = '@maplibre/maplibre-gl-leaflet'
      return await this.resolve(renderer) && await this.resolve('maplibre-gl')
        ? `export {maplibreGL} from '${renderer}'`
        : 'export const maplibreGL = undefined'
    },
  }],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
})
