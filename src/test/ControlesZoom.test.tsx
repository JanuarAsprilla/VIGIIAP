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
}
let alTerminarZoom: (() => void) | null = null

vi.mock('react-leaflet', () => ({
  useMap: () => mapa,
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
