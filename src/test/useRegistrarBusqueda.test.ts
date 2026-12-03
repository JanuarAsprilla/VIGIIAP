import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'

const registrarEvento = vi.fn()
vi.mock('@/lib/analyticsEventos', () => ({ registrarEvento: (...args: unknown[]) => registrarEvento(...args) }))

import { useRegistrarBusqueda, RETRASO_BUSQUEDA_MS } from '@/hooks/useRegistrarBusqueda'

beforeEach(() => {
  vi.useFakeTimers()
  registrarEvento.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('useRegistrarBusqueda', () => {
  test('registra el término cuando el usuario deja de escribir', () => {
    renderHook(() => useRegistrarBusqueda('Río Atrato', 4, true))

    vi.advanceTimersByTime(RETRASO_BUSQUEDA_MS - 1)
    expect(registrarEvento).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)

    expect(registrarEvento).toHaveBeenCalledWith('buscar', 'río atrato')
  })

  test('marca las búsquedas que no encontraron nada', () => {
    renderHook(() => useRegistrarBusqueda('oro', 0, true))
    vi.advanceTimersByTime(RETRASO_BUSQUEDA_MS)

    expect(registrarEvento).toHaveBeenCalledWith('buscar', 'oro (sin resultados)')
  })

  test('mientras sigue escribiendo solo cuenta el término final', () => {
    const { rerender } = renderHook(({ q }) => useRegistrarBusqueda(q, 1, true), { initialProps: { q: 'bos' } })
    vi.advanceTimersByTime(RETRASO_BUSQUEDA_MS - 100)
    rerender({ q: 'bosque' })
    vi.advanceTimersByTime(RETRASO_BUSQUEDA_MS)

    expect(registrarEvento).toHaveBeenCalledTimes(1)
    expect(registrarEvento).toHaveBeenCalledWith('buscar', 'bosque')
  })

  test('ignora términos muy cortos, vacíos o que parecen un correo', () => {
    renderHook(() => useRegistrarBusqueda('ab', 3, true))
    renderHook(() => useRegistrarBusqueda('   ', 3, true))
    renderHook(() => useRegistrarBusqueda('alguien@correo.co', 0, true))
    vi.advanceTimersByTime(RETRASO_BUSQUEDA_MS * 2)

    expect(registrarEvento).not.toHaveBeenCalled()
  })

  test('no registra con la paleta cerrada', () => {
    renderHook(() => useRegistrarBusqueda('bosque', 3, false))
    vi.advanceTimersByTime(RETRASO_BUSQUEDA_MS * 2)

    expect(registrarEvento).not.toHaveBeenCalled()
  })

  test('no repite la misma búsqueda si el término no cambia', () => {
    const { rerender } = renderHook(({ n }) => useRegistrarBusqueda('bosque', n, true), { initialProps: { n: 3 } })
    vi.advanceTimersByTime(RETRASO_BUSQUEDA_MS)
    rerender({ n: 3 })
    vi.advanceTimersByTime(RETRASO_BUSQUEDA_MS)

    expect(registrarEvento).toHaveBeenCalledTimes(1)
  })

  test('recorta términos muy largos', () => {
    renderHook(() => useRegistrarBusqueda('x'.repeat(300), 2, true))
    vi.advanceTimersByTime(RETRASO_BUSQUEDA_MS)

    expect(registrarEvento.mock.calls[0][1]).toHaveLength(80)
  })
})
