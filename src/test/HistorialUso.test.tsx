import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import HistorialUso from '@/components/admin/actividad/HistorialUso'
import { etiquetaPeriodo, tonoVariacion, variacionPct } from '@/lib/analiticaFormato'
import type { Historial } from '@/hooks/useAnalitica'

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

vi.mock('react-chartjs-2', () => ({
  Line: (props: { data: { labels: string[]; datasets: { label: string; data: number[] }[] } }) => (
    <div
      data-testid="line-chart"
      data-labels={JSON.stringify(props.data.labels)}
      data-datasets={JSON.stringify(props.data.datasets.map((d) => d.label))}
    />
  ),
}))

vi.mock('@/lib/api', () => ({ default: { get: vi.fn() } }))
import api from '@/lib/api'

const TOTALES = { sesiones: 200, paginasVistas: 800, rebotePct: 30, tiempoActivoPromSeg: 150, dias: 90 }

function historial(extra: Partial<Historial> = {}): Historial {
  return {
    agrupar: 'mes',
    primerDia: '2026-06-15',
    serie: [
      { periodo: '2026-10-01', ...TOTALES, sesiones: 80, paginasVistas: 300 },
      { periodo: '2026-11-01', ...TOTALES, sesiones: 120, paginasVistas: 500 },
    ],
    totales: TOTALES,
    anterior: { sesiones: 100, paginasVistas: 1000, rebotePct: 40, tiempoActivoPromSeg: 100, dias: 90 },
    tops: {
      paginas: [{ ruta: '/mapas', vistas: 300, visitantes: 120 }, { ruta: '/geovisores', vistas: 100, visitantes: 60 }],
      dispositivos: [], fuentes: [], departamentos: [], eventos: [],
      busquedasSinResultados: [{ recurso: 'oro', total: 7, sesiones: 5 }],
      horas: Array.from({ length: 24 }, () => 0),
    },
    ...extra,
  }
}

function conCliente(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

beforeEach(() => vi.clearAllMocks())

describe('utilidades del historial', () => {
  test('variacionPct compara con el período anterior y no inventa cuando no hay con qué', () => {
    expect(variacionPct(150, 100)).toBe(50)
    expect(variacionPct(50, 100)).toBe(-50)
    expect(variacionPct(10, 0)).toBeNull()
  })

  test('tonoVariacion invierte el criterio en métricas donde subir es malo', () => {
    expect(tonoVariacion(5, true)).toBe('bueno')
    expect(tonoVariacion(5, false)).toBe('malo')
    expect(tonoVariacion(0, false)).toBe('neutro')
  })

  test.each([
    ['2026-11-01', 'mes', 'nov 26'],
    ['2026-11-02', 'semana', 'Sem. 2 nov'],
    ['2026-11-15', 'dia', '15 nov'],
    ['2026-01-01', 'anio', '2026'],
  ] as const)('etiquetaPeriodo(%s, %s) → %s', (periodo, agrupar, esperado) => {
    expect(etiquetaPeriodo(periodo, agrupar)).toBe(esperado)
  })
})

describe('HistorialUso', () => {
  test('muestra los indicadores con su variación, la gráfica y lo que buscan y no encuentran', async () => {
    vi.mocked(api.get).mockResolvedValue(historial())

    conCliente(<HistorialUso />)

    expect(await screen.findByText('Visitas')).toBeInTheDocument()
    expect(screen.getByText('200')).toBeInTheDocument()
    expect(screen.getByText(/\+100 %/)).toBeInTheDocument()
    expect(screen.getByText(/−20 %/)).toBeInTheDocument()
    expect(screen.getByText(/−10 pts/)).toBeInTheDocument()
    expect(screen.getByText('2 min 30 s')).toBeInTheDocument()
    expect(screen.getByTestId('line-chart')).toHaveAttribute('data-labels', JSON.stringify(['oct 26', 'nov 26']))
    expect(screen.getByText('/mapas')).toBeInTheDocument()
    expect(screen.getByText('oro')).toBeInTheDocument()
    expect(screen.getByText(/Historial disponible desde el 15 de junio de 2026/)).toBeInTheDocument()

    const [ruta, opciones] = vi.mocked(api.get).mock.calls[0] as [string, { params: Record<string, string> }]
    expect(ruta).toBe('/analitica/historial')
    expect(opciones.params.agrupar).toBe('mes')
    expect(opciones.params.hasta).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  test('cambiar el período vuelve a consultar con su agrupación habitual', async () => {
    vi.mocked(api.get).mockResolvedValue(historial())
    conCliente(<HistorialUso />)
    await screen.findByText('Visitas')

    fireEvent.click(screen.getByRole('button', { name: '3 meses' }))

    await waitFor(() => expect(vi.mocked(api.get).mock.calls.length).toBe(2))
    expect((vi.mocked(api.get).mock.calls[1][1] as { params: Record<string, string> }).params.agrupar).toBe('semana')
    expect(screen.getByRole('button', { name: 'Semana' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('sin período anterior no inventa porcentajes', async () => {
    vi.mocked(api.get).mockResolvedValue(historial({
      anterior: { sesiones: 0, paginasVistas: 0, rebotePct: 0, tiempoActivoPromSeg: 0, dias: 0 },
    }))

    conCliente(<HistorialUso />)

    expect((await screen.findAllByText(/Sin período anterior/)).length).toBe(4)
  })

  test('sin historial explica que se forma cada noche', async () => {
    vi.mocked(api.get).mockResolvedValue(historial({ serie: [], primerDia: null }))

    conCliente(<HistorialUso />)

    expect(await screen.findByText(/el resumen se genera cada noche/i)).toBeInTheDocument()
  })

  test('si la consulta falla muestra el error', async () => {
    vi.mocked(api.get).mockRejectedValue(new Error('500'))

    conCliente(<HistorialUso />)

    expect(await screen.findByText(/No se pudo cargar/i)).toBeInTheDocument()
  })
})
