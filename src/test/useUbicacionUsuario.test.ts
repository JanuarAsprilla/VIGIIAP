import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useUbicacionUsuario } from '@/hooks/useUbicacionUsuario'

type Ok = (p: GeolocationPosition) => void
type Mal = (e: GeolocationPositionError) => void
let ok: Ok, mal: Mal
const watchPosition = vi.fn((a: Ok, b: Mal) => { ok = a; mal = b; return 7 })
const clearWatch = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(navigator, 'geolocation', { value: { watchPosition, clearWatch }, configurable: true })
})
afterEach(() => { Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true }) })

describe('useUbicacionUsuario', () => {
  it('no pide la ubicación al montarse', () => {
    renderHook(() => useUbicacionUsuario())
    expect(watchPosition).not.toHaveBeenCalled()
  })

  it('al iniciar pasa por buscando y queda activa con posición y precisión', () => {
    const { result } = renderHook(() => useUbicacionUsuario())
    act(() => result.current.iniciar())
    expect(result.current.estado.fase).toBe('buscando')
    act(() => ok({ coords: { latitude: 5.69, longitude: -76.65, accuracy: 25 } } as GeolocationPosition))
    expect(result.current.estado).toEqual({ fase: 'activa', posicion: [5.69, -76.65], precisionM: 25 })
  })

  it('un permiso denegado se reporta y libera el seguimiento', () => {
    const { result } = renderHook(() => useUbicacionUsuario())
    act(() => result.current.iniciar())
    act(() => mal({ code: 1 } as GeolocationPositionError))
    expect(result.current.estado).toEqual({ fase: 'error', motivo: 'denegado' })
    expect(clearWatch).toHaveBeenCalledWith(7)
  })

  it('detener libera el GPS y vuelve a reposo', () => {
    const { result } = renderHook(() => useUbicacionUsuario())
    act(() => result.current.iniciar())
    act(() => result.current.detener())
    expect(clearWatch).toHaveBeenCalledWith(7)
    expect(result.current.estado.fase).toBe('reposo')
  })

  it('sin soporte del navegador lo dice', () => {
    Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true })
    const { result } = renderHook(() => useUbicacionUsuario())
    act(() => result.current.iniciar())
    expect(result.current.estado).toEqual({ fase: 'error', motivo: 'sin-soporte' })
  })
})
