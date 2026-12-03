import { describe, test, expect, vi } from 'vitest'
import {
  crearMedidorPermanencia, INTERVALO_MEDICION_MS, INACTIVIDAD_MAX_MS, PERMANENCIA_MAX_SEG,
} from '@/lib/analyticsPermanencia'

const SESION = '11111111-1111-4111-8111-111111111111'

function armar(visible = true) {
  const enviar = vi.fn()
  let ahora = 1_000_000
  let esVisible = visible
  const medidor = crearMedidorPermanencia({ enviar, ahora: () => ahora, visible: () => esVisible })
  return {
    medidor, enviar,
    avanzar(ms: number) { ahora += ms },
    ocultar() { esVisible = false },
    mostrar() { esVisible = true },
  }
}

describe('analyticsPermanencia → crearMedidorPermanencia()', () => {
  test('cuenta el tiempo mientras la pestaña está visible y hay actividad', () => {
    const t = armar()
    t.medidor.iniciar('/mapas', SESION)

    for (let i = 0; i < 4; i++) { t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick() }
    t.medidor.vaciar()

    expect(t.enviar).toHaveBeenCalledWith({ ruta: '/mapas', sessionId: SESION, segundos: 20 })
  })

  test('no cuenta el tiempo con la pestaña oculta', () => {
    const t = armar()
    t.medidor.iniciar('/mapas', SESION)
    t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick()
    t.ocultar()
    t.avanzar(INTERVALO_MEDICION_MS * 6); t.medidor.tick()
    t.medidor.vaciar()

    expect(t.enviar).toHaveBeenCalledWith({ ruta: '/mapas', sessionId: SESION, segundos: 5 })
  })

  test('deja de contar tras un minuto sin interacción y retoma al volver a interactuar', () => {
    const t = armar()
    t.medidor.iniciar('/geovisores/poblacion', SESION)
    const pasosPorMinuto = INACTIVIDAD_MAX_MS / INTERVALO_MEDICION_MS
    // Un minuto desde la última interacción todavía cuenta…
    for (let i = 0; i < pasosPorMinuto; i++) { t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick() }
    // …y el siguiente, sin tocar nada, no suma.
    for (let i = 0; i < pasosPorMinuto; i++) { t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick() }
    t.medidor.interaccion()
    t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick()
    t.medidor.vaciar()

    expect(t.enviar).toHaveBeenCalledWith({ ruta: '/geovisores/poblacion', sessionId: SESION, segundos: 65 })
  })

  test('un hueco largo entre mediciones (equipo dormido) no se cuenta entero', () => {
    const t = armar()
    t.medidor.iniciar('/mapas', SESION)
    t.avanzar(60 * 60 * 1000); t.medidor.interaccion(); t.medidor.tick()
    t.medidor.vaciar()

    const maximoPorMedicion = (2 * INTERVALO_MEDICION_MS) / 1000
    expect(t.enviar).toHaveBeenCalledWith({ ruta: '/mapas', sessionId: SESION, segundos: maximoPorMedicion })
  })

  test('al cambiar de página envía el tiempo de la anterior con su propia ruta y sesión', () => {
    const t = armar()
    t.medidor.iniciar('/mapas', SESION)
    t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick()

    t.medidor.iniciar('/documentos', 'otra-sesion')

    expect(t.enviar).toHaveBeenCalledTimes(1)
    expect(t.enviar).toHaveBeenCalledWith({ ruta: '/mapas', sessionId: SESION, segundos: 5 })
  })

  test('no envía nada si no llegó a un segundo, ni dos veces el mismo tiempo', () => {
    const t = armar()
    t.medidor.iniciar('/mapas', SESION)
    t.medidor.vaciar()
    expect(t.enviar).not.toHaveBeenCalled()

    t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick()
    t.medidor.vaciar()
    t.medidor.vaciar()
    expect(t.enviar).toHaveBeenCalledTimes(1)
  })

  test('limita el tiempo de un solo tramo', () => {
    const t = armar()
    t.medidor.iniciar('/mapas', SESION)
    const pasos = (PERMANENCIA_MAX_SEG * 1000) / INTERVALO_MEDICION_MS + 50
    for (let i = 0; i < pasos; i++) { t.medidor.interaccion(); t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick() }
    t.medidor.vaciar()

    expect(t.enviar).toHaveBeenCalledWith(expect.objectContaining({ segundos: PERMANENCIA_MAX_SEG }))
  })

  test('detener envía lo pendiente y no sigue contando', () => {
    const t = armar()
    t.medidor.iniciar('/mapas', SESION)
    t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick()

    t.medidor.detener()
    t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick()
    t.medidor.vaciar()

    expect(t.enviar).toHaveBeenCalledTimes(1)
    expect(t.enviar).toHaveBeenCalledWith({ ruta: '/mapas', sessionId: SESION, segundos: 5 })
  })

  test('sin una página iniciada no hace nada', () => {
    const t = armar()
    t.avanzar(INTERVALO_MEDICION_MS); t.medidor.tick()
    t.medidor.vaciar()
    expect(t.enviar).not.toHaveBeenCalled()
  })
})
