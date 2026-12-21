import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { createElement, type ReactNode, type PropsWithChildren } from 'react'
import GeovisorViewer from '@/pages/GeovisorViewer'
import type { GeovisorRaw, TemaCapas } from '@/types'

vi.mock('framer-motion', () => {
  const cache = new Map<string, (p: Record<string, unknown>) => ReactNode>()
  const motion = new Proxy({}, {
    get: (_t, tag: string) => {
      if (!cache.has(tag)) {
        cache.set(tag, ({ children, ...p }: Record<string, unknown>) => createElement(tag, p, children as ReactNode))
      }
      return cache.get(tag)
    },
  })
  return { motion, AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</> }
})

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children, center, zoom }: PropsWithChildren<{ center: [number, number]; zoom: number }>) => (
    <div data-testid="map-container" data-center={JSON.stringify(center)} data-zoom={zoom}>{children}</div>
  ),
  TileLayer: ({ url }: { url: string }) => <div data-testid="tile-layer">{url}</div>,
  WMSTileLayer: ({ params }: { params: { layers: string } }) => <div data-testid="wms-layer">{params.layers}</div>,
  GeoJSON: () => null,
  Popup: () => null,
  ScaleControl: () => null,
  useMap: () => ({ flyToBounds: vi.fn(), on: vi.fn(), off: vi.fn() }),
  useMapEvents: () => ({ on: vi.fn(), off: vi.fn() }),
}))

vi.mock('@/lib/analyticsEventos', () => ({ registrarEvento: vi.fn() }))
vi.mock('@/components/geovisor-viewer/ControlesZoom', () => ({
  default: ({ centro, zoomInicial }: { centro: [number, number]; zoomInicial: number }) => (
    <div data-testid="controles-zoom" data-centro={JSON.stringify(centro)} data-zoom={zoomInicial} />
  ),
}))
vi.mock('@/components/geovisor-viewer/BuscadorLugares', () => ({ default: () => <div data-testid="buscador" /> }))
vi.mock('@/components/geovisor-viewer/CoordenadasMapa', () => ({ default: () => null }))
vi.mock('@/components/geovisor-viewer/VistaEnUrl', () => ({ default: () => null }))
import { ThemeProvider } from '@/contexts/ThemeContext'
import { registrarEvento } from '@/lib/analyticsEventos'

vi.mock('@/hooks/useGeovisores', () => ({
  useGeovisorPorSlug: vi.fn(),
  useCatalogoDeGeovisor: vi.fn(),
}))
import { useGeovisorPorSlug, useCatalogoDeGeovisor } from '@/hooks/useGeovisores'

function makeGeovisor(overrides: Partial<GeovisorRaw> = {}): GeovisorRaw {
  return {
    id: '1', slug: 'geologia-choco', titulo: 'Geología del Chocó', subtitulo: 'Unidades litoestratigráficas',
    descripcion: null, cita: null, categoria: 'Geología', conexionGeoserverId: 'c1',
    workspacesGeoserver: [], capasSeleccionadas: [], capasConFicha: [], incluirCapasNuevas: false, colorPorTema: { geologia: '#1B4332' }, centro: { lat: 5.55, lng: -76.6 },
    zoomInicial: 9, basemapDefecto: 'calles', areaMaxHa: null, presetsArea: [],
    visibilidad: 'publico',
    presentacion: { mostrarMetricas: true, mostrarImagenes: false, camposPopup: [] },
    thumbnailUrl: null, activo: true, orden: 0, creadoEn: '2026-01-01', ...overrides,
  }
}

const temasFixture: TemaCapas[] = [
  {
    id: 'geologia', nombre: 'Geología', capas: [
      { id: 'geologia:unidades', nombre: 'Unidades geológicas', tipo: 'vectorial', tema: 'geologia', bbox: { norte: 6, sur: 5, este: -76, oeste: -77 } },
      { id: 'geologia:fallas', nombre: 'Fallas geológicas', tipo: 'vectorial', tema: 'geologia' },
    ],
  },
]

function renderViewer(slug = 'geologia-choco', query = '') {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[`/geovisores/${slug}${query}`]}>
        <Routes>
          <Route path="/geovisores/:slug" element={<GeovisorViewer />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('GeovisorViewer — estados de carga y error', () => {
  test('muestra un spinner mientras carga el geovisor', () => {
    vi.mocked(useGeovisorPorSlug).mockReturnValue({ data: undefined, isLoading: true, isError: false, error: null } as unknown as ReturnType<typeof useGeovisorPorSlug>)
    vi.mocked(useCatalogoDeGeovisor).mockReturnValue({ data: { temas: [] }, isLoading: false } as unknown as ReturnType<typeof useCatalogoDeGeovisor>)
    renderViewer()
    expect(screen.queryByTestId('map-container')).not.toBeInTheDocument()
  })

  test('geovisor inexistente o sin permiso muestra un mensaje y un enlace de vuelta', () => {
    vi.mocked(useGeovisorPorSlug).mockReturnValue({
      data: undefined, isLoading: false, isError: true, error: new Error('Geovisor no encontrado'),
    } as unknown as ReturnType<typeof useGeovisorPorSlug>)
    vi.mocked(useCatalogoDeGeovisor).mockReturnValue({ data: { temas: [] }, isLoading: false } as unknown as ReturnType<typeof useCatalogoDeGeovisor>)
    renderViewer('no-existe')

    expect(screen.getByText('Geovisor no encontrado')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Volver al portal de geovisores/i })).toHaveAttribute('href', '/geovisores')
  })
})

describe('GeovisorViewer — mapa y catálogo de capas', () => {
  beforeEach(() => {
    vi.mocked(useGeovisorPorSlug).mockReturnValue({
      data: makeGeovisor(), isLoading: false, isError: false, error: null,
    } as unknown as ReturnType<typeof useGeovisorPorSlug>)
    vi.mocked(useCatalogoDeGeovisor).mockReturnValue({
      data: { temas: temasFixture }, isLoading: false,
    } as unknown as ReturnType<typeof useCatalogoDeGeovisor>)
  })

  test('centra el mapa en las coordenadas y zoom del geovisor', () => {
    renderViewer()
    const map = screen.getByTestId('map-container')
    expect(map).toHaveAttribute('data-center', JSON.stringify([5.55, -76.6]))
    expect(map).toHaveAttribute('data-zoom', '9')
  })

  test('muestra el título y subtítulo del geovisor', () => {
    renderViewer()
    expect(screen.getByRole('heading', { name: 'Geología del Chocó' })).toBeInTheDocument()
    expect(screen.getByText('Unidades litoestratigráficas')).toBeInTheDocument()
  })

  test('con el modo oscuro y sin mapa elegido, usa el mapa base oscuro', () => {
    localStorage.setItem('vigiiap_theme_v1', 'dark')
    renderViewer()
    expect(screen.getByTestId('tile-layer')).toHaveTextContent('World_Dark_Gray_Base')
    localStorage.removeItem('vigiiap_theme_v1')
  })

  test('con el modo claro mantiene el mapa de calles', () => {
    localStorage.setItem('vigiiap_theme_v1', 'light')
    renderViewer()
    expect(screen.getByTestId('tile-layer')).toHaveTextContent('openstreetmap')
    localStorage.removeItem('vigiiap_theme_v1')
  })

  test('abre con la primera capa del catálogo activa, para que el visor no nazca vacío', () => {
    renderViewer()
    expect(screen.getByTestId('wms-layer')).toHaveTextContent('geologia:unidades')
  })

  test('un enlace compartido abre con las capas que traía y no con la primera por defecto', () => {
    renderViewer('geologia-choco', '?c=geologia:fallas&ll=5.7,-76.6&z=11')
    expect(screen.getAllByTestId('wms-layer').map((el) => el.textContent)).toEqual(['geologia:fallas'])
    expect(screen.getByTestId('map-container')).toHaveAttribute('data-zoom', '11')
    expect(screen.getByTestId('map-container')).toHaveAttribute('data-center', '[5.7,-76.6]')
  })

  test('activar otra capa del catálogo la suma al mapa como WMSTileLayer', async () => {
    const user = userEvent.setup()
    renderViewer()

    await user.click(screen.getByRole('button', { name: /Geología/i }))
    await user.click(screen.getByRole('checkbox', { name: /Fallas geológicas/i }))

    expect(screen.getAllByTestId('wms-layer').map((el) => el.textContent)).toEqual(['geologia:unidades', 'geologia:fallas'])
  })

  test('desactivar una capa activa la quita del mapa', async () => {
    const user = userEvent.setup()
    renderViewer()

    expect(screen.getByTestId('wms-layer')).toBeInTheDocument()

    await user.click(screen.getByTitle('Quitar capa'))
    expect(screen.queryByTestId('wms-layer')).not.toBeInTheDocument()
  })

  test('activar una capa registra el uso en la analítica, pero quitarla no', async () => {
    const user = userEvent.setup()
    renderViewer()

    await user.click(screen.getByRole('button', { name: /Geología/i }))
    await user.click(screen.getByRole('checkbox', { name: /Fallas geológicas/i }))
    expect(registrarEvento).toHaveBeenCalledWith('activar_capa', 'geologia-choco · Fallas geológicas')

    vi.mocked(registrarEvento).mockClear()
    await user.click(screen.getAllByTitle('Quitar capa')[0])
    expect(registrarEvento).not.toHaveBeenCalled()
  })

  test('cambiar el mapa base registra cuál se eligió', async () => {
    const user = userEvent.setup()
    renderViewer()

    await user.click(screen.getByTitle('Cambiar mapa base'))
    await user.click(screen.getByRole('button', { name: /Satélite/i }))

    expect(registrarEvento).toHaveBeenCalledWith('cambiar_mapa_base', expect.stringMatching(/^geologia-choco · /))
  })

  test('subir una capa activa la mueve por encima de la otra en el mapa', async () => {
    const user = userEvent.setup()
    renderViewer()

    await user.click(screen.getByRole('button', { name: /Geología/i }))
    await user.click(screen.getByRole('checkbox', { name: /Fallas geológicas/i }))

    const antes = screen.getAllByTestId('wms-layer').map((el) => el.textContent)
    expect(antes).toEqual(['geologia:unidades', 'geologia:fallas'])

    const botonesSubir = screen.getAllByTitle('Subir') as HTMLButtonElement[]
    const subirHabilitado = botonesSubir.find((b) => !b.disabled)!
    await user.click(subirHabilitado)

    const despues = screen.getAllByTestId('wms-layer').map((el) => el.textContent)
    expect(despues).toEqual(['geologia:fallas', 'geologia:unidades'])
  })

  test('la capa sin bbox no ofrece el botón de ubicar', async () => {
    const user = userEvent.setup()
    renderViewer()

    await user.click(screen.getByTitle('Quitar capa'))
    await user.click(screen.getByRole('button', { name: /Geología/i }))
    await user.click(screen.getByRole('checkbox', { name: /Fallas geológicas/i }))

    expect(screen.queryByTitle('Ubicar capa')).not.toBeInTheDocument()
  })

  test('colapsar y expandir el panel de Capas oculta y muestra el catálogo', async () => {
    const user = userEvent.setup()
    renderViewer()

    expect(screen.getByText('Catálogo')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Capas/i }))
    expect(screen.queryByText('Catálogo')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Capas/i }))
    expect(screen.getByText('Catálogo')).toBeInTheDocument()
  })

  test('expandir la leyenda de una capa activa muestra su imagen', async () => {
    const user = userEvent.setup()
    renderViewer()

    await user.click(screen.getByRole('button', { name: 'Leyenda de Unidades geológicas' }))

    const img = screen.getByAltText('Leyenda de Unidades geológicas')
    expect(img).toHaveAttribute('src', expect.stringContaining('/geovisores/geologia-choco/capas/geologia%3Aunidades/leyenda'))
  })

  test('cambiar el mapa base actualiza el selector', async () => {
    const user = userEvent.setup()
    renderViewer()

    await user.click(screen.getByTitle('Cambiar mapa base'))
    await user.click(screen.getByRole('button', { name: 'Satélite' }))

    expect(screen.getByTitle('Cambiar mapa base')).toHaveTextContent('Satélite')
  })
})

describe('GeovisorViewer — grupos de capas y datos desactualizados', () => {
  const grupo = { id: 'geologia:base', nombre: 'base', titulo: 'Geología base', tema: 'geologia', capas: ['geologia:unidades', 'geologia:fallas'] }

  beforeEach(() => {
    vi.mocked(useGeovisorPorSlug).mockReturnValue({
      data: makeGeovisor(), isLoading: false, isError: false, error: null,
    } as unknown as ReturnType<typeof useGeovisorPorSlug>)
  })

  test('encender un grupo pinta cada una de sus capas como su propia capa WMS', async () => {
    vi.mocked(useCatalogoDeGeovisor).mockReturnValue({
      data: { temas: temasFixture, grupos: [grupo] }, isLoading: false,
    } as unknown as ReturnType<typeof useCatalogoDeGeovisor>)
    const user = userEvent.setup()
    renderViewer()

    await user.click(screen.getByRole('button', { name: /^Geología\d+$/ }))
    await user.click(screen.getByRole('checkbox', { name: /Todas las capas de Geología base/ }))

    expect(screen.getAllByTestId('wms-layer').map((n) => n.textContent)).toEqual(['geologia:unidades', 'geologia:fallas'])
  })

  test('avisa con discreción cuando el catálogo viene desactualizado', () => {
    vi.mocked(useCatalogoDeGeovisor).mockReturnValue({
      data: { temas: temasFixture, desactualizado: true }, isLoading: false,
    } as unknown as ReturnType<typeof useCatalogoDeGeovisor>)
    renderViewer()

    expect(screen.getByRole('status')).toHaveTextContent('Datos de GeoServer de hace unos minutos; reintentando')
  })

  test('sin grupos ni desactualizado no aparece ningún elemento nuevo', () => {
    vi.mocked(useCatalogoDeGeovisor).mockReturnValue({
      data: { temas: temasFixture }, isLoading: false,
    } as unknown as ReturnType<typeof useCatalogoDeGeovisor>)
    renderViewer()

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByText('Grupos de capas')).not.toBeInTheDocument()
  })
})

describe('GeovisorViewer — controles y errores recuperables', () => {
  function conGeovisor(catalogo: Record<string, unknown>) {
    vi.mocked(useGeovisorPorSlug).mockReturnValue({ data: makeGeovisor(), isLoading: false, isError: false, error: null } as unknown as ReturnType<typeof useGeovisorPorSlug>)
    vi.mocked(useCatalogoDeGeovisor).mockReturnValue(catalogo as unknown as ReturnType<typeof useCatalogoDeGeovisor>)
  }

  test('ofrece zoom y "vista inicial" con el centro y zoom del geovisor', () => {
    conGeovisor({ data: { temas: temasFixture }, isLoading: false })
    renderViewer()
    const zoom = screen.getByTestId('controles-zoom')
    expect(zoom).toHaveAttribute('data-centro', JSON.stringify([5.55, -76.6]))
    expect(zoom).toHaveAttribute('data-zoom', '9')
  })

  test('si falla el catálogo lo dice y permite reintentar, en vez de decir que no hay capas', async () => {
    const reintentar = vi.fn()
    conGeovisor({ data: undefined, isLoading: false, isError: true, refetch: reintentar })
    renderViewer()

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar el catálogo de capas')
    expect(screen.queryByText(/no tiene capas publicadas/i)).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(reintentar).toHaveBeenCalledTimes(1)
  })

  test('mientras carga el catálogo, el panel lo indica y no afirma que esté vacío', () => {
    conGeovisor({ data: undefined, isLoading: true, isError: false })
    renderViewer()
    expect(screen.getByRole('status')).toHaveTextContent('Cargando capas')
    expect(screen.queryByText(/no tiene capas publicadas/i)).not.toBeInTheDocument()
  })

  function conErrorDeGeovisor(status: number | undefined, refetch = vi.fn()) {
    const error = Object.assign(new Error('Falló'), status ? { status } : {})
    vi.mocked(useGeovisorPorSlug).mockReturnValue({ data: undefined, isLoading: false, isError: true, error, refetch } as unknown as ReturnType<typeof useGeovisorPorSlug>)
    vi.mocked(useCatalogoDeGeovisor).mockReturnValue({ data: undefined, isLoading: false } as unknown as ReturnType<typeof useCatalogoDeGeovisor>)
    return refetch
  }

  test('un fallo de red o del servidor ofrece reintentar', async () => {
    const refetch = conErrorDeGeovisor(503)
    renderViewer()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  test('un 403 ofrece iniciar sesión y no reintentar', () => {
    conErrorDeGeovisor(403)
    renderViewer()
    expect(screen.getByRole('link', { name: /Iniciar sesión/i })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument()
  })

  test('un 404 no ofrece reintentar ni iniciar sesión, solo volver', () => {
    conErrorDeGeovisor(404)
    renderViewer()
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Iniciar sesión/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Volver al portal de geovisores/i })).toBeInTheDocument()
  })
})
