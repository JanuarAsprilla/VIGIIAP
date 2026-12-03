import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { Clock } from 'lucide-react'
import { fadeUpSm } from '@/lib/animations'
import EstadoCarga from '@/components/admin/actividad/EstadoCarga'
import { useActividadHoraria, type RangoFechas } from '@/hooks/useAnalitica'
import { DIA_SEMANA_CORTO, DIA_SEMANA_LARGO, ORDEN_DIAS_SEMANA } from '@/lib/analiticaFormato'

const HORAS = Array.from({ length: 24 }, (_, hora) => hora)
const PICOS_A_MOSTRAR = 3
const OPACIDAD_MINIMA = 14
const hora2 = (hora: number) => String(hora).padStart(2, '0')
const momento = (dia: number, hora: number) => `${DIA_SEMANA_LARGO[dia]} ${hora2(hora)}:00`

/** Cuándo usa la gente la plataforma: vistas por día de la semana y hora (hora de Colombia). */
export default function MapaCalorHorario({ rango }: { rango: RangoFechas }) {
  const { data, isLoading, isError } = useActividadHoraria(rango)

  const { vistasPorCelda, picos, maximo } = useMemo(() => {
    const celdas = data?.celdas ?? []
    const porCelda = new Map(celdas.map((c) => [`${c.dia}-${c.hora}`, c.vistas]))
    const ordenadas = [...celdas].sort((a, b) => b.vistas - a.vistas)
    return {
      vistasPorCelda: porCelda,
      picos: ordenadas.slice(0, PICOS_A_MOSTRAR),
      maximo: ordenadas[0]?.vistas ?? 0,
    }
  }, [data])

  const vacio = !isLoading && !isError && maximo === 0
  const resumen = picos.map((p) => `${momento(p.dia, p.hora)} (${p.vistas})`).join(', ')

  return (
    <motion.div {...fadeUpSm(0.14)} className="bg-[var(--card-bg)] border border-border/70 rounded-xl p-5">
      <h3 className="section-title mb-1 flex items-center gap-2">
        <Clock className="w-4 h-4 text-primary-700" aria-hidden="true" /> ¿Cuándo nos usan?
      </h3>
      <p className="text-xs text-text-muted mb-4">Páginas vistas por día de la semana y hora (hora de Colombia).</p>

      <EstadoCarga isLoading={isLoading} isError={isError} vacio={vacio} />

      {!isLoading && !isError && maximo > 0 && (
        <>
          <p className="text-sm text-text mb-4">
            <span className="font-semibold">Mayor actividad:</span> {resumen}
          </p>

          <div className="overflow-x-auto pb-1">
            <div
              role="img"
              aria-label={`Mapa de calor de vistas por día y hora. Mayor actividad: ${resumen}`}
              className="min-w-[36rem] grid gap-[3px]"
              style={{ gridTemplateColumns: '2.25rem repeat(24, minmax(0, 1fr))' }}
            >
              <span aria-hidden="true" />
              {HORAS.map((hora) => (
                <span key={hora} aria-hidden="true" className="text-[0.6rem] text-text-muted text-center tabular-nums">
                  {hora % 3 === 0 ? hora2(hora) : ''}
                </span>
              ))}

              {ORDEN_DIAS_SEMANA.map((dia) => (
                <div key={dia} className="contents">
                  <span aria-hidden="true" className="text-[0.65rem] font-semibold text-text-muted self-center">{DIA_SEMANA_CORTO[dia]}</span>
                  {HORAS.map((hora) => {
                    const vistas = vistasPorCelda.get(`${dia}-${hora}`) ?? 0
                    const intensidad = vistas > 0 ? Math.round(OPACIDAD_MINIMA + (100 - OPACIDAD_MINIMA) * Math.sqrt(vistas / maximo)) : 0
                    return (
                      <span
                        key={hora}
                        data-testid="celda-horaria"
                        title={vistas > 0 ? `${momento(dia, hora)} · ${vistas} vistas` : `${momento(dia, hora)} · sin vistas`}
                        className="h-5 rounded-[3px] bg-bg-alt"
                        style={vistas > 0 ? { background: `color-mix(in oklab, var(--color-primary-700) ${intensidad}%, transparent)` } : undefined}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 mt-3 text-[0.65rem] text-text-muted" aria-hidden="true">
            <span>Menos</span>
            {[OPACIDAD_MINIMA, 40, 65, 100].map((nivel) => (
              <span
                key={nivel}
                className="w-4 h-3 rounded-[3px]"
                style={{ background: `color-mix(in oklab, var(--color-primary-700) ${nivel}%, transparent)` }}
              />
            ))}
            <span>Más</span>
          </div>
        </>
      )}
    </motion.div>
  )
}
