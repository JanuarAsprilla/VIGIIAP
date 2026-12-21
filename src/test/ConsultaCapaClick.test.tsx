import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { act } from 'react'
import ConsultaCapaClick from '@/components/geovisor-viewer/ConsultaCapaClick'
import type { CapaGeoserver, PresentacionGeovisor } from '@/types'

type ManejadoresClick = { click: (e: { latlng: { lat: number; lng: number }; target: unknown }) => void }
let manejadores: ManejadoresClick | null = null

vi.mock('react-leaflet', () => ({
  useMapEvents: (handlers: ManejadoresClick) => { manejadores = handlers; return {} },
  useMap: () => ({ getContainer: () => document.body }),
  CircleMarker: ({ center }: { center: [number, number] }) => <div data-testid="anillo" data-centro={center.join(',')} />,
  Popup: ({ children, eventHandlers }: { children: React.ReactNode; eventHandlers?: { remove?: () => void } }) => (
    <div data-testid="popup">
      <button onClick={() => eventHandlers?.remove?.()}>Cerrar</button>
      {children}
    </div>
  ),
}))

let movil = false
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => movil }))

vi.mock('@/lib/geo/clickBuffer', () => ({
  bufferClicEnPixeles: vi.fn(() => ({ type: 'Polygon', coordinates: [[[0, 0]]] })),
}))

vi.mock('@/lib/api', () => ({ default: { get: vi.fn() } }))
import api from '@/lib/api'

vi.mock('@/components/geovisor-viewer/PopupCapaContenido', () => ({
  default: ({ resultados, cargando, onVerDetalle }: { resultados: unknown[] | null; cargando: boolean; onVerDetalle: (f: unknown) => void }) => (
    <div data-testid="contenido">
      {cargando ? 'cargando' : JSON.stringify(resultados)}
      <button onClick={() => onVerDetalle({ id: 'f1' })}>ver-detalle-test</button>
    </div>
  ),
}))

const capaUnidades: CapaGeoserver = { id: 't_15_geologia:unidades', nombre: 'Unidades geológicas', tipo: 'vectorial', tema: 'geologia' }
const capaFallas: CapaGeoserver = { id: 't_15_geologia:fallas', nombre: 'Fallas geológicas', tipo: 'vectorial', tema: 'geologia' }

function presentacion(): PresentacionGeovisor {
  return { mostrarMetricas: false, mostrarImagenes: false, camposPopup: [] }
}

const clickFalso = { latlng: { lat: 5.55, lng: -76.6 }, target: { latLngToContainerPoint: vi.fn(), containerPointToLatLng: vi.fn() } }

beforeEach(() => {
  vi.clearAllMocks()
  manejadores = null
  movil = false
})

describe('ConsultaCapaClick — sin capas activas', () => {
  test('un clic sin capas activas no abre el popup ni llama a la API', async () => {
    render(<ConsultaCapaClick slug="geologia-choco" capasActivas={[]} colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />)

    await act(async () => { manejadores!.click(clickFalso) })

    expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalled()
  })
})

describe('ConsultaCapaClick — onVerDetalle', () => {
  test('pasa onVerDetalle a PopupCapaContenido, sin envolverlo', async () => {
    vi.mocked(api.get).mockResolvedValue({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [-76.6, 5.55] } }] })
    const onVerDetalle = vi.fn()

    render(
      <ConsultaCapaClick slug="geologia-choco" capasActivas={[{ capa: capaUnidades, tema: 'geologia' }]}
        colorPorTema={{}} presentacion={presentacion()} onVerDetalle={onVerDetalle} />,
    )
    await act(async () => { manejadores!.click(clickFalso) })
    await waitFor(() => screen.getByText('ver-detalle-test'))

    screen.getByText('ver-detalle-test').click()
    expect(onVerDetalle).toHaveBeenCalledWith({ id: 'f1' })
  })
})

describe('ConsultaCapaClick — consulta al hacer clic', () => {
  test('consulta cada capa activa y muestra los resultados', async () => {
    vi.mocked(api.get)
      .mockResolvedValueOnce({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { a: 1 } }] })
      .mockResolvedValueOnce({ type: 'FeatureCollection', features: [] })

    render(
      <ConsultaCapaClick
        slug="geologia-choco"
        capasActivas={[{ capa: capaUnidades, tema: 'geologia' }, { capa: capaFallas, tema: 'geologia' }]}
        colorPorTema={{ geologia: '#1B4332' }}
        presentacion={presentacion()}
        onVerDetalle={vi.fn()}
      />,
    )

    await act(async () => { manejadores!.click(clickFalso) })

    expect(api.get).toHaveBeenCalledWith(
      '/geovisores/geologia-choco/capas/t_15_geologia%3Aunidades/consulta',
      expect.objectContaining({ params: { geometria: expect.any(String) } }),
    )
    expect(api.get).toHaveBeenCalledWith(
      '/geovisores/geologia-choco/capas/t_15_geologia%3Afallas/consulta',
      expect.objectContaining({ params: { geometria: expect.any(String) } }),
    )

    await waitFor(() => {
      const contenido = screen.getByTestId('contenido').textContent ?? ''
      expect(contenido).toContain('Unidades geológicas')
    })
  })

  test('si una capa falla, se marca con error y no rompe el resto', async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce(new Error('500'))
      .mockResolvedValueOnce({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {} }] })

    render(
      <ConsultaCapaClick
        slug="geologia-choco"
        capasActivas={[{ capa: capaUnidades, tema: 'geologia' }, { capa: capaFallas, tema: 'geologia' }]}
        colorPorTema={{ geologia: '#1B4332' }}
        presentacion={presentacion()}
        onVerDetalle={vi.fn()}
      />,
    )

    await act(async () => { manejadores!.click(clickFalso) })

    await waitFor(() => {
      const contenido = screen.getByTestId('contenido').textContent ?? ''
      expect(contenido).toContain('Fallas geológicas')
    })
  })

  test('cerrar el popup limpia el estado', async () => {
    vi.mocked(api.get).mockResolvedValue({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [-76.6, 5.55] } }] })

    render(
      <ConsultaCapaClick slug="geologia-choco" capasActivas={[{ capa: capaUnidades, tema: 'geologia' }]}
        colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />,
    )

    await act(async () => { manejadores!.click(clickFalso) })
    expect(screen.getByTestId('popup')).toBeInTheDocument()

    screen.getByRole('button', { name: 'Cerrar' }).click()
    await waitFor(() => expect(screen.queryByTestId('popup')).not.toBeInTheDocument())
  })
})

function eventoDibujo(nombre: 'draw:drawstart' | 'draw:drawstop') {
  ;(manejadores as unknown as Record<string, () => void>)[nombre]()
}
const un = (capa = capaUnidades) => [{ capa, tema: 'geologia' }]

describe('ConsultaCapaClick — convivencia con el dibujo', () => {
  test('mientras se mide o dibuja, un clic no consulta ni abre el popup', async () => {
    render(<ConsultaCapaClick slug="g" capasActivas={un()} colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />)

    act(() => eventoDibujo('draw:drawstart'))
    await act(async () => { manejadores!.click(clickFalso) })

    expect(api.get).not.toHaveBeenCalled()
    expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
  })

  test('el clic que cierra el dibujo tampoco consulta, pero el siguiente sí', async () => {
    vi.mocked(api.get).mockResolvedValue({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [-76.6, 5.55] } }] })
    render(<ConsultaCapaClick slug="g" capasActivas={un()} colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />)

    act(() => eventoDibujo('draw:drawstart'))
    act(() => eventoDibujo('draw:drawstop'))
    await act(async () => { manejadores!.click(clickFalso) })
    expect(api.get).not.toHaveBeenCalled()

    await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
    await act(async () => { manejadores!.click(clickFalso) })
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  test('empezar a dibujar cierra el popup que estaba abierto', async () => {
    vi.mocked(api.get).mockResolvedValue({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [-76.6, 5.55] } }] })
    render(<ConsultaCapaClick slug="g" capasActivas={un()} colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />)
    await act(async () => { manejadores!.click(clickFalso) })
    expect(screen.getByTestId('popup')).toBeInTheDocument()

    act(() => eventoDibujo('draw:drawstart'))
    expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
  })
})

describe('ConsultaCapaClick — solo responde cuando hay algo que mostrar', () => {
  test('un clic donde no hay elementos de la capa no abre ningún popup', async () => {
    vi.mocked(api.get).mockResolvedValue({ type: 'FeatureCollection', features: [] })
    render(<ConsultaCapaClick slug="g" capasActivas={un()} colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />)

    await act(async () => { manejadores!.click(clickFalso) })
    await act(async () => { await new Promise((r) => setTimeout(r, 400)) })

    expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
  })

  test('si todas las capas fallan, sí avisa en vez de callar', async () => {
    vi.mocked(api.get).mockRejectedValue(new Error('500'))
    render(<ConsultaCapaClick slug="g" capasActivas={un()} colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />)

    await act(async () => { manejadores!.click(clickFalso) })

    await waitFor(() => expect(screen.getByTestId('popup')).toBeInTheDocument())
  })

  test('el punto encontrado queda resaltado con un anillo en su posición', async () => {
    vi.mocked(api.get).mockResolvedValue({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [-76.6, 5.55] } }] })
    render(<ConsultaCapaClick slug="g" capasActivas={un()} colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />)

    await act(async () => { manejadores!.click(clickFalso) })

    await waitFor(() => expect(screen.getByTestId('anillo')).toHaveAttribute('data-centro', '5.55,-76.6'))
  })

  test('una consulta lenta muestra «Consultando…» solo pasado un instante', async () => {
    vi.mocked(api.get).mockImplementation(() => new Promise(() => {}))
    render(<ConsultaCapaClick slug="g" capasActivas={un()} colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />)

    await act(async () => { manejadores!.click(clickFalso) })
    expect(screen.queryByTestId('popup')).not.toBeInTheDocument()

    await act(async () => { await new Promise((r) => setTimeout(r, 400)) })
    expect(screen.getByTestId('contenido')).toHaveTextContent('cargando')
  })
})

describe('ConsultaCapaClick — respuestas fuera de orden', () => {
  test('la respuesta lenta de un clic anterior no pisa la del clic más reciente', async () => {
    let resolverViejo!: (v: unknown) => void
    let resolverNuevo!: (v: unknown) => void
    vi.mocked(api.get)
      .mockImplementationOnce(() => new Promise((r) => { resolverViejo = r }))
      .mockImplementationOnce(() => new Promise((r) => { resolverNuevo = r }))
    render(<ConsultaCapaClick slug="g" capasActivas={un()} colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />)

    await act(async () => { manejadores!.click(clickFalso) })
    await act(async () => { manejadores!.click(clickFalso) })
    await act(async () => { resolverNuevo({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { dato: 'nuevo' } }] }) })
    await act(async () => { resolverViejo({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { dato: 'viejo' } }] }) })

    const contenido = screen.getByTestId('contenido').textContent ?? ''
    expect(contenido).toContain('nuevo')
    expect(contenido).not.toContain('viejo')
  })
})

describe('ConsultaCapaClick — pantalla pequeña', () => {
  test('en móvil muestra la consulta en una tarjeta inferior, no en el popup de Leaflet, y se puede cerrar', async () => {
    movil = true
    vi.mocked(api.get).mockResolvedValue({ features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [0, 0] }, properties: { a: 1 } }] })
    render(<ConsultaCapaClick slug="geologia-choco" capasActivas={[{ capa: capaUnidades, tema: 'geologia' }]}
      colorPorTema={{}} presentacion={presentacion()} onVerDetalle={vi.fn()} />)

    await act(async () => { manejadores!.click(clickFalso) })
    await waitFor(() => screen.getByRole('dialog', { name: 'Información del punto' }))
    expect(screen.queryByTestId('popup')).not.toBeInTheDocument()

    screen.getByLabelText('Cerrar información del punto').click()
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Información del punto' })).not.toBeInTheDocument())
  })
})
