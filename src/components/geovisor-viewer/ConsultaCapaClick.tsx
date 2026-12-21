import { useRef, useState } from 'react'
import { CircleMarker, Popup, useMap, useMapEvents } from 'react-leaflet'
import type * as L from 'leaflet'
import './popup-tema.css'
import api from '@/lib/api'
import { bufferClicEnPixeles } from '@/lib/geo/clickBuffer'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import TarjetaPuntoMovil from './TarjetaPuntoMovil'
import PopupCapaContenido, { type ResultadoCapaClick } from './PopupCapaContenido'
import type { PuntoDetalle } from '@/lib/geovisores/puntoDetalle'
import type { CapaGeoserver, PresentacionGeovisor } from '@/types'

interface CapaActiva {
  capa: CapaGeoserver
  tema: string
}

interface EstadoPopup {
  latlng: L.LatLng
  resultados: ResultadoCapaClick[] | null
  cargando: boolean
  /** La espera ya es lo bastante larga como para mostrar «Consultando…»; los clics rápidos no parpadean. */
  tardando: boolean
}

const MOVIL = '(max-width: 47.9375rem)'
const COLOR_RESPALDO = '#1B4332'
const RETRASO_AVISO_CARGA_MS = 300
const RADIO_CLIC_MOUSE_PX = 8
const RADIO_CLIC_TACTIL_PX = 16

function radioDeClic(): number {
  const tactil = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
  return tactil ? RADIO_CLIC_TACTIL_PX : RADIO_CLIC_MOUSE_PX
}

/** Un clic que no toca ningún elemento de las capas no merece respuesta: solo los errores la merecen. */
function sinNadaQueMostrar(resultados: ResultadoCapaClick[]): boolean {
  return resultados.every((r) => r.features.length === 0 && !r.error)
}

function puntosSeleccionados(resultados: ResultadoCapaClick[] | null) {
  return (resultados ?? []).flatMap((r) =>
    r.features.flatMap((f, i) => (f.geometry?.type === 'Point'
      ? [{ clave: `${r.capa.id}-${f.id ?? i}`, color: r.color, posicion: [f.geometry.coordinates[1], f.geometry.coordinates[0]] as [number, number] }]
      : [])),
  )
}

export default function ConsultaCapaClick({ slug, capasActivas, colorPorTema, presentacion, onVerDetalle }: {
  slug: string
  capasActivas: CapaActiva[]
  colorPorTema: Record<string, string>
  presentacion: PresentacionGeovisor
  onVerDetalle: (detalle: PuntoDetalle) => void
}) {
  const map = useMap()
  const esMovil = useMediaQuery(MOVIL)
  const [estado, setEstado] = useState<EstadoPopup | null>(null)
  const dibujandoRef = useRef(false)
  // Cada clic lleva un número; una respuesta que llega tarde no pisa la del clic más reciente.
  const consultaRef = useRef(0)

  useMapEvents({
    click: (e) => {
      // Los clics que añaden vértices al medir o dibujar no son consultas de punto.
      if (capasActivas.length === 0 || dibujandoRef.current) return
      const geometria = bufferClicEnPixeles(e.target, e.latlng, radioDeClic())
      const consulta = ++consultaRef.current
      setEstado({ latlng: e.latlng, resultados: null, cargando: true, tardando: false })
      window.setTimeout(() => {
        if (consulta === consultaRef.current) setEstado((prev) => (prev ? { ...prev, tardando: true } : prev))
      }, RETRASO_AVISO_CARGA_MS)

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
        setEstado(sinNadaQueMostrar(resultados) ? null : (prev) => (prev ? { ...prev, resultados, cargando: false } : prev))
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

  if (!estado || (estado.cargando && !estado.tardando)) return null

  return (
    <>
      {puntosSeleccionados(estado.resultados).map(({ clave, color, posicion }) => (
        <CircleMarker key={clave} center={posicion} radius={11} interactive={false}
          pathOptions={{ color, weight: 3, fillColor: color, fillOpacity: 0.15 }} />
      ))}
      {esMovil ? (
        <TarjetaPuntoMovil contenedor={map.getContainer()} onCerrar={() => { consultaRef.current++; setEstado(null) }}>
          <PopupCapaContenido resultados={estado.resultados} cargando={estado.cargando} presentacion={presentacion} onVerDetalle={onVerDetalle} />
        </TarjetaPuntoMovil>
      ) : (
        <Popup
          position={estado.latlng}
          eventHandlers={{ remove: () => { consultaRef.current++; setEstado(null) } }}
          maxWidth={280}
          minWidth={220}
          className="geovisor-popup-capa"
        >
          <PopupCapaContenido resultados={estado.resultados} cargando={estado.cargando} presentacion={presentacion} onVerDetalle={onVerDetalle} />
        </Popup>
      )}
    </>
  )
}
