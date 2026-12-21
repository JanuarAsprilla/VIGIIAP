import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PanelCapas from '@/components/geovisor-viewer/PanelCapas'
import type { TemaCapas } from '@/types'

vi.mock('react-leaflet', () => ({
  useMap: () => ({ flyToBounds: vi.fn() }),
}))

function temas(nuevas: Record<string, boolean>): TemaCapas[] {
  return [{
    id: 't_15_geologia',
    nombre: 'Geología',
    capas: [
      { id: 't_15_geologia:unidades', nombre: 'Unidades', tipo: 'vectorial', tema: 't_15_geologia', nueva: nuevas.unidades },
      { id: 't_15_geologia:fallas', nombre: 'Fallas', tipo: 'vectorial', tema: 't_15_geologia', nueva: nuevas.fallas },
    ],
  }]
}

function renderPanel(t: TemaCapas[]) {
  return render(
    <PanelCapas temas={t} capasActivas={[]} colorPorTema={{}} apiBase="/api" slug="geo"
      onToggleCapa={vi.fn()} onMoverCapa={vi.fn()} />,
  )
}

describe('PanelCapas — capas nuevas', () => {
  it('sin capas nuevas no muestra ninguna insignia', async () => {
    renderPanel(temas({}))
    await userEvent.click(screen.getByRole('button', { name: /Geología/ }))

    expect(screen.queryByText(/\d+ nuevas?$/)).not.toBeInTheDocument()
    expect(screen.queryByText('Nueva')).not.toBeInTheDocument()
  })

  it('avisa en la cabecera y en el tema cuando hay una capa nueva', () => {
    renderPanel(temas({ fallas: true }))

    expect(screen.getAllByText('1 nueva')).toHaveLength(2)
  })

  it('marca "Nueva" solo la capa nueva al abrir el tema', async () => {
    renderPanel(temas({ fallas: true }))
    await userEvent.click(screen.getByRole('button', { name: /Geología/ }))

    expect(screen.getAllByText('Nueva')).toHaveLength(1)
    expect(screen.getByText('Fallas').parentElement).toHaveTextContent('Nueva')
    expect(screen.getByText('Unidades').parentElement).not.toHaveTextContent('Nueva')
  })

  it('usa plural cuando hay varias nuevas', () => {
    renderPanel(temas({ unidades: true, fallas: true }))

    expect(screen.getAllByText('2 nuevas')).toHaveLength(2)
  })
})

function simularMovil(esMovil: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: esMovil && query.includes('max-width'),
    media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

const capaActiva = { capa: { id: 't_15_geologia:fallas', nombre: 'Fallas', tipo: 'vectorial' as const, tema: 't_15_geologia', bbox: { norte: 6, sur: 5, este: -76, oeste: -77 } }, tema: 't_15_geologia' }

describe('PanelCapas — móvil y escritorio', () => {
  it('en escritorio nace abierto', () => {
    simularMovil(false)
    renderPanel(temas({}))
    expect(screen.getByRole('button', { name: /Capas/ })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: /Geología/ })).toBeInTheDocument()
  })

  it('en móvil nace plegado para no tapar el mapa, y se abre como hoja inferior al tocarlo', async () => {
    simularMovil(true)
    const { container } = renderPanel(temas({}))
    const cabecera = screen.getByRole('button', { name: /Capas/ })
    expect(cabecera).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: /Geología/ })).not.toBeInTheDocument()
    expect(container.firstElementChild).toHaveClass('top-3', 'left-3')

    await userEvent.click(cabecera)
    expect(cabecera).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: /Geología/ })).toBeInTheDocument()
    expect(container.firstElementChild).toHaveClass('inset-x-0', 'bottom-0')
  })

  it('plegado muestra cuántas capas hay activas', () => {
    simularMovil(true)
    render(
      <PanelCapas temas={temas({})} capasActivas={[capaActiva]} colorPorTema={{}} apiBase="/api" slug="geo"
        onToggleCapa={vi.fn()} onMoverCapa={vi.fn()} />,
    )
    expect(screen.getByText('1 activa')).toBeInTheDocument()
  })

  it('el tema anuncia si está abierto y los botones de icono tienen nombre propio', async () => {
    simularMovil(false)
    render(
      <PanelCapas temas={temas({})} capasActivas={[capaActiva]} colorPorTema={{}} apiBase="/api" slug="geo"
        onToggleCapa={vi.fn()} onMoverCapa={vi.fn()} />,
    )
    const tema = screen.getByRole('button', { name: /Geología/ })
    expect(tema).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(tema)
    expect(tema).toHaveAttribute('aria-expanded', 'true')

    for (const nombre of [/Subir Fallas/, /Bajar Fallas/, /Ubicar Fallas/, /Leyenda de Fallas/, /Quitar Fallas/]) {
      expect(screen.getByRole('button', { name: nombre })).toBeInTheDocument()
    }
  })
})
