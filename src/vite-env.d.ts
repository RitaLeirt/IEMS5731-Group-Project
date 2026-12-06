/// <reference types="vite/client" />

declare module 'virtual:explore-terrain-renderer' {
  type TerrainLayer = import('leaflet').Layer & {
    getContainer(): HTMLElement
    getCanvas(): HTMLCanvasElement
    getMaplibreMap(): {
      queryRenderedFeatures(options: {layers: string[]}): unknown[]
      on(event: string, callback: () => void): void
      once(event: string, callback: () => void): void
    }
  }

  export const maplibreGL: undefined | ((options: {
    style: typeof import('./components/exploreTerrainStyle').exploreTerrainStyle
    interactive: boolean
    attributionControl: boolean
    renderWorldCopies: boolean
    minZoom: number
    maxZoom: number
    fadeDuration: number
  }) => TerrainLayer)
}
