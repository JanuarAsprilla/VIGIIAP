import { describe, test, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement, type ReactNode } from 'react'
import BasemapGaleria from '@/components/geovisor-viewer/BasemapGaleria'

vi.mock('framer-motion', () => {
  const motion = new Proxy({}, {
    get: (_t, tag: string) => ({ children, ...p }: Record<string, unknown>) => {
      const { initial: _i, animate: _a, exit: _e, transition: _t2, ...resto } = p
      return createElement(tag, resto, children as ReactNode)
    },
  })
  return { motion, AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</> }
})

function renderGaleria(onChange = vi.fn()) {
  render(<div><BasemapGaleria basemapId="calles" onChange={onChange} /><button>fuera</button></div>)
  return onChange
}

describe('BasemapGaleria', () => {
  test('el botón anuncia el mapa base actual y si el selector está abierto', async () => {
    renderGaleria()
    const boton = screen.getByRole('button', { name: /Mapa base: Calles/ })
    expect(boton).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(boton)
    expect(boton).toHaveAttribute('aria-expanded', 'true')
  })

  test('marca la opción actual y elegir otra la aplica y cierra el selector', async () => {
    const onChange = renderGaleria()
    await userEvent.click(screen.getByRole('button', { name: /Mapa base/ }))
    expect(screen.getByRole('button', { name: 'Calles' })).toHaveAttribute('aria-current', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Satélite' }))
    expect(onChange).toHaveBeenCalledWith('satelite')
    expect(screen.queryByRole('button', { name: 'Satélite' })).not.toBeInTheDocument()
  })

  test('Escape cierra el selector', async () => {
    renderGaleria()
    await userEvent.click(screen.getByRole('button', { name: /Mapa base/ }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('button', { name: 'Satélite' })).not.toBeInTheDocument()
  })

  test('tocar fuera lo cierra, también con un toque (pointerdown)', async () => {
    renderGaleria()
    await userEvent.click(screen.getByRole('button', { name: /Mapa base/ }))
    fireEvent.pointerDown(screen.getByRole('button', { name: 'fuera' }))
    expect(screen.queryByRole('button', { name: 'Satélite' })).not.toBeInTheDocument()
  })
})
