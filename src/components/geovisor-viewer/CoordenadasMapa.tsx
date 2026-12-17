import { useState } from 'react'
import { useMap, useMapEvents } from 'react-leaflet'

const formato = (n: number) => n.toFixed(5)

/** Coordenadas bajo el cursor (o del centro del mapa en pantalla táctil), para citar o buscar un punto exacto. */
export default function CoordenadasMapa() {
  const map = useMap()
  const [punto, setPunto] = useState<[number, number]>(() => { const c = map.getCenter(); return [c.lat, c.lng] })

  useMapEvents({
    mousemove: (e) => setPunto([e.latlng.lat, e.latlng.lng]),
    moveend: () => { const c = map.getCenter(); setPunto([c.lat, c.lng]) },
  })

  return (
    <p className="absolute bottom-9 left-3 z-[1000] rounded-lg border border-border bg-[var(--card-bg)]/90 px-2 py-1 text-[0.65rem] font-medium tabular-nums text-text-muted backdrop-blur-sm pointer-events-none"
      aria-label="Coordenadas">
      {formato(punto[0])}, {formato(punto[1])}
    </p>
  )
}
