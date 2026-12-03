import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import PermanenciaUso from '@/components/admin/actividad/PermanenciaUso'
import MapaCalorHorario from '@/components/admin/actividad/MapaCalorHorario'
import DetalleDeUso from '@/components/admin/actividad/DetalleDeUso'
import { formatoDuracion } from '@/lib/analiticaFormato'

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

vi.mock('@/lib/api', () => ({ default: { get: vi.fn() } }))
import api from '@/lib/api'

const RANGO = { desde: '2026-12-01', hasta: '2026-12-03' }

function conCliente(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

beforeEach(() => vi.clearAllMocks())

describe('formatoDuracion()', () => {
  test.each([
    [0, '0 s'], [45, '45 s'], [60, '1 min'], [200, '3 min 20 s'], [3_900, '1 h 05 min'], [-5, '0 s'],
  ])('%i segundos → %s', (segundos, esperado) => {
    expect(formatoDuracion(segundos)).toBe(esperado)
  })
})

describe('PermanenciaUso', () => {
  test('muestra el tiempo activo por visita, la interacción y el tiempo por página', async () => {
    vi.mocked(api.get).mockResolvedValue({
      paginas: [
        { ruta: '/geovisores/poblacion', sesiones: 40, promedioSeg: 215, medianaSeg: 120, totalSeg: 8_600 },
        { ruta: '/mapas', sesiones: 12, promedioSeg: 30, medianaSeg: 25, totalSeg: 360 },
      ],
      sesiones: { total: 100, conMedicion: 80, tiempoActivoPromSeg: 95, tasaInteraccionPct: 64 },
    })

    conCliente(<PermanenciaUso rango={RANGO} />)

    expect(await screen.findByText('/geovisores/poblacion')).toBeInTheDocument()
    expect(screen.getByText('1 min 35 s')).toBeInTheDocument()
    expect(screen.getByText('64 %')).toBeInTheDocument()
    expect(screen.getByText('80 de 100')).toBeInTheDocument()
    expect(screen.getByText('3 min 35 s')).toBeInTheDocument()
    expect(screen.getByText('40 visitantes')).toBeInTheDocument()
    expect(vi.mocked(api.get).mock.calls[0][0]).toBe('/analitica/permanencia')
  })

  test('sin mediciones explica que todavía no hay datos de tiempo', async () => {
    vi.mocked(api.get).mockResolvedValue({
      paginas: [], sesiones: { total: 25, conMedicion: 0, tiempoActivoPromSeg: 0, tasaInteraccionPct: 0 },
    })

    conCliente(<PermanenciaUso rango={RANGO} />)

    expect(await screen.findByText(/todavía no hay mediciones/i)).toBeInTheDocument()
  })

  test('si la consulta falla muestra el error sin romper la pantalla', async () => {
    vi.mocked(api.get).mockRejectedValue(new Error('500'))

    conCliente(<PermanenciaUso rango={RANGO} />)

    expect(await screen.findByText(/No se pudo cargar/i)).toBeInTheDocument()
  })
})

describe('MapaCalorHorario', () => {
  test('resume los momentos de mayor actividad y dibuja una celda por día y hora', async () => {
    vi.mocked(api.get).mockResolvedValue({
      celdas: [{ dia: 3, hora: 10, vistas: 33 }, { dia: 5, hora: 15, vistas: 8 }, { dia: 0, hora: 21, vistas: 2 }],
    })

    conCliente(<MapaCalorHorario rango={RANGO} />)

    expect(await screen.findByText(/miércoles 10:00/i)).toBeInTheDocument()
    const mapa = screen.getByRole('img', { name: /mayor actividad/i })
    expect(within(mapa).getAllByTestId('celda-horaria')).toHaveLength(7 * 24)
    expect(screen.getByTitle('miércoles 10:00 · 33 vistas')).toBeInTheDocument()
    expect(vi.mocked(api.get).mock.calls[0][0]).toBe('/analitica/actividad-horaria')
  })

  test('sin vistas muestra el estado vacío', async () => {
    vi.mocked(api.get).mockResolvedValue({ celdas: [] })

    conCliente(<MapaCalorHorario rango={RANGO} />)

    expect(await screen.findByText(/Sin datos/i)).toBeInTheDocument()
  })
})

describe('DetalleDeUso', () => {
  test('muestra solo los tipos de acción con datos, con su nombre legible', async () => {
    vi.mocked(api.get).mockResolvedValue({
      eventos: {
        activar_capa: [{ recurso: 'poblacion · Resguardos', total: 9, sesiones: 4 }],
        usar_herramienta: [{ recurso: 'biodiversidad', total: 3, sesiones: 3 }],
      },
    })

    conCliente(<DetalleDeUso rango={RANGO} />)

    expect(await screen.findByText('Capas más activadas')).toBeInTheDocument()
    expect(screen.getByText('poblacion · Resguardos')).toBeInTheDocument()
    expect(screen.getByText('Herramientas usadas')).toBeInTheDocument()
    expect(screen.queryByText('Búsquedas')).not.toBeInTheDocument()
    expect(vi.mocked(api.get).mock.calls[0][0]).toBe('/analitica/recursos-por-evento')
  })

  test('destaca las búsquedas que no encontraron nada', async () => {
    vi.mocked(api.get).mockResolvedValue({
      eventos: {
        buscar: [
          { recurso: 'oro (sin resultados)', total: 5, sesiones: 4 },
          { recurso: 'río atrato', total: 3, sesiones: 3 },
        ],
      },
    })

    conCliente(<DetalleDeUso rango={RANGO} />)

    expect(await screen.findByText('oro')).toBeInTheDocument()
    expect(screen.getByText('sin resultados')).toBeInTheDocument()
    expect(screen.getByText('río atrato')).toBeInTheDocument()
    expect(screen.getByText(/5 búsquedas sin resultados/i)).toBeInTheDocument()
  })

  test('sin acciones registradas muestra el estado vacío', async () => {
    vi.mocked(api.get).mockResolvedValue({ eventos: {} })

    conCliente(<DetalleDeUso rango={RANGO} />)

    expect(await screen.findByText(/Sin datos/i)).toBeInTheDocument()
  })
})
