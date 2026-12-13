import { useRef, useState } from 'react'
import { Popup, useMapEvents } from 'react-leaflet'
import type * as L from 'leaflet'
import './popup-tema.css'
import api from '@/lib/api'
import { bufferClicEnPixeles } from '@/lib/geo/clickBuffer'
import PopupCapaContenido, { type ResultadoCapaClick } from './PopupCapaContenido'
import type { CapaGeoserver, PresentacionGeovisor, FichaPunto } from '@/types'

interface CapaActiva {
  capa: CapaGeoserver
  tema: string
}

interface EstadoPopup {
  latlng: L.LatLng
  resultados: ResultadoCapaClick[] | null
  cargando: boolean
}

const COLOR_RESPALDO = '#1B4332'

export default function ConsultaCapaClick({ slug, capasActivas, colorPorTema, presentacion, onVerFicha }: {
  slug: string
  capasActivas: CapaActiva[]
  colorPorTema: Record<string, string>
  presentacion: PresentacionGeovisor
  onVerFicha: (ficha: FichaPunto) => void
}) {
  const [estado, setEstado] = useState<EstadoPopup | null>(null)
  const dibujandoRef = useRef(false)
  // Cada clic lleva un número; una respuesta que llega tarde no pisa la del clic más reciente.
  const consultaRef = useRef(0)

  useMapEvents({
    click: (e) => {
      // Los clics que añaden vértices al medir o dibujar no son consultas de punto.
      if (capasActivas.length === 0 || dibujandoRef.current) return
      const geometria = bufferClicEnPixeles(e.target, e.latlng)
      const consulta = ++consultaRef.current
      setEstado({ latlng: e.latlng, resultados: null, cargando: true })

      Promise.all(capasActivas.map(async ({ capa, tema }) => {
        const color = colorPorTema[tema] ?? COLOR_RESPALDO
        try {
          const data = await api.get(`/geovisores/${slug}/capas/${encodeURIComponent(capa.id)}/consulta`, {
            params: { geometria: JSON.stringify(geometria) },
          }) as GeoJSON.FeatureCollection
          return { capa, color, features: data.features ?? [] }
        } catch {
          return { capa, color, features: [], error: 'No se pudo consultar esta capa' }
        }
      })).then((resultados) => {
        if (consulta !== consultaRef.current) return
        setEstado((prev) => (prev ? { ...prev, resultados, cargando: false } : prev))
      })
    },
    'draw:drawstart': () => {
      dibujandoRef.current = true
      consultaRef.current++
      setEstado(null)
    },
    // El clic que cierra el dibujo se despacha después de este evento: se libera en el turno siguiente.
    'draw:drawstop': () => { setTimeout(() => { dibujandoRef.current = false }, 0) },
  } as L.LeafletEventHandlerFnMap)

  if (!estado) return null

  return (
    <Popup
      position={estado.latlng}
      eventHandlers={{ remove: () => { consultaRef.current++; setEstado(null) } }}
      maxWidth={280}
      minWidth={220}
      className="geovisor-popup-capa"
    >
      <PopupCapaContenido resultados={estado.resultados} cargando={estado.cargando} presentacion={presentacion} onVerFicha={onVerFicha} />
    </Popup>
  )
}
