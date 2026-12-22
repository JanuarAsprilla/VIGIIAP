import { useEffect, useRef, useState } from 'react'
import { Circle, CircleMarker, useMap, useMapEvents } from 'react-leaflet'
import { Plus, Minus, Home, LocateFixed, Loader2, Link2, Check } from 'lucide-react'
import { useAislarEventosDelMapa } from '@/hooks/useAislarEventosDelMapa'
import { useUbicacionUsuario, MENSAJE_UBICACION } from '@/hooks/useUbicacionUsuario'

const BOTON_ICONO = 'grid place-items-center w-11 h-11 md:w-9 md:h-9 text-text transition-colors hover:bg-bg-alt hover:text-primary-700 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700'
const BOTON_ROTULADO = 'flex items-center gap-2 min-h-11 md:min-h-9 px-3 text-xs font-semibold text-text whitespace-nowrap transition-colors hover:bg-bg-alt hover:text-primary-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700'
const TARJETA = 'overflow-hidden rounded-xl border border-border bg-[var(--card-bg)]/95 shadow-md backdrop-blur-sm'
const AZUL_UBICACION = '#2563EB'
const AVISO_COPIADO_MS = 2000

/**
 * Controles del mapa, todos con nombre visible: acercar y alejar, mi ubicación, vista inicial y copiar enlace.
 * El control de zoom de Leaflet está oculto en toda la plataforma (index.css).
 */
export default function ControlesZoom({ centro, zoomInicial }: { centro: [number, number]; zoomInicial: number }) {
  const map = useMap()
  const ref = useRef<HTMLDivElement>(null)
  useAislarEventosDelMapa(ref)

  const [limites, setLimites] = useState(() => ({ enMinimo: map.getZoom() <= map.getMinZoom(), enMaximo: map.getZoom() >= map.getMaxZoom() }))
  useMapEvents({
    zoomend: () => setLimites({ enMinimo: map.getZoom() <= map.getMinZoom(), enMaximo: map.getZoom() >= map.getMaxZoom() }),
  })

  const { estado, iniciar, detener } = useUbicacionUsuario()
  const [copia, setCopia] = useState<'ninguna' | 'hecha' | 'fallida'>('ninguna')
  const centrada = useRef(false)

  const posicion = estado.fase === 'activa' ? estado.posicion : null
  useEffect(() => {
    if (estado.fase !== 'activa') { centrada.current = false; return }
    if (!centrada.current) {
      centrada.current = true
      map.flyTo(estado.posicion, Math.max(map.getZoom(), 15), { duration: 0.8 })
    }
  }, [estado, map])

  useEffect(() => {
    if (copia === 'ninguna') return
    const id = window.setTimeout(() => setCopia('ninguna'), AVISO_COPIADO_MS)
    return () => window.clearTimeout(id)
  }, [copia])

  const copiarEnlace = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopia('hecha')
    } catch {
      setCopia('fallida')
    }
  }

  const buscando = estado.fase === 'buscando'
  const ubicacionActiva = estado.fase === 'activa'

  return (
    <>
      {posicion && estado.fase === 'activa' && (
        <>
          <Circle center={posicion} radius={estado.precisionM} interactive={false}
            pathOptions={{ color: AZUL_UBICACION, weight: 1, fillColor: AZUL_UBICACION, fillOpacity: 0.12 }} />
          <CircleMarker center={posicion} radius={8} interactive={false}
            pathOptions={{ color: '#ffffff', weight: 3, fillColor: AZUL_UBICACION, fillOpacity: 1 }} />
        </>
      )}

      <div ref={ref} className="absolute top-[7.5rem] md:top-[4.5rem] right-3 z-[1000] flex flex-col items-end gap-2">
        <div role="group" aria-label="Controles de zoom" className={`${TARJETA} flex flex-col divide-y divide-border`}>
          <button type="button" onClick={() => map.zoomIn()} disabled={limites.enMaximo} aria-label="Acercar" title="Acercar" className={BOTON_ICONO}>
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => map.zoomOut()} disabled={limites.enMinimo} aria-label="Alejar" title="Alejar" className={BOTON_ICONO}>
            <Minus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div role="group" aria-label="Navegación del mapa" className={`${TARJETA} flex flex-col divide-y divide-border`}>
          <button type="button" onClick={ubicacionActiva || buscando ? detener : iniciar} aria-pressed={ubicacionActiva}
            title={ubicacionActiva ? 'Dejar de seguir mi ubicación' : undefined} className={`${BOTON_ROTULADO} ${ubicacionActiva ? 'text-(--hero-eyebrow-text) bg-(--hero-eyebrow-text)/12' : ''}`}>
            {buscando
              ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              : <LocateFixed className="w-4 h-4" aria-hidden="true" />}
            {buscando ? 'Buscando…' : ubicacionActiva ? 'Siguiendo' : 'Mi ubicación'}
          </button>
          <button type="button" onClick={() => map.setView(centro, zoomInicial)} aria-label="Volver a la vista inicial" className={BOTON_ROTULADO}>
            <Home className="w-4 h-4" aria-hidden="true" />
            Vista inicial
          </button>
          <button type="button" onClick={() => { void copiarEnlace() }} title="Copiar enlace de esta vista" className={BOTON_ROTULADO}>
            {copia === 'hecha' ? <Check className="w-4 h-4 text-(--hero-eyebrow-text)" aria-hidden="true" /> : <Link2 className="w-4 h-4" aria-hidden="true" />}
            {copia === 'hecha' ? 'Enlace copiado' : copia === 'fallida' ? 'Copia la dirección' : 'Compartir vista'}
          </button>
        </div>

        {estado.fase === 'error' && (
          <p role="alert" className="max-w-[14rem] rounded-xl border border-red/30 bg-[var(--card-bg)]/95 px-3 py-2 text-xs text-red-dark shadow-md backdrop-blur-sm">
            {MENSAJE_UBICACION[estado.motivo]}
          </p>
        )}
        <span role="status" className="sr-only">{copia === 'hecha' ? 'Enlace copiado al portapapeles' : copia === 'fallida' ? 'No se pudo copiar el enlace: cópialo de la barra de direcciones' : ''}</span>
      </div>
    </>
  )
}
