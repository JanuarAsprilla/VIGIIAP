import { useRef, useState } from 'react'
import { useMap, useMapEvents } from 'react-leaflet'
import { Plus, Minus, LocateFixed } from 'lucide-react'
import { useAislarEventosDelMapa } from '@/hooks/useAislarEventosDelMapa'

const BOTON = 'grid place-items-center w-11 h-11 md:w-9 md:h-9 text-text transition-colors hover:bg-bg-alt hover:text-primary-700 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700'

/**
 * Acercar, alejar y volver a la vista inicial. El control de zoom de Leaflet está oculto en toda la
 * plataforma (index.css), así que sin este el visor solo se podía acercar con la rueda o el pellizco.
 */
export default function ControlesZoom({ centro, zoomInicial }: { centro: [number, number]; zoomInicial: number }) {
  const map = useMap()
  const ref = useRef<HTMLDivElement>(null)
  useAislarEventosDelMapa(ref)

  const [limites, setLimites] = useState(() => ({ enMinimo: map.getZoom() <= map.getMinZoom(), enMaximo: map.getZoom() >= map.getMaxZoom() }))
  useMapEvents({
    zoomend: () => setLimites({ enMinimo: map.getZoom() <= map.getMinZoom(), enMaximo: map.getZoom() >= map.getMaxZoom() }),
  })

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Controles de zoom"
      className="absolute top-[4.5rem] right-3 z-[1000] flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-[var(--card-bg)]/95 shadow-md backdrop-blur-sm"
    >
      <button type="button" onClick={() => map.zoomIn()} disabled={limites.enMaximo} aria-label="Acercar" title="Acercar" className={BOTON}>
        <Plus className="w-4 h-4" aria-hidden="true" />
      </button>
      <button type="button" onClick={() => map.zoomOut()} disabled={limites.enMinimo} aria-label="Alejar" title="Alejar" className={BOTON}>
        <Minus className="w-4 h-4" aria-hidden="true" />
      </button>
      <button type="button" onClick={() => map.setView(centro, zoomInicial)} aria-label="Volver a la vista inicial" title="Vista inicial" className={BOTON}>
        <LocateFixed className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  )
}
