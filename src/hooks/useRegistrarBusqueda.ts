import { useEffect, useRef } from 'react'
import { registrarEvento } from '@/lib/analyticsEventos'

export const RETRASO_BUSQUEDA_MS = 1_200
const LONGITUD_MIN_BUSQUEDA = 3
const LONGITUD_MAX_BUSQUEDA = 80

/**
 * Registra en la analítica anónima lo que la gente busca (y no encuentra) en la búsqueda global.
 * Espera a que deje de escribir, ignora términos muy cortos o que parecen un correo y no repite
 * el mismo término mientras la paleta siga abierta.
 */
export function useRegistrarBusqueda(consulta: string, resultados: number, activo: boolean): void {
  const ultimoRegistrado = useRef<string | null>(null)

  useEffect(() => {
    if (!activo) {
      ultimoRegistrado.current = null
      return
    }
    const termino = consulta.trim().toLowerCase().slice(0, LONGITUD_MAX_BUSQUEDA)
    if (termino.length < LONGITUD_MIN_BUSQUEDA || termino.includes('@')) return

    const espera = setTimeout(() => {
      const recurso = resultados === 0 ? `${termino} (sin resultados)` : termino
      if (ultimoRegistrado.current === recurso) return
      ultimoRegistrado.current = recurso
      registrarEvento('buscar', recurso)
    }, RETRASO_BUSQUEDA_MS)
    return () => clearTimeout(espera)
  }, [consulta, resultados, activo])
}
