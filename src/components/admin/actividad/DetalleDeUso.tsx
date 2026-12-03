import { motion } from 'framer-motion'
import {
  ListChecks, Layers, Search, Map as MapaIcono, Wrench, FileText, Crosshair, Globe2,
  type LucideIcon,
} from 'lucide-react'
import { fadeUpSm } from '@/lib/animations'
import EstadoCarga from '@/components/admin/actividad/EstadoCarga'
import { useRecursosPorEvento, type RangoFechas, type RecursoDeEvento } from '@/hooks/useAnalitica'

interface Seccion {
  nombre: string
  titulo: string
  icono: LucideIcon
}

const SECCIONES: Seccion[] = [
  { nombre: 'activar_capa', titulo: 'Capas más activadas', icono: Layers },
  { nombre: 'abrir_geovisor', titulo: 'Geovisores abiertos', icono: Globe2 },
  { nombre: 'buscar', titulo: 'Búsquedas', icono: Search },
  { nombre: 'usar_herramienta', titulo: 'Herramientas usadas', icono: Wrench },
  { nombre: 'descarga_mapa', titulo: 'Mapas descargados', icono: MapaIcono },
  { nombre: 'descarga_documento', titulo: 'Documentos descargados', icono: FileText },
  { nombre: 'consultar_punto', titulo: 'Puntos consultados', icono: Crosshair },
  { nombre: 'cambiar_mapa_base', titulo: 'Mapas base elegidos', icono: Layers },
]

const MAX_POR_SECCION = 6
const SUFIJO_SIN_RESULTADOS = ' (sin resultados)'

const sinResultados = (r: RecursoDeEvento) => r.recurso.endsWith(SUFIJO_SIN_RESULTADOS)
const textoVisitantes = (n: number) => (n === 1 ? '1 visitante' : `${n} visitantes`)

function ListaRecursos({ seccion, recursos }: { seccion: Seccion; recursos: RecursoDeEvento[] }) {
  const Icono = seccion.icono
  const esBusqueda = seccion.nombre === 'buscar'
  const vacias = esBusqueda ? recursos.filter(sinResultados).reduce((suma, r) => suma + r.total, 0) : 0

  return (
    <section aria-labelledby={`uso-${seccion.nombre}`}>
      <h4 id={`uso-${seccion.nombre}`} className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-2 flex items-center gap-1.5">
        <Icono className="w-3.5 h-3.5" aria-hidden="true" /> {seccion.titulo}
      </h4>
      {vacias > 0 && (
        <p className="text-xs text-amber-700 dark:text-amber-400 mb-2">
          {vacias === 1 ? '1 búsqueda sin resultados' : `${vacias} búsquedas sin resultados`} entre las más frecuentes: contenido que la gente espera encontrar.
        </p>
      )}
      <ul>
        {recursos.slice(0, MAX_POR_SECCION).map((r) => {
          const vacia = esBusqueda && sinResultados(r)
          const nombre = vacia ? r.recurso.slice(0, -SUFIJO_SIN_RESULTADOS.length) : r.recurso
          return (
            <li key={r.recurso} className="flex items-center justify-between gap-3 text-xs py-1.5 border-b border-border/40 last:border-0">
              <span className="flex items-center gap-2 min-w-0">
                <span className="text-text truncate" title={nombre}>{nombre}</span>
                {vacia && (
                  <span className="shrink-0 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 px-1.5 py-px text-[0.6rem] font-semibold">
                    sin resultados
                  </span>
                )}
              </span>
              <span className="shrink-0 text-right">
                <span className="font-semibold text-text tabular-nums">{r.total}</span>
                <span className="ml-2 text-[0.65rem] text-text-muted">{textoVisitantes(r.sesiones)}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Qué hace la gente dentro de la plataforma: capas, búsquedas, herramientas, descargas y consultas más frecuentes. */
export default function DetalleDeUso({ rango }: { rango: RangoFechas }) {
  const { data, isLoading, isError } = useRecursosPorEvento(rango)
  const eventos = data?.eventos ?? {}
  const conDatos = SECCIONES.filter((s) => (eventos[s.nombre]?.length ?? 0) > 0)
  const vacio = !isLoading && !isError && conDatos.length === 0

  return (
    <motion.div {...fadeUpSm(0.15)} className="bg-[var(--card-bg)] border border-border/70 rounded-xl p-5">
      <h3 className="section-title mb-1 flex items-center gap-2">
        <ListChecks className="w-4 h-4 text-primary-700" aria-hidden="true" /> Qué hace la gente
      </h3>
      <p className="text-xs text-text-muted mb-4">Lo más frecuente en cada tipo de acción, sin identificar a nadie.</p>

      <EstadoCarga isLoading={isLoading} isError={isError} vacio={vacio} />

      {!isLoading && !isError && conDatos.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
          {conDatos.map((s) => <ListaRecursos key={s.nombre} seccion={s} recursos={eventos[s.nombre]} />)}
        </div>
      )}
    </motion.div>
  )
}
