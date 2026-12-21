import type { CapaGeoserver } from '@/types'

const ESCALA = /^\d+[km]$/i

/** Nombre técnico de GeoServer en texto legible: sin espacio de trabajo ni escala, con palabras separadas. */
function legibilizar(nombre: string): string {
  const base = nombre.includes(':') ? nombre.slice(nombre.indexOf(':') + 1) : nombre
  const palabras = base
    .replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, '$1 $2')
    .split(/[\s_-]+/)
    .filter((p) => p && !ESCALA.test(p))
  if (palabras.length === 0) return nombre
  const texto = palabras.join(' ')
  return /^[a-záéíóúñ]/.test(texto) ? texto[0].toUpperCase() + texto.slice(1) : texto
}

export function nombreCapa(capa: Pick<CapaGeoserver, 'nombre' | 'titulo'>): string {
  return capa.titulo?.trim() || legibilizar(capa.nombre)
}

/** Ayuda al pasar el cursor: título y resumen, solo si GeoServer los trae. */
export function ayudaCapa(capa: Pick<CapaGeoserver, 'nombre' | 'titulo' | 'resumen'>): string | undefined {
  const resumen = capa.resumen?.trim()
  return resumen ? `${nombreCapa(capa)}: ${resumen}` : undefined
}
