// Etiquetas y formato compartidos por la pestaña Analítica y su exportación a Excel.

export const ETIQUETA_EVENTO: Record<string, string> = {
  descarga_mapa: 'Descargas de mapas',
  descarga_documento: 'Descargas de documentos',
  abrir_geovisor: 'Geovisores abiertos',
  usar_herramienta: 'Herramientas usadas',
  buscar: 'Búsquedas',
  compartir: 'Compartidos',
  activar_capa: 'Capas activadas',
  cambiar_mapa_base: 'Cambios de mapa base',
  consultar_punto: 'Puntos consultados',
}

/** Orden de lectura de la semana (lunes primero); el número es el día de la semana de Postgres (0 = domingo). */
export const ORDEN_DIAS_SEMANA = [1, 2, 3, 4, 5, 6, 0] as const
export const DIA_SEMANA_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
export const DIA_SEMANA_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

/** «45 s», «3 min 20 s», «1 h 05 min». */
export function formatoDuracion(segundos: number): string {
  const total = Math.max(0, Math.round(segundos))
  if (total < 60) return `${total} s`
  const minutos = Math.floor(total / 60)
  if (minutos < 60) {
    const resto = total % 60
    return resto === 0 ? `${minutos} min` : `${minutos} min ${resto} s`
  }
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')} min`
}

export const ETIQUETA_DISPOSITIVO: Record<string, string> = {
  movil: 'Móvil',
  tablet: 'Tablet',
  escritorio: 'Escritorio',
}

/** «+50 %», «−25 %», «0 %»; la tasa de rebote se compara en puntos («+20 pts»). */
export function formatoVariacion(valor: number, unidad: '%' | 'pts'): string {
  if (valor === 0) return unidad === '%' ? '0 %' : '0 pts'
  const signo = valor > 0 ? '+' : '−'
  return `${signo}${Math.abs(valor)} ${unidad}`
}

export type TonoVariacion = 'bueno' | 'malo' | 'neutro'

/** Una subida es buena salvo en métricas como el rebote (`subirEsBueno = false`). */
export function tonoVariacion(valor: number, subirEsBueno: boolean): TonoVariacion {
  if (valor === 0) return 'neutro'
  return (valor > 0) === subirEsBueno ? 'bueno' : 'malo'
}

export const CLASE_TONO_VARIACION: Record<TonoVariacion, string> = {
  bueno: 'bg-primary-700/10 text-primary-700',
  malo: 'bg-red-500/10 text-red-500',
  neutro: 'bg-bg-alt text-text-muted',
}

/** Cambio porcentual entre dos períodos; null si el anterior no tiene datos con los que comparar. */
export function variacionPct(actual: number, anterior: number): number | null {
  return anterior > 0 ? Math.round(((actual - anterior) / anterior) * 100) : null
}

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** Etiqueta legible de un período del historial (`periodo` llega como YYYY-MM-DD, primer día del período). */
export function etiquetaPeriodo(periodo: string, agrupar: 'dia' | 'semana' | 'mes' | 'anio'): string {
  const [anio, mes, dia] = periodo.split('-').map(Number)
  if (agrupar === 'anio') return String(anio)
  if (agrupar === 'mes') return `${MESES_CORTOS[mes - 1]} ${String(anio).slice(2)}`
  const diaMes = `${dia} ${MESES_CORTOS[mes - 1]}`
  return agrupar === 'semana' ? `Sem. ${diaMes}` : diaMes
}
