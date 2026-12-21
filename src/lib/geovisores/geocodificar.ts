export interface LugarEncontrado {
  id: string
  nombre: string
  centro: [number, number]
  /** [sur, oeste, norte, este] cuando el lugar tiene extensión (municipio, río, parque). */
  extension: [number, number, number, number] | null
}

const ENDPOINT = 'https://nominatim.openstreetmap.org/search'
const MAX_RESULTADOS = 5

interface RespuestaNominatim {
  place_id: number
  display_name: string
  lat: string
  lon: string
  boundingbox?: [string, string, string, string]
}

/** Busca un lugar en Colombia. Solo se llama al enviar la búsqueda: el servicio público no admite autocompletado. */
export async function buscarLugar(texto: string, senal?: AbortSignal): Promise<LugarEncontrado[]> {
  const consulta = texto.trim()
  if (consulta.length < 3) return []
  const url = `${ENDPOINT}?${new URLSearchParams({
    q: consulta, format: 'jsonv2', countrycodes: 'co', limit: String(MAX_RESULTADOS), 'accept-language': 'es',
  })}`
  const respuesta = await fetch(url, { signal: senal, headers: { Accept: 'application/json' } })
  if (!respuesta.ok) throw new Error(`Geocodificación ${respuesta.status}`)
  const datos = (await respuesta.json()) as RespuestaNominatim[]
  return datos.flatMap((d) => {
    const lat = Number(d.lat)
    const lng = Number(d.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return []
    const [s, n, o, e] = (d.boundingbox ?? []).map(Number)
    const conExtension = [s, n, o, e].every(Number.isFinite)
    return [{
      id: String(d.place_id),
      nombre: d.display_name,
      centro: [lat, lng] as [number, number],
      extension: conExtension ? ([s, o, n, e] as [number, number, number, number]) : null,
    }]
  })
}
