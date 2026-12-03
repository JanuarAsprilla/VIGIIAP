import { motion } from 'framer-motion'
import { Timer } from 'lucide-react'
import { fadeUpSm } from '@/lib/animations'
import EstadoCarga from '@/components/admin/actividad/EstadoCarga'
import { usePermanencia, type RangoFechas } from '@/hooks/useAnalitica'
import { formatoDuracion } from '@/lib/analiticaFormato'

function Cifra({ etiqueta, valor, ayuda }: { etiqueta: string; valor: string; ayuda: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted">{etiqueta}</dt>
      <dd className="text-2xl font-bold text-text mt-1 tabular-nums">{valor}</dd>
      <p className="text-[0.7rem] text-text-muted mt-0.5">{ayuda}</p>
    </div>
  )
}

const textoVisitantes = (n: number) => (n === 1 ? '1 visitante' : `${n} visitantes`)

/** Cuánto tiempo se queda la gente de verdad: tiempo activo por visita y por página, incluso en una sola página. */
export default function PermanenciaUso({ rango }: { rango: RangoFechas }) {
  const { data, isLoading, isError } = usePermanencia(rango)
  const paginas = data?.paginas ?? []
  const sesiones = data?.sesiones
  const listo = !isLoading && !isError
  const sinMediciones = listo && (sesiones?.conMedicion ?? 0) === 0
  const maximo = Math.max(...paginas.map((p) => p.totalSeg), 1)

  return (
    <motion.div {...fadeUpSm(0.13)} className="bg-[var(--card-bg)] border border-border/70 rounded-xl p-5">
      <h3 className="section-title mb-1 flex items-center gap-2">
        <Timer className="w-4 h-4 text-primary-700" aria-hidden="true" /> Tiempo de uso
      </h3>
      <p className="text-xs text-text-muted mb-4">
        Tiempo activo real: cuenta solo con la pestaña visible y alguna interacción en el último minuto. A diferencia de la
        duración de arriba (entre la primera y la última página vista), también mide a quien se queda en una sola página, como un geovisor.
      </p>

      <EstadoCarga isLoading={isLoading} isError={isError} vacio={false} />

      {sinMediciones && (
        <p className="py-6 text-center text-xs text-text-muted">
          Todavía no hay mediciones de tiempo en este período: se empiezan a registrar desde la última actualización de la plataforma.
        </p>
      )}

      {listo && sesiones && !sinMediciones && (
        <>
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-5 pb-5 mb-5 border-b border-border/60">
            <Cifra etiqueta="Tiempo activo por visita" valor={formatoDuracion(sesiones.tiempoActivoPromSeg)} ayuda="Promedio entre las visitas medidas" />
            <Cifra etiqueta="Visitas con interacción" valor={`${sesiones.tasaInteraccionPct} %`} ayuda="Estuvieron 10 s o más, o vieron 2 páginas o más" />
            <Cifra etiqueta="Visitas medidas" valor={`${sesiones.conMedicion} de ${sesiones.total}`} ayuda="Las demás son anteriores a la medición" />
          </dl>

          <p className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-2">Dónde pasan más tiempo</p>
          <ul className="space-y-2.5">
            {paginas.map((p, i) => (
              <li key={p.ruta} className="flex items-center gap-3">
                <span className="text-xs font-mono text-text truncate flex-1" title={p.ruta}>{p.ruta}</span>
                <div className="w-28 h-2 bg-bg-alt rounded-full overflow-hidden shrink-0" aria-hidden="true">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: p.totalSeg / maximo }}
                    transition={{ duration: 0.6, delay: 0.1 + i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: 'left' }}
                    className="h-full bg-primary-700 rounded-full"
                  />
                </div>
                <span className="w-24 text-right shrink-0">
                  <span className="block text-xs font-semibold text-text tabular-nums">{formatoDuracion(p.promedioSeg)}</span>
                  <span className="block text-[0.65rem] text-text-muted">{textoVisitantes(p.sesiones)}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-[0.65rem] text-text-faint mt-3">Tiempo medio por visitante en cada página; la barra muestra el tiempo total acumulado.</p>
        </>
      )}
    </motion.div>
  )
}
