import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom'
import AnalyticsTracker from '@/components/AnalyticsTracker'

vi.mock('@/lib/analyticsBeacon', () => ({ enviarPageviewBeacon: vi.fn(), enviarEventoBeacon: vi.fn() }))
import { enviarPageviewBeacon, enviarEventoBeacon } from '@/lib/analyticsBeacon'

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
})

function renderEn(ruta: string) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <AnalyticsTracker />
      <Routes>
        <Route path="*" element={<div>página</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('AnalyticsTracker', () => {
  test('envía un pageview al montar', () => {
    renderEn('/mapas')
    expect(enviarPageviewBeacon).toHaveBeenCalledTimes(1)
    expect(enviarPageviewBeacon).toHaveBeenCalledWith(expect.objectContaining({ ruta: '/mapas' }))
  })

  test('nunca envía el token de una ruta de enlace único', () => {
    const token = 'ab12'.repeat(16)
    renderEn(`/reset-password/${token}?token=zzz`)
    const payload = vi.mocked(enviarPageviewBeacon).mock.calls[0][0]
    expect(payload.ruta).toBe('/reset-password/:token')
    expect(JSON.stringify(payload)).not.toContain(token)
    expect(JSON.stringify(payload)).not.toContain('zzz')
  })

  test('marca esAreaAdmin=true para rutas bajo /admin', () => {
    renderEn('/admin/actividad')
    expect(enviarPageviewBeacon).toHaveBeenCalledWith(expect.objectContaining({ esAreaAdmin: true }))
  })

  test('esAreaAdmin=false para rutas públicas', () => {
    renderEn('/mapas')
    expect(enviarPageviewBeacon).toHaveBeenCalledWith(expect.objectContaining({ esAreaAdmin: false }))
  })

  test('en la primera vista de la sesión, incluye referrerInicial', () => {
    renderEn('/')
    const payload = vi.mocked(enviarPageviewBeacon).mock.calls[0][0]
    expect(payload).toHaveProperty('referrerInicial')
  })

  test('nunca incluye datos de identidad del usuario (sessionId es el único identificador)', () => {
    renderEn('/mapas')
    const payload = vi.mocked(enviarPageviewBeacon).mock.calls[0][0]
    expect(payload).not.toHaveProperty('userId')
    expect(payload).not.toHaveProperty('email')
    expect(payload).not.toHaveProperty('ip')
    expect(typeof payload.sessionId).toBe('string')
  })

  test('navegar a una ruta distinta dispara un segundo pageview con la nueva ruta', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/mapas']}>
        <AnalyticsTracker />
        <Routes>
          <Route path="/mapas" element={<Link to="/documentos">ir</Link>} />
          <Route path="/documentos" element={<div>documentos</div>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(enviarPageviewBeacon).toHaveBeenCalledTimes(1)

    await user.click(screen.getByText('ir'))

    expect(enviarPageviewBeacon).toHaveBeenCalledTimes(2)
    expect(enviarPageviewBeacon).toHaveBeenLastCalledWith(expect.objectContaining({ ruta: '/documentos' }))
  })

  describe('tiempo activo (permanencia)', () => {
    function navegable(inicial: string) {
      return render(
        <MemoryRouter initialEntries={[inicial]}>
          <AnalyticsTracker />
          <Routes>
            <Route path="/mapas" element={<Link to="/documentos">ir</Link>} />
            <Route path="/documentos" element={<Link to="/admin/actividad">admin</Link>} />
            <Route path="/admin/actividad" element={<div>panel</div>} />
          </Routes>
        </MemoryRouter>,
      )
    }

    beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] }))
    afterEach(() => vi.useRealTimers())

    test('al cambiar de página envía el tiempo activo de la anterior', () => {
      navegable('/mapas')
      act(() => { vi.advanceTimersByTime(15_000) })

      fireEvent.click(screen.getByText('ir'))

      expect(enviarEventoBeacon).toHaveBeenCalledTimes(1)
      expect(enviarEventoBeacon).toHaveBeenCalledWith(expect.objectContaining({
        nombre: 'permanencia', ruta: '/mapas', recurso: null, valor: 15,
      }))
    })

    test('no mide ni envía nada del panel de administración', () => {
      navegable('/documentos')
      act(() => { vi.advanceTimersByTime(10_000) })
      fireEvent.click(screen.getByText('admin'))
      expect(enviarEventoBeacon).toHaveBeenCalledTimes(1)
      expect(enviarEventoBeacon).toHaveBeenCalledWith(expect.objectContaining({ ruta: '/documentos', valor: 10 }))

      vi.mocked(enviarEventoBeacon).mockClear()
      act(() => { vi.advanceTimersByTime(30_000) })
      expect(enviarEventoBeacon).not.toHaveBeenCalled()
    })

    test('al ocultar la pestaña envía lo acumulado', () => {
      navegable('/mapas')
      act(() => { vi.advanceTimersByTime(10_000) })

      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      act(() => { document.dispatchEvent(new Event('visibilitychange')) })
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })

      expect(enviarEventoBeacon).toHaveBeenCalledWith(expect.objectContaining({ nombre: 'permanencia', ruta: '/mapas', valor: 10 }))
    })
  })
})
