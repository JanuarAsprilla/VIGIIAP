// VIGIIAP — Tiempo activo en cada página (anónimo, igual que el resto de la analítica).
//
// Cuenta solo el tiempo en que la pestaña está visible y hubo alguna interacción (puntero, teclado,
// scroll o toque) en el último minuto: así quien deja un geovisor abierto y se va no infla las cifras.
// Aislado de React para poder probarlo con un reloj falso.

export const INTERVALO_MEDICION_MS = 5_000
export const INACTIVIDAD_MAX_MS = 60_000
/** Tope por envío: un tramo más largo suele ser una pestaña olvidada, no uso real. */
export const PERMANENCIA_MAX_SEG = 1_800

export interface MedicionPermanencia {
  ruta: string
  sessionId: string
  segundos: number
}

interface OpcionesMedidor {
  enviar: (medicion: MedicionPermanencia) => void
  ahora?: () => number
  visible?: () => boolean
}

interface PaginaActual {
  ruta: string
  sessionId: string
  acumuladoMs: number
}

export function crearMedidorPermanencia({
  enviar,
  ahora = Date.now,
  visible = () => document.visibilityState === 'visible',
}: OpcionesMedidor) {
  let pagina: PaginaActual | null = null
  let ultimaInteraccion = ahora()
  let ultimoTick = ahora()

  function vaciar(): void {
    if (!pagina) return
    const segundos = Math.min(Math.floor(pagina.acumuladoMs / 1000), PERMANENCIA_MAX_SEG)
    pagina = { ...pagina, acumuladoMs: 0 }
    if (segundos >= 1) enviar({ ruta: pagina.ruta, sessionId: pagina.sessionId, segundos })
  }

  return {
    /** Empieza a medir una página nueva; el tiempo de la anterior se envía con su propia ruta y sesión. */
    iniciar(ruta: string, sessionId: string): void {
      vaciar()
      const instante = ahora()
      pagina = { ruta, sessionId, acumuladoMs: 0 }
      ultimaInteraccion = instante
      ultimoTick = instante
    },
    interaccion(): void {
      ultimaInteraccion = ahora()
    },
    tick(): void {
      const instante = ahora()
      // Un hueco muy largo entre mediciones (equipo dormido, pestaña congelada) no es tiempo de uso.
      const transcurrido = Math.min(instante - ultimoTick, 2 * INTERVALO_MEDICION_MS)
      ultimoTick = instante
      if (!pagina || !visible() || instante - ultimaInteraccion > INACTIVIDAD_MAX_MS) return
      pagina = { ...pagina, acumuladoMs: Math.min(pagina.acumuladoMs + transcurrido, PERMANENCIA_MAX_SEG * 1000) }
    },
    vaciar,
    /** Envía lo pendiente y deja de medir (p. ej. al entrar al panel de administración, que no se mide). */
    detener(): void {
      vaciar()
      pagina = null
    },
  }
}
