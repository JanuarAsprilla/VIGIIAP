import { useRef, useState } from 'react'
import { useMap } from 'react-leaflet'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ChevronDown, ChevronUp, ChevronRight, Layers, Crosshair, X, Loader2, RotateCw, ListTree, SlidersHorizontal,
} from 'lucide-react'
import type { TemaCapas, CapaGeoserver, GrupoCapas } from '@/types'
import { prepararGrupos } from '@/lib/geovisores/grupos'
import { nombreCapa } from '@/lib/geovisores/capas'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useAislarEventosDelMapa } from '@/hooks/useAislarEventosDelMapa'
import DetalleCapa from './DetalleCapa'
import LeyendaImagen from './LeyendaImagen'
import FilaCapaCatalogo from './FilaCapaCatalogo'
import GrupoCapasItem from './GrupoCapasItem'

interface CapaActiva {
  capa: CapaGeoserver
  tema: string
}

/** En móvil el panel se pliega y se abre como hoja inferior; ahí los controles deben poder tocarse con el dedo. */
const BOTON_ICONO = 'grid place-items-center w-11 h-11 md:w-7 md:h-7 rounded-lg text-text-muted transition-colors hover:text-primary-700 hover:bg-primary-500/10 disabled:opacity-30 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary-700'
const FOCO_FILA = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700'
const MOVIL = '(max-width: 47.9375rem)'

const PALETA_TEMA = ['#1B4332', '#B08D57', '#C0357C', '#2563EB', '#B45309', '#0F766E', '#7C3AED', '#DC2626']

function colorDeTemaRespaldo(temaId: string) {
  let hash = 0
  for (let i = 0; i < temaId.length; i++) hash = (hash * 31 + temaId.charCodeAt(i)) >>> 0
  return PALETA_TEMA[hash % PALETA_TEMA.length]
}

const OPACIDAD_MINIMA = 0.1

function FilaCapaActiva({ capaActiva, color, temaNombre, opacidad, onCambiarOpacidad, leyendaUrl, expandida, onToggleLeyenda, onUbicar, onQuitar, onMover, esPrimera, esUltima }: {
  capaActiva: CapaActiva
  color: string
  temaNombre: string
  opacidad: number
  onCambiarOpacidad: (valor: number) => void
  leyendaUrl: string
  expandida: boolean
  onToggleLeyenda: () => void
  onUbicar: () => void
  onQuitar: () => void
  onMover: (direccion: 'subir' | 'bajar') => void
  esPrimera: boolean
  esUltima: boolean
}) {
  const nombre = nombreCapa(capaActiva.capa)
  const idLeyenda = `leyenda-${capaActiva.capa.id}`
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      className="border border-border/70 rounded-xl bg-[var(--card-bg)] overflow-hidden"
      style={{ borderLeft: `4px solid ${color}` }}
    >
      <div className="flex items-start gap-2 px-3 pt-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-text leading-snug break-words" title={nombre}>{nombre}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[0.65rem] text-text-muted">
            <ListTree className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{temaNombre}{capaActiva.capa.tipo === 'raster' ? ' · Raster' : ''}</span>
          </p>
        </div>
        <button type="button" onClick={onQuitar} title="Quitar capa" aria-label={`Quitar ${nombre}`} className={`${BOTON_ICONO} -mt-1 -mr-1.5 hover:!text-red-dark hover:!bg-red/10`}>
          <X className="w-4 h-4 md:w-3.5 md:h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center gap-2 px-3 pt-1.5">
        <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-text-muted" aria-hidden="true" />
        <input type="range" min={OPACIDAD_MINIMA} max={1} step={0.05} value={opacidad}
          onChange={(e) => onCambiarOpacidad(Number(e.target.value))}
          aria-label={`Opacidad de ${nombre}`} aria-valuetext={`${Math.round(opacidad * 100)} por ciento`}
          className="flex-1 min-w-0 h-11 md:h-6 accent-[var(--color-primary-700,#1B4332)] cursor-pointer" />
        <span className="w-9 text-right text-[0.65rem] font-semibold tabular-nums text-text-muted" aria-hidden="true">{Math.round(opacidad * 100)}%</span>
      </div>

      <div className="flex items-center gap-1 px-2 py-1.5">
        <button type="button" onClick={onToggleLeyenda} aria-label={`Leyenda de ${nombre}`} aria-expanded={expandida} aria-controls={idLeyenda}
          className={`inline-flex items-center gap-1.5 min-h-11 md:min-h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors ${FOCO_FILA}
            ${expandida ? 'bg-primary-800 text-white dark:bg-primary-300 dark:text-primary-900' : 'bg-primary-800/10 text-primary-800 dark:text-primary-300 dark:bg-primary-300/15 hover:bg-primary-800/15'}`}>
          Leyenda
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expandida ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        <div className="ml-auto flex items-center">
          {capaActiva.capa.bbox && (
            <button type="button" onClick={onUbicar} title="Ubicar capa" aria-label={`Ubicar ${nombre} en el mapa`} className={BOTON_ICONO}>
              <Crosshair className="w-4 h-4 md:w-3.5 md:h-3.5" aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={() => onMover('subir')} disabled={esUltima} title="Subir" aria-label={`Subir ${nombre}`} className={BOTON_ICONO}>
            <ChevronUp className="w-4 h-4 md:w-3.5 md:h-3.5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onMover('bajar')} disabled={esPrimera} title="Bajar" aria-label={`Bajar ${nombre}`} className={BOTON_ICONO}>
            <ChevronDown className="w-4 h-4 md:w-3.5 md:h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {expandida && (
          <motion.div
            id={idLeyenda}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-border/50 bg-bg-alt/40"
          >
            <div className="px-3 py-2.5">
              <DetalleCapa resumen={capaActiva.capa.resumen} palabrasClave={capaActiva.capa.palabrasClave} />
              <LeyendaImagen src={leyendaUrl} nombre={nombre} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default function PanelCapas({ temas, grupos, capasActivas, colorPorTema, apiBase, slug, onToggleCapa, onMoverCapa, opacidades = {}, onCambiarOpacidad, cargandoCatalogo = false, errorCatalogo = false, onReintentar }: {
  temas: TemaCapas[]
  /** Cada capa se sigue pintando por separado; el grupo solo agrupa los controles. */
  grupos?: GrupoCapas[]
  capasActivas: CapaActiva[]
  colorPorTema: Record<string, string>
  apiBase: string
  slug: string
  onToggleCapa: (capa: CapaGeoserver, tema: string) => void
  onMoverCapa: (capaId: string, direccion: 'subir' | 'bajar') => void
  /** Opacidad por capa (0.1 a 1); lo que no aparece se ve opaco. */
  opacidades?: Record<string, number>
  onCambiarOpacidad?: (capaId: string, valor: number) => void
  cargandoCatalogo?: boolean
  /** Falló la carga del catálogo: se dice, en vez de mostrarlo como "sin capas publicadas". */
  errorCatalogo?: boolean
  onReintentar?: () => void
}) {
  const map = useMap()
  const esMovil = useMediaQuery(MOVIL)
  const ref = useRef<HTMLDivElement>(null)
  useAislarEventosDelMapa(ref)
  const [temasExpandidos, setTemasExpandidos] = useState<Set<string>>(new Set())
  const [leyendasExpandidas, setLeyendasExpandidas] = useState<Set<string>>(new Set())
  // En teléfono el panel nace plegado para no tapar el mapa; en escritorio, abierto.
  const [colapsado, setColapsado] = useState(esMovil)
  const hojaInferior = esMovil && !colapsado

  const idsActivos = new Set(capasActivas.map((c) => c.capa.id))
  const gruposPreparados = prepararGrupos(temas, grupos)
  const colorDe = (temaId: string) => colorPorTema[temaId] ?? colorDeTemaRespaldo(temaId)
  const totalNuevas = temas.reduce((n, t) => n + t.capas.filter((c) => c.nueva).length, 0)

  const toggleTema = (temaId: string) => setTemasExpandidos((prev) => {
    const next = new Set(prev)
    if (next.has(temaId)) next.delete(temaId)
    else next.add(temaId)
    return next
  })
  const toggleLeyenda = (capaId: string) => setLeyendasExpandidas((prev) => {
    const next = new Set(prev)
    if (next.has(capaId)) next.delete(capaId)
    else next.add(capaId)
    return next
  })

  const ubicarCapa = (capa: CapaGeoserver) => {
    if (!capa.bbox) return
    map.flyToBounds([[capa.bbox.sur, capa.bbox.oeste], [capa.bbox.norte, capa.bbox.este]], { duration: 0.6 })
  }

  return (
    <div
      ref={ref}
      className={hojaInferior
        ? 'absolute inset-x-0 bottom-0 z-[1001] max-h-[70%] flex flex-col'
        : `absolute top-3 left-3 z-[1000] ${esMovil ? 'w-auto' : 'w-72'} max-h-[calc(100%-1.5rem)] flex flex-col`}
    >
      <div className={`bg-[var(--card-bg)]/95 backdrop-blur-sm border border-border shadow-md flex flex-col min-h-0 overflow-hidden ${hojaInferior ? 'rounded-t-2xl border-b-0' : 'rounded-xl'}`}>
        <button type="button" onClick={() => setColapsado((v) => !v)}
          aria-expanded={!colapsado} aria-controls="panel-capas-contenido"
          className={`flex items-center gap-2 px-3 min-h-11 md:min-h-0 md:py-2.5 text-xs font-bold text-text uppercase tracking-wide shrink-0 ${FOCO_FILA}`}>
          <Layers className="w-4 h-4 text-primary-700" aria-hidden="true" />
          Capas
          {capasActivas.length > 0 && (
            <span className="rounded-full bg-primary-800/10 text-primary-800 dark:bg-primary-300/15 dark:text-primary-300 px-1.5 py-0.5 text-[0.6rem] font-bold normal-case tracking-normal">
              {capasActivas.length === 1 ? '1 activa' : `${capasActivas.length} activas`}
            </span>
          )}
          {totalNuevas > 0 && (
            <span className="rounded-full bg-accent/15 text-primary-800 dark:text-primary-300 px-1.5 py-0.5 text-[0.55rem] font-bold normal-case tracking-normal">
              {totalNuevas === 1 ? '1 nueva' : `${totalNuevas} nuevas`}
            </span>
          )}
          <ChevronDown aria-hidden="true" className={`w-3.5 h-3.5 ml-auto text-text-muted transition-transform ${colapsado ? '-rotate-90' : ''}`} />
        </button>

        {!colapsado && (
          <div id="panel-capas-contenido" className={`overflow-y-auto min-h-0 px-2.5 pb-2.5 space-y-3 ${hojaInferior ? '' : 'max-h-[70vh]'}`}>
            {capasActivas.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[0.6rem] font-bold uppercase tracking-wider text-text-muted px-0.5">
                  Activas ({capasActivas.length})
                </p>
                <AnimatePresence initial={false}>
                  {[...capasActivas].reverse().map((ca, i) => (
                    <FilaCapaActiva
                      key={ca.capa.id}
                      capaActiva={ca}
                      color={colorPorTema[ca.tema] ?? colorDeTemaRespaldo(ca.tema)}
                      temaNombre={temas.find((t) => t.id === ca.tema)?.nombre ?? ca.tema}
                      opacidad={opacidades[ca.capa.id] ?? 1}
                      onCambiarOpacidad={(v) => onCambiarOpacidad?.(ca.capa.id, v)}
                      leyendaUrl={`${apiBase}/geovisores/${slug}/capas/${encodeURIComponent(ca.capa.id)}/leyenda`}
                      expandida={leyendasExpandidas.has(ca.capa.id)}
                      onToggleLeyenda={() => toggleLeyenda(ca.capa.id)}
                      onUbicar={() => ubicarCapa(ca.capa)}
                      onQuitar={() => onToggleCapa(ca.capa, ca.tema)}
                      onMover={(dir) => onMoverCapa(ca.capa.id, dir)}
                      esPrimera={i === capasActivas.length - 1}
                      esUltima={i === 0}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}

            <div className="space-y-1">
              <p className="text-[0.6rem] font-bold uppercase tracking-wider text-text-muted px-0.5">Catálogo</p>
              {cargandoCatalogo && temas.length === 0 && (
                <p role="status" className="flex items-center gap-2 text-xs text-text-muted px-0.5 py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Cargando capas…
                </p>
              )}
              {errorCatalogo && temas.length === 0 && (
                <div role="alert" className="rounded-lg border border-red/30 bg-red/5 px-2.5 py-2 space-y-2">
                  <p className="text-xs text-red-dark">No se pudo cargar el catálogo de capas.</p>
                  {onReintentar && (
                    <button type="button" onClick={onReintentar}
                      className={`inline-flex items-center gap-1.5 min-h-11 md:min-h-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary-800 dark:text-primary-300 border border-border bg-[var(--card-bg)] hover:border-primary-600 transition-colors ${FOCO_FILA}`}>
                      <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                      Reintentar
                    </button>
                  )}
                </div>
              )}
              {!cargandoCatalogo && !errorCatalogo && temas.length === 0 && (
                <p className="text-xs text-text-muted px-0.5 py-2">Este geovisor no tiene capas publicadas todavía.</p>
              )}
              {temas.map((tema) => {
                const abierto = temasExpandidos.has(tema.id)
                const nuevasDelTema = tema.capas.filter((c) => c.nueva).length
                return (
                  <div key={tema.id} className="border border-border/60 rounded-lg overflow-hidden">
                    <button type="button" onClick={() => toggleTema(tema.id)}
                      aria-expanded={abierto} aria-controls={`tema-${tema.id}`}
                      className={`w-full flex items-center gap-2 px-2.5 py-2.5 md:py-2 min-h-11 md:min-h-0 text-xs font-semibold text-text hover:bg-bg-alt transition-colors ${FOCO_FILA}`}>
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: colorPorTema[tema.id] ?? colorDeTemaRespaldo(tema.id) }} aria-hidden="true" />
                      <span className="truncate flex-1 text-left">{tema.nombre}</span>
                      {nuevasDelTema > 0 && (
                        <span className="rounded-full bg-accent/15 text-primary-800 dark:text-primary-300 px-1.5 py-0.5 text-[0.55rem] font-bold">
                          {nuevasDelTema} {nuevasDelTema === 1 ? 'nueva' : 'nuevas'}
                        </span>
                      )}
                      <span className="text-[0.6rem] text-text-muted">{tema.capas.length}</span>
                      <ChevronRight className={`w-3.5 h-3.5 text-text-muted transition-transform ${abierto ? 'rotate-90' : ''}`} />
                    </button>
                    {abierto && (
                      <div id={`tema-${tema.id}`} className="border-t border-border/50 divide-y divide-border/40">
                        {(gruposPreparados.porTema[tema.id] ?? []).map((g) => (
                          <GrupoCapasItem key={g.grupo.id} resuelto={g} idsActivos={idsActivos} color={colorDe(tema.id)}
                            onToggleCapa={(m) => onToggleCapa(m.capa, m.tema)} />
                        ))}
                        {tema.capas.filter((capa) => !gruposPreparados.agrupadasPorTema[tema.id]?.has(capa.id)).map((capa) => (
                          <FilaCapaCatalogo key={capa.id} capa={capa} activa={idsActivos.has(capa.id)} onToggle={() => onToggleCapa(capa, tema.id)} />
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
              {gruposPreparados.sinTema.length > 0 && (
                <div className="space-y-1 pt-1">
                  <p className="text-[0.6rem] font-bold uppercase tracking-wider text-text-muted px-0.5">Grupos de capas</p>
                  <div className="border border-border/60 rounded-lg overflow-hidden divide-y divide-border/40">
                    {gruposPreparados.sinTema.map((g) => (
                      <GrupoCapasItem key={g.grupo.id} resuelto={g} idsActivos={idsActivos} color={colorDe(g.grupo.tema)}
                        onToggleCapa={(m) => onToggleCapa(m.capa, m.tema)} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
