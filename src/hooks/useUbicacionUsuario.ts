import { useCallback, useEffect, useRef, useState } from 'react'

export type EstadoUbicacion =
  | { fase: 'reposo' }
  | { fase: 'buscando' }
  | { fase: 'activa'; posicion: [number, number]; precisionM: number }
  | { fase: 'error'; motivo: 'denegado' | 'no-disponible' | 'sin-soporte' | 'tiempo' }

const OPCIONES: PositionOptions = { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }

const MOTIVO: Record<number, 'denegado' | 'no-disponible' | 'tiempo'> = { 1: 'denegado', 2: 'no-disponible', 3: 'tiempo' }

export const MENSAJE_UBICACION: Record<Extract<EstadoUbicacion, { fase: 'error' }>['motivo'], string> = {
  denegado: 'Permiso de ubicación denegado. Actívalo en la configuración del navegador para este sitio.',
  'no-disponible': 'No se pudo determinar tu ubicación. Revisa el GPS o la conexión.',
  'sin-soporte': 'Este navegador no permite obtener la ubicación.',
  tiempo: 'La ubicación tardó demasiado. Inténtalo de nuevo al aire libre.',
}

/**
 * Ubicación del usuario. Solo se pide al activarla (nunca al cargar la página) y se sigue mientras
 * esté activa; `detener` libera el GPS.
 */
export function useUbicacionUsuario() {
  const [estado, setEstado] = useState<EstadoUbicacion>({ fase: 'reposo' })
  const idRef = useRef<number | null>(null)

  const detener = useCallback(() => {
    if (idRef.current !== null) navigator.geolocation?.clearWatch(idRef.current)
    idRef.current = null
    setEstado({ fase: 'reposo' })
  }, [])

  const iniciar = useCallback(() => {
    if (!navigator.geolocation) { setEstado({ fase: 'error', motivo: 'sin-soporte' }); return }
    if (idRef.current !== null) navigator.geolocation.clearWatch(idRef.current)
    setEstado({ fase: 'buscando' })
    idRef.current = navigator.geolocation.watchPosition(
      (p) => setEstado({ fase: 'activa', posicion: [p.coords.latitude, p.coords.longitude], precisionM: p.coords.accuracy }),
      (e) => {
        if (idRef.current !== null) navigator.geolocation.clearWatch(idRef.current)
        idRef.current = null
        setEstado({ fase: 'error', motivo: MOTIVO[e.code] ?? 'no-disponible' })
      },
      OPCIONES,
    )
  }, [])

  useEffect(() => () => { if (idRef.current !== null) navigator.geolocation?.clearWatch(idRef.current) }, [])

  return { estado, iniciar, detener }
}
