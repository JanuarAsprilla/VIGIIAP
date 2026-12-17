import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BuscadorLugares from '@/components/geovisor-viewer/BuscadorLugares'

const mapa = { flyTo: vi.fn(), flyToBounds: vi.fn() }
vi.mock('react-leaflet', () => ({ useMap: () => mapa, CircleMarker: () => <div data-testid="marca" /> }))
vi.mock('@/lib/geovisores/geocodificar', () => ({ buscarLugar: vi.fn() }))
import { buscarLugar } from '@/lib/geovisores/geocodificar'

beforeEach(() => vi.clearAllMocks())

describe('BuscadorLugares', () => {
  test('no busca mientras se escribe, solo al enviar', async () => {
    const user = userEvent.setup()
    render(<BuscadorLugares />)
    await user.type(screen.getByLabelText('Buscar capas o lugares'), 'Quibdó')
    expect(buscarLugar).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    expect(buscarLugar).toHaveBeenCalledWith('Quibdó')
  })

  test('elegir un resultado con extensión encuadra el mapa y deja una marca', async () => {
    vi.mocked(buscarLugar).mockResolvedValue([{ id: '1', nombre: 'Quibdó, Chocó, Colombia', centro: [5.69, -76.65], extension: [5.6, -76.7, 5.8, -76.5] }])
    const user = userEvent.setup()
    render(<BuscadorLugares />)
    await user.type(screen.getByLabelText('Buscar capas o lugares'), 'Quibdó{Enter}')
    await user.click(await screen.findByRole('button', { name: /Quibdó, Chocó/ }))
    expect(mapa.flyToBounds).toHaveBeenCalledWith([[5.6, -76.7], [5.8, -76.5]], expect.objectContaining({ maxZoom: 14 }))
    expect(screen.getByTestId('marca')).toBeInTheDocument()
  })

  test('sin extensión vuela al punto', async () => {
    vi.mocked(buscarLugar).mockResolvedValue([{ id: '2', nombre: 'Casa', centro: [5, -75], extension: null }])
    const user = userEvent.setup()
    render(<BuscadorLugares />)
    await user.type(screen.getByLabelText('Buscar capas o lugares'), 'Casa{Enter}')
    await user.click(await screen.findByRole('button', { name: /Casa/ }))
    expect(mapa.flyTo).toHaveBeenCalledWith([5, -75], 14, expect.anything())
  })

  test('dice cuando no hay resultados y cuando el servicio falla', async () => {
    const user = userEvent.setup()
    vi.mocked(buscarLugar).mockResolvedValueOnce([])
    render(<BuscadorLugares />)
    await user.type(screen.getByLabelText('Buscar capas o lugares'), 'zzzz{Enter}')
    expect(await screen.findByRole('status')).toHaveTextContent(/No encontramos «zzzz»/)

    vi.mocked(buscarLugar).mockRejectedValueOnce(new Error('503'))
    await user.click(screen.getByRole('button', { name: 'Buscar' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/No se pudo buscar/))
  })

  test('con menos de 3 letras el botón queda deshabilitado', async () => {
    const user = userEvent.setup()
    render(<BuscadorLugares />)
    await user.type(screen.getByLabelText('Buscar capas o lugares'), 'Qu')
    expect(screen.getByRole('button', { name: 'Buscar' })).toBeDisabled()
  })
})

describe('BuscadorLugares — capas del catálogo', () => {
  const temas = [{ id: 'suelos', nombre: 'Suelos', capas: [
    { id: 'suelos:Humedales_RAMSAR', nombre: 'suelos:Humedales_RAMSAR', tipo: 'vectorial', bbox: { norte: 7, sur: 5, este: -75, oeste: -77 } },
  ] }] as never

  test('al escribir ofrece las capas que coinciden, sin consultar lugares', async () => {
    const user = userEvent.setup()
    render(<BuscadorLugares temas={temas} onActivarCapa={vi.fn()} />)
    await user.type(screen.getByLabelText('Buscar capas o lugares'), 'humedal')
    expect(screen.getByRole('button', { name: /Humedales RAMSAR/ })).toBeInTheDocument()
    expect(buscarLugar).not.toHaveBeenCalled()
  })

  test('elegir una capa inactiva la enciende y encuadra el mapa en su extensión', async () => {
    const onActivarCapa = vi.fn()
    const user = userEvent.setup()
    render(<BuscadorLugares temas={temas} idsCapasActivas={new Set()} onActivarCapa={onActivarCapa} />)
    await user.type(screen.getByLabelText('Buscar capas o lugares'), 'humedal')
    await user.click(screen.getByRole('button', { name: /Humedales RAMSAR/ }))
    expect(onActivarCapa).toHaveBeenCalledWith(expect.objectContaining({ id: 'suelos:Humedales_RAMSAR' }), 'suelos')
    expect(mapa.flyToBounds).toHaveBeenCalledWith([[5, -77], [7, -75]], expect.objectContaining({ maxZoom: 14 }))
  })

  test('elegir una capa que ya está activa no la apaga, solo lleva el mapa a ella', async () => {
    const onActivarCapa = vi.fn()
    const user = userEvent.setup()
    render(<BuscadorLugares temas={temas} idsCapasActivas={new Set(['suelos:Humedales_RAMSAR'])} onActivarCapa={onActivarCapa} />)
    await user.type(screen.getByLabelText('Buscar capas o lugares'), 'humedal')
    await user.click(screen.getByRole('button', { name: /Humedales RAMSAR/ }))
    expect(onActivarCapa).not.toHaveBeenCalled()
    expect(mapa.flyToBounds).toHaveBeenCalled()
  })
})
