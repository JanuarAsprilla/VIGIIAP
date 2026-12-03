import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import {
  obtenerSessionId, esNuevaSesion, detectarDispositivo, parsearNavegador, extraerUtm,
} from '@/lib/analyticsSession'
import { enviarPageviewBeacon, enviarEventoBeacon } from '@/lib/analyticsBeacon'
import { crearMedidorPermanencia, INTERVALO_MEDICION_MS, type MedicionPermanencia } from '@/lib/analyticsPermanencia'
import { rutaParaAnalitica, referrerParaAnalitica } from '@/lib/analyticsRuta'

/**
 * Registra una vista de página anónima en cada navegación (incluida la
 * primera carga). No lee AuthContext a propósito: la analítica es anónima
 * incluso para usuarios con sesión iniciada, así que nunca debe depender de
 * quién está autenticado. Montado una sola vez en App.tsx, fuera del
 * ErrorBoundary con key={location.key} para no perder el estado de sesión en
 * cada navegación.
 */
const EVENTOS_INTERACCION = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'] as const

function enviarPermanencia({ ruta, sessionId, segundos }: MedicionPermanencia): void {
  enviarEventoBeacon({ sessionId, nombre: 'permanencia', recurso: null, ruta, valor: segundos })
}

export default function AnalyticsTracker() {
  const location = useLocation()
  const ultimaRutaEnviada = useRef<string | null>(null)
  const medidor = useRef<ReturnType<typeof crearMedidorPermanencia> | null>(null)

  // Mide el tiempo activo de la página actual y lo envía al cambiar de página o al ocultar/cerrar la pestaña.
  useEffect(() => {
    const m = crearMedidorPermanencia({ enviar: enviarPermanencia })
    medidor.current = m
    const interaccion = () => m.interaccion()
    const alOcultar = () => { m.tick(); m.vaciar() }
    const alCambiarVisibilidad = () => { if (document.visibilityState === 'hidden') alOcultar() }
    const intervalo = setInterval(() => m.tick(), INTERVALO_MEDICION_MS)

    EVENTOS_INTERACCION.forEach((e) => window.addEventListener(e, interaccion, { passive: true, capture: true }))
    document.addEventListener('visibilitychange', alCambiarVisibilidad)
    window.addEventListener('pagehide', alOcultar)
    return () => {
      clearInterval(intervalo)
      EVENTOS_INTERACCION.forEach((e) => window.removeEventListener(e, interaccion, { capture: true }))
      document.removeEventListener('visibilitychange', alCambiarVisibilidad)
      window.removeEventListener('pagehide', alOcultar)
      m.detener()
      medidor.current = null
    }
  }, [])

  useEffect(() => {
    const rutaActual = location.pathname + location.search
    if (ultimaRutaEnviada.current === rutaActual) return
    ultimaRutaEnviada.current = rutaActual

    const nueva = esNuevaSesion()
    const sessionId = obtenerSessionId()
    const { navegador, sistemaOperativo } = parsearNavegador(navigator.userAgent)

    const payload = {
      sessionId,
      ruta: rutaParaAnalitica(location.pathname),
      titulo: document.title || null,
      dispositivo: detectarDispositivo(window.innerWidth),
      navegador,
      sistemaOperativo,
      esAreaAdmin: location.pathname.startsWith('/admin'),
      // referrer_inicial/UTM solo tienen sentido al crear la sesión -- el
      // backend los ignora si la sesión ya existía, pero evitamos incluso
      // calcularlos de más en navegaciones intermedias.
      ...(nueva
        ? { referrerInicial: referrerParaAnalitica(document.referrer), ...extraerUtm(location.search) }
        : {}),
    }

    enviarPageviewBeacon(payload)
    if (payload.esAreaAdmin) medidor.current?.detener()
    else medidor.current?.iniciar(payload.ruta, sessionId)
  }, [location.pathname, location.search])

  return null
}
