import { useEffect } from 'react'
import { useMap, useMapEvents } from 'react-leaflet'
import { escribirVista } from '@/lib/geovisores/vistaCompartida'

/** Mantiene en la URL el centro, el zoom, las capas y el mapa base, para que copiar el enlace comparta lo que se ve. */
export default function VistaEnUrl({ capas, basemap }: { capas: string[]; basemap: string | null }) {
  const map = useMap()

  const guardar = () => {
    const c = map.getCenter()
    const params = escribirVista(new URLSearchParams(window.location.search), { centro: [c.lat, c.lng], zoom: map.getZoom(), capas, basemap })
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?${params}${window.location.hash}`)
  }

  useMapEvents({ moveend: guardar })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- guardar solo depende de capas y basemap además del mapa
  useEffect(guardar, [capas.join(','), basemap])

  return null
}
