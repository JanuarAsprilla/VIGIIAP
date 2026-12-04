import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Line } from 'react-chartjs-2'
import { History } from 'lucide-react'
import { fadeUpSm } from '@/lib/animations'
import BarraCategoria from '@/components/admin/actividad/BarraCategoria'
import EstadoCarga from '@/components/admin/actividad/EstadoCarga'
import { LINE_CHART_OPTIONS } from '@/lib/reportesChartConfig'
import { useHistorial, type AgrupacionHistorial, type Historial } from '@/hooks/useAnalitica'
import {
  CLASE_TONO_VARIACION, etiquetaPeriodo, formatoDuracion, formatoVariacion, tonoVariacion, variacionPct,
  type TonoVariacion,
} from '@/lib/analiticaFormato'

type IdPeriodo = '3m' | '12m' | 'todo'

const PERIODOS: { id: IdPeriodo; etiqueta: string; meses: number | null; agrupar: AgrupacionHistorial }[] = [
  { id: '3m', etiqueta: '3 meses', meses: 3, agrupar: 'semana' },
  { id: '12m', etiqueta: '12 meses', meses: 12, agrupar: 'mes' },
  { id: 'todo', etiqueta: 'Todo', meses: null, agrupar: 'mes' },
]

const AGRUPACIONES: { id: AgrupacionHistorial; etiqueta: string }[] = [
  { id: 'dia', etiqueta: 'Día' },
  { id: 'semana', etiqueta: 'Semana' },
  { id: 'mes', etiqueta: 'Mes' },
  { id: 'anio', etiqueta: 'Año' },
]

const INICIO_DEL_HISTORIAL = '2020-01-01'
const TOP_LISTAS = 6

const FORMATO_FECHA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' })

function rangoDelPeriodo(id: IdPeriodo, hoy: Date) {
  const { meses } = PERIODOS.find((p) => p.id === id)!
  const desde = meses === null ? INICIO_DEL_HISTORIAL : FORMATO_FECHA.format(new Date(hoy.getFullYear(), hoy.getMonth() - meses, hoy.getDate()))
  return { desde, hasta: FORMATO_FECHA.format(hoy) }
}

function fechaLarga(dia: string): string {
  const [anio, mes, diaMes] = dia.split('-').map(Number)
  return new Date(anio, mes - 1, diaMes).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}

function Selector<T extends string>({ etiqueta, opciones, valor, onChange }: {
  etiqueta: string
  opciones: { id: T; etiqueta: string }[]
  valor: T
  onChange: (id: T) => void
}) {
  return (
    <div role="group" aria-label={etiqueta} className="inline-flex rounded-lg border border-border/70 p-0.5 bg-bg-alt">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === valor}
          onClick={() => onChange(o.id)}
          className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors duration-150 ${
            o.id === valor ? 'bg-[var(--card-bg)] text-text shadow-sm' : 'text-text-muted hover:text-text'
          }`}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  )
}

interface VariacionVisible {
  texto: string
  tono: TonoVariacion
}

function Cifra({ etiqueta, valor, variacion }: { etiqueta: string; valor: string; variacion: VariacionVisible | null }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted">{etiqueta}</dt>
      <dd className="text-2xl font-bold text-text mt-1 tabular-nums">{valor}</dd>
      {variacion ? (
        <span className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-xs font-semibold ${CLASE_TONO_VARIACION[variacion.tono]}`}>
          {variacion.texto} <span className="font-normal">vs. período anterior</span>
        </span>
      ) : (
        <span className="inline-block mt-1.5 text-xs text-text-muted">Sin período anterior con qué comparar</span>
      )}
    </div>
  )
}

function enPorcentaje(actual: number, anterior: number): VariacionVisible | null {
  const delta = variacionPct(actual, anterior)
  return delta === null ? null : { texto: formatoVariacion(delta, '%'), tono: tonoVariacion(delta, true) }
}

function Indicadores({ historial }: { historial: Historial }) {
  const { totales: t, anterior: a } = historial
  const puntosRebote = t.rebotePct - a.rebotePct
  return (
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
      <Cifra etiqueta="Visitas" valor={String(t.sesiones)} variacion={enPorcentaje(t.sesiones, a.sesiones)} />
      <Cifra etiqueta="Páginas vistas" valor={String(t.paginasVistas)} variacion={enPorcentaje(t.paginasVistas, a.paginasVistas)} />
      <Cifra
        etiqueta="Tasa de rebote"
        valor={`${t.rebotePct} %`}
        variacion={a.sesiones > 0 ? { texto: formatoVariacion(puntosRebote, 'pts'), tono: tonoVariacion(puntosRebote, false) } : null}
      />
      <Cifra etiqueta="Tiempo activo por visita" valor={formatoDuracion(t.tiempoActivoPromSeg)} variacion={enPorcentaje(t.tiempoActivoPromSeg, a.tiempoActivoPromSeg)} />
    </dl>
  )
}

function Grafica({ historial }: { historial: Historial }) {
  return (
    <div style={{ height: 260 }} className="mb-6">
      <Line
        data={{
          labels: historial.serie.map((s) => etiquetaPeriodo(s.periodo, historial.agrupar)),
          datasets: [
            { label: 'Páginas vistas', data: historial.serie.map((s) => s.paginasVistas), borderColor: '#009846', backgroundColor: '#00984622', pointRadius: 3, pointHoverRadius: 5, borderWidth: 2, tension: 0.3, fill: true },
            { label: 'Visitas', data: historial.serie.map((s) => s.sesiones), borderColor: '#F7AC42', backgroundColor: '#F7AC4222', pointRadius: 3, pointHoverRadius: 5, borderWidth: 2, tension: 0.3, fill: true },
          ],
        }}
        options={LINE_CHART_OPTIONS}
      />
    </div>
  )
}

function Listas({ historial }: { historial: Historial }) {
  const paginas = historial.tops.paginas.slice(0, TOP_LISTAS)
  const totalVistas = paginas.reduce((suma, p) => suma + p.vistas, 0)
  const sinResultados = historial.tops.busquedasSinResultados.slice(0, TOP_LISTAS)
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
      <section aria-labelledby="historial-paginas">
        <h4 id="historial-paginas" className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-2">Páginas más vistas</h4>
        {paginas.length === 0 ? <p className="text-xs text-text-muted">Sin datos.</p> : (
          <div className="space-y-2.5">
            {paginas.map((p, i) => <BarraCategoria key={p.ruta} label={p.ruta} valor={p.vistas} total={totalVistas} delay={0.1 + i * 0.04} />)}
          </div>
        )}
      </section>
      <section aria-labelledby="historial-busquedas">
        <h4 id="historial-busquedas" className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-2">Lo que buscan y no encuentran</h4>
        {sinResultados.length === 0 ? <p className="text-xs text-text-muted">Sin búsquedas sin resultados en este período.</p> : (
          <ul>
            {sinResultados.map((b) => (
              <li key={b.recurso} className="flex items-center justify-between gap-3 text-xs py-1.5 border-b border-border/40 last:border-0">
                <span className="text-text truncate" title={b.recurso}>{b.recurso}</span>
                <span className="font-semibold text-text tabular-nums shrink-0">{b.total}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** Evolución de largo plazo del uso de la plataforma: sobrevive a la purga de datos crudos. */
export default function HistorialUso() {
  const [periodo, setPeriodo] = useState<IdPeriodo>('12m')
  const [agrupacion, setAgrupacion] = useState<AgrupacionHistorial>('mes')
  const rango = useMemo(() => rangoDelPeriodo(periodo, new Date()), [periodo])
  const { data, isLoading, isError } = useHistorial(rango, agrupacion)

  const cambiarPeriodo = (id: IdPeriodo) => {
    setPeriodo(id)
    setAgrupacion(PERIODOS.find((p) => p.id === id)!.agrupar)
  }

  const hayHistorial = Boolean(data?.serie?.length && data.totales && data.anterior && data.tops)
  const sinHistorial = !isLoading && !isError && !hayHistorial

  return (
    <motion.div {...fadeUpSm(0.12)} className="bg-[var(--card-bg)] border border-border/70 rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-1">
        <h3 className="section-title flex items-center gap-2">
          <History className="w-4 h-4 text-primary-700" aria-hidden="true" /> Historial de uso
        </h3>
        <div className="flex flex-wrap gap-2">
          <Selector etiqueta="Período" opciones={PERIODOS} valor={periodo} onChange={cambiarPeriodo} />
          <Selector etiqueta="Agrupar por" opciones={AGRUPACIONES} valor={agrupacion} onChange={setAgrupacion} />
        </div>
      </div>
      <p className="text-xs text-text-muted mb-5">
        Cada día queda resumido de forma permanente, sin datos personales, para ver cómo evoluciona el uso a lo largo del tiempo.
        {data?.primerDia && ` Historial disponible desde el ${fechaLarga(data.primerDia)}.`}
      </p>

      <EstadoCarga isLoading={isLoading} isError={isError} vacio={false} />

      {sinHistorial && (
        <p className="py-6 text-center text-xs text-text-muted">
          Todavía no hay historial en este período: el resumen se genera cada noche con el día anterior.
        </p>
      )}

      {data && !isLoading && !isError && hayHistorial && (
        <>
          <Indicadores historial={data} />
          <Grafica historial={data} />
          <Listas historial={data} />
        </>
      )}
    </motion.div>
  )
}
