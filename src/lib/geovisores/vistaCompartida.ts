export interface VistaCompartida {
  centro: [number, number] | null
  zoom: number | null
  capas: string[]
  basemap: string | null
}

const num = (v: string | undefined): number | null => {
  if (v === undefined || v.trim() === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Lee la vista guardada en la URL; todo valor ausente o fuera de rango se ignora. */
export function leerVista(params: URLSearchParams): VistaCompartida {
  const [lat, lng] = (params.get('ll') ?? '').split(',').map(num)
  const centroValido = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  const z = num(params.get('z') ?? undefined)
  return {
    centro: centroValido ? [lat, lng] : null,
    zoom: z != null && z >= 0 && z <= 22 ? z : null,
    capas: (params.get('c') ?? '').split(',').map((c) => c.trim()).filter(Boolean),
    basemap: params.get('b') || null,
  }
}

/** Escribe la vista sobre los parámetros existentes, sin tocar los que no son suyos. */
export function escribirVista(base: URLSearchParams, vista: { centro: [number, number]; zoom: number; capas: string[]; basemap: string | null }): URLSearchParams {
  const next = new URLSearchParams(base)
  next.set('ll', `${vista.centro[0].toFixed(5)},${vista.centro[1].toFixed(5)}`)
  next.set('z', String(Math.round(vista.zoom * 10) / 10))
  if (vista.capas.length > 0) next.set('c', vista.capas.join(','))
  else next.delete('c')
  if (vista.basemap) next.set('b', vista.basemap)
  else next.delete('b')
  return next
}
