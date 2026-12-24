import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import ControlesZoom from '@/components/geovisor-viewer/ControlesZoom'

const mapa = {
  zoom: 8,
  getZoom: vi.fn(() => mapa.zoom),
  getMinZoom: vi.fn(() => 2),
  getMaxZoom: vi.fn(() => 12),
  zoomIn: vi.fn(),
  zoomOut: vi.fn(),
  setView: vi.fn(),
  flyTo: vi.fn(),
}
let alTerminarZoom: (() => void) | null = null

vi.mock('react-leaflet', () => ({
  useMap: () => mapa,
  Circle: () => <div data-testid="precision" />,
  CircleMarker: () => <div data-testid="punto-azul" />,
  useMapEvents: (h: { zoomend: () => void }) => { alTerminarZoom = h.zoomend; return mapa },
}))

beforeEach(() => {
  mapa.zoom = 8
  vi.clearAllMocks()
})

describe('ControlesZoom', () => {
  test('acerca, aleja y vuelve a la vista inicial del geovisor', () => {
    render(<ControlesZoom centro={[5.7, -76.6]} zoomInicial={7} />)
    fireEvent.click(screen.getByRole('button', { name: 'Acercar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Alejar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Volver a la vista inicial' }))
    expect(mapa.zoomIn).toHaveBeenCalledTimes(1)
    expect(mapa.zoomOut).toHaveBeenCalledTimes(1)
    expect(mapa.setView).toHaveBeenCalledWith([5.7, -76.6], 7)
  })

  test('deshabilita "Acercar" al llegar al zoom máximo', () => {
    render(<ControlesZoom centro={[0, 0]} zoomInicial={5} />)
    expect(screen.getByRole('button', { name: 'Acercar' })).toBeEnabled()
    mapa.zoom = 12
    act(() => alTerminarZoom?.())
    expect(screen.getByRole('button', { name: 'Acercar' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Alejar' })).toBeEnabled()
  })

  test('deshabilita "Alejar" al llegar al zoom mínimo', () => {
    render(<ControlesZoom centro={[0, 0]} zoomInicial={5} />)
    mapa.zoom = 2
    act(() => alTerminarZoom?.())
    expect(screen.getByRole('button', { name: 'Alejar' })).toBeDisabled()
  })
})

describe('ControlesZoom — ubicación y compartir', () => {
  const geo = { watchPosition: vi.fn(), clearWatch: vi.fn() }
  beforeEach(() => { Object.defineProperty(navigator, 'geolocation', { value: geo, configurable: true }) })

  test('los botones tienen nombre visible, sin depender de adivinar íconos', () => {
    render(<ControlesZoom centro={[0, 0]} zoomInicial={5} />)
    expect(screen.getByText('Mi ubicación')).toBeVisible()
    expect(screen.getByText('Vista inicial')).toBeVisible()
    expect(screen.getByText('Compartir vista')).toBeVisible()
  })

  test('no pide la ubicación hasta que el usuario toca el botón', () => {
    render(<ControlesZoom centro={[0, 0]} zoomInicial={5} />)
    expect(geo.watchPosition).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Mi ubicación' }))
    expect(geo.watchPosition).toHaveBeenCalledTimes(1)
  })

  test('con la ubicación activa dibuja el punto y centra el mapa', () => {
    geo.watchPosition.mockImplementation((ok: (p: unknown) => void) => { ok({ coords: { latitude: 5.69, longitude: -76.65, accuracy: 30 } }); return 1 })
    render(<ControlesZoom centro={[0, 0]} zoomInicial={5} />)
    fireEvent.click(screen.getByRole('button', { name: 'Mi ubicación' }))
    expect(screen.getByTestId('punto-azul')).toBeInTheDocument()
    expect(screen.getByTestId('precision')).toBeInTheDocument()
    expect(mapa.flyTo).toHaveBeenCalledWith([5.69, -76.65], 15, expect.anything())
    expect(screen.getByRole('button', { name: 'Siguiendo' })).toBeInTheDocument()
  })

  test('si se niega el permiso explica qué hacer', () => {
    geo.watchPosition.mockImplementation((_ok: unknown, mal: (e: { code: number }) => void) => { mal({ code: 1 }); return 1 })
    render(<ControlesZoom centro={[0, 0]} zoomInicial={5} />)
    fireEvent.click(screen.getByRole('button', { name: 'Mi ubicación' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Permiso de ubicación denegado/)
  })

  test('copiar enlace escribe la URL actual y lo confirma', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<ControlesZoom centro={[0, 0]} zoomInicial={5} />)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Compartir vista' })) })
    expect(writeText).toHaveBeenCalledWith(window.location.href)
    expect(screen.getByText('Enlace copiado')).toBeInTheDocument()
  })

  test('si el navegador niega el portapapeles, lo dice en vez de no hacer nada', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denegado')) }, configurable: true })
    render(<ControlesZoom centro={[0, 0]} zoomInicial={5} />)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Compartir vista' })) })
    expect(screen.getByText('Copia la dirección')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/barra de direcciones/)
  })
})
