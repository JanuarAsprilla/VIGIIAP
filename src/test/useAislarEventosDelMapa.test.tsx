import { describe, test, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { useAislarEventosDelMapa } from '@/hooks/useAislarEventosDelMapa'

function Panel() {
  const ref = useRef<HTMLDivElement>(null)
  useAislarEventosDelMapa(ref)
  const [abierto, setAbierto] = useState(false)
  return (
    <div ref={ref} data-testid="panel">
      <button onClick={() => setAbierto((v) => !v)} aria-expanded={abierto}>alternar</button>
    </div>
  )
}

describe('useAislarEventosDelMapa', () => {
  test.each(['mousedown', 'touchstart', 'dblclick', 'contextmenu', 'wheel'] as const)('%s sobre el panel no llega al contenedor del mapa', (tipo) => {
    const alMapa = vi.fn()
    const { container } = render(<Panel />)
    container.addEventListener(tipo, alMapa)
    fireEvent(screen.getByRole('button'), new Event(tipo, { bubbles: true }))
    expect(alMapa).not.toHaveBeenCalled()
  })

  test('fuera del panel los eventos siguen su camino', () => {
    const alMapa = vi.fn()
    render(<div onMouseDown={alMapa}><Panel /><span>fuera</span></div>)
    fireEvent.mouseDown(screen.getByText('fuera'))
    expect(alMapa).toHaveBeenCalledTimes(1)
  })

  test('marca el panel para que Leaflet ignore sus clics, y lo desmarca al desmontar', () => {
    const { unmount } = render(<Panel />)
    const panel = screen.getByTestId('panel') as HTMLElement & { _leaflet_disable_click?: boolean }
    expect(panel._leaflet_disable_click).toBe(true)
    unmount()
    expect(panel._leaflet_disable_click).toBeUndefined()
  })

  test('el clic no se detiene: los botones del panel responden a clics seguidos (regresión del doble toque)', async () => {
    const user = userEvent.setup()
    render(<Panel />)
    const boton = screen.getByRole('button')
    await user.click(boton)
    expect(boton).toHaveAttribute('aria-expanded', 'true')
    await user.click(boton)
    expect(boton).toHaveAttribute('aria-expanded', 'false')
  })
})
