import type { CapaGeoserver, TemaCapas } from '@/types'
import { nombreCapa } from './capas'

export interface CapaEncontrada { capa: CapaGeoserver; temaId: string; temaNombre: string; nombre: string }

const MAX_RESULTADOS = 8

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Capas del catálogo cuyo nombre legible, nombre técnico o tema contienen todas las palabras escritas. */
export function buscarCapas(temas: TemaCapas[], texto: string): CapaEncontrada[] {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean)
  if (normalizar(texto).trim().length < 2) return []
  const resultados: CapaEncontrada[] = []
  for (const tema of temas) {
    for (const capa of tema.capas) {
      const nombre = nombreCapa(capa)
      const pajar = normalizar(`${nombre} ${capa.nombre} ${tema.nombre}`)
      if (palabras.every((p) => pajar.includes(p))) resultados.push({ capa, temaId: tema.id, temaNombre: tema.nombre, nombre })
      if (resultados.length === MAX_RESULTADOS) return resultados
    }
  }
  return resultados
}
