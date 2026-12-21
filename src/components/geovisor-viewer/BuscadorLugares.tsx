import { useRef, useState, type FormEvent } from 'react'
import { CircleMarker, useMap } from 'react-leaflet'
import { Search, X, Loader2, MapPin, Layers } from 'lucide-react'
import { useAislarEventosDelMapa } from '@/hooks/useAislarEventosDelMapa'
import { buscarLugar, type LugarEncontrado } from '@/lib/geovisores/geocodificar'
import { buscarCapas, type CapaEncontrada } from '@/lib/geovisores/buscarCapas'
import type { CapaGeoserver, TemaCapas } from '@/types'

type Estado = 'reposo' | 'buscando' | 'error'

interface BuscadorLugaresProps {
  temas?: TemaCapas[]
  idsCapasActivas?: ReadonlySet<string>
  onActivarCapa?: (capa: CapaGeoserver, temaId: string) => void
}

/** Buscador del visor: capas del catálogo mientras se escribe, y lugares de Colombia al enviar (para respetar el servicio gratuito). */
export default function BuscadorLugares({ temas = [], idsCapasActivas, onActivarCapa }: BuscadorLugaresProps) {
  const map = useMap()
  const raiz = useRef<HTMLDivElement>(null)
  useAislarEventosDelMapa(raiz)

  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState<Estado>('reposo')
  const [resultados, setResultados] = useState<LugarEncontrado[] | null>(null)
  const [elegido, setElegido] = useState<[number, number] | null>(null)
  const envio = useRef(0)
  const capasEncontradas = buscarCapas(temas, texto)

  const limpiar = () => { envio.current++; setTexto(''); setResultados(null); setElegido(null); setEstado('reposo') }

  const buscar = async (e: FormEvent) => {
    e.preventDefault()
    if (texto.trim().length < 3) return
    const mio = ++envio.current
    setEstado('buscando')
    try {
      const lugares = await buscarLugar(texto)
      if (mio !== envio.current) return
      setResultados(lugares)
      setEstado('reposo')
    } catch {
      if (mio !== envio.current) return
      setResultados(null)
      setEstado('error')
    }
  }

  const irACapa = (r: CapaEncontrada) => {
    if (!idsCapasActivas?.has(r.capa.id)) onActivarCapa?.(r.capa, r.temaId)
    const b = r.capa.bbox
    if (b) map.flyToBounds([[b.sur, b.oeste], [b.norte, b.este]], { duration: 0.8, maxZoom: 14 })
    limpiar()
  }

  const ir = (lugar: LugarEncontrado) => {
    if (lugar.extension) {
      const [s, o, n, e] = lugar.extension
      map.flyToBounds([[s, o], [n, e]], { duration: 0.8, maxZoom: 14 })
    } else {
      map.flyTo(lugar.centro, 14, { duration: 0.8 })
    }
    setElegido(lugar.centro)
    setResultados(null)
  }

  return (
    <>
      {elegido && (
        <CircleMarker center={elegido} radius={9} interactive={false}
          pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#B91C1C', fillOpacity: 1 }} />
      )}
      <div ref={raiz} className="absolute top-16 inset-x-3 md:top-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[26rem] z-[1000]">
        <form role="search" onSubmit={(e) => { void buscar(e) }}
          className="flex items-center gap-1 rounded-xl border border-border bg-[var(--card-bg)]/95 shadow-md backdrop-blur-sm pl-3 focus-within:border-primary-600">
          <Search className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar capas o lugares: Quibdó, humedales…" aria-label="Buscar capas o lugares"
            className="flex-1 min-w-0 bg-transparent min-h-11 md:min-h-10 text-sm text-text placeholder:text-text-muted focus:outline-none" />
          {(texto || resultados) && (
            <button type="button" onClick={limpiar} aria-label="Borrar búsqueda"
              className="grid place-items-center w-11 h-11 md:w-9 md:h-9 text-text-muted hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700">
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button type="submit" disabled={estado === 'buscando' || texto.trim().length < 3}
            className="min-h-11 md:min-h-10 px-3 rounded-r-xl bg-primary-800 text-white text-xs font-semibold hover:bg-primary-700 disabled:opacity-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700">
            {estado === 'buscando' ? <Loader2 className="w-4 h-4 animate-spin" aria-label="Buscando" /> : 'Buscar'}
          </button>
        </form>

        {capasEncontradas.length > 0 && (
          <ul aria-label="Capas encontradas" className="mt-1.5 overflow-hidden rounded-xl border border-border bg-[var(--card-bg)]/97 shadow-lg divide-y divide-border/60">
            {capasEncontradas.map((r) => (
              <li key={r.capa.id}>
                <button type="button" onClick={() => irACapa(r)}
                  className="w-full flex items-start gap-2 px-3 min-h-11 py-2 text-left text-xs text-text hover:bg-bg-alt focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700">
                  <Layers className="w-4 h-4 mt-0.5 shrink-0 text-(--hero-eyebrow-text)" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block font-semibold line-clamp-2">{r.nombre}</span>
                    <span className="block text-text-muted">Capa · {r.temaNombre}{idsCapasActivas?.has(r.capa.id) ? ' · activa' : ''}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {estado === 'error' && (
          <p role="alert" className="mt-1.5 rounded-xl border border-red/30 bg-[var(--card-bg)]/95 px-3 py-2 text-xs text-red-dark shadow-md">
            No se pudo buscar ahora. Revisa tu conexión e inténtalo de nuevo.
          </p>
        )}
        {resultados && resultados.length === 0 && (
          <p role="status" className="mt-1.5 rounded-xl border border-border bg-[var(--card-bg)]/95 px-3 py-2 text-xs text-text-muted shadow-md">
            No encontramos «{texto.trim()}» en Colombia. Prueba con otro nombre.
          </p>
        )}
        {resultados && resultados.length > 0 && (
          <ul aria-label="Resultados de la búsqueda" className="mt-1.5 overflow-hidden rounded-xl border border-border bg-[var(--card-bg)]/97 shadow-lg divide-y divide-border/60">
            {resultados.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => ir(r)}
                  className="w-full flex items-start gap-2 px-3 min-h-11 py-2 text-left text-xs text-text hover:bg-bg-alt focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700">
                  <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-(--hero-eyebrow-text)" aria-hidden="true" />
                  <span className="line-clamp-2">{r.nombre}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
