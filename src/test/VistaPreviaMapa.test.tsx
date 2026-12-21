import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import VistaPreviaMapa from '@/components/geovisor-viewer/VistaPreviaMapa'

describe('VistaPreviaMapa', () => {
  it('pinta teselas reales del zoom pedido, perezosas y sin texto alternativo ruidoso', () => {
    const { container } = render(<VistaPreviaMapa lat={5.55} lng={-76.6} zoom={8} />)
    const imgs = [...container.querySelectorAll('img')]
    expect(imgs.length).toBe(9)
    expect(imgs.every((i) => i.getAttribute('src')!.startsWith('https://tile.openstreetmap.org/8/'))).toBe(true)
    expect(imgs.every((i) => i.getAttribute('loading') === 'lazy' && i.alt === '')).toBe(true)
  })

  it('limita el zoom para que la vista previa siempre sea reconocible', () => {
    const { container } = render(<VistaPreviaMapa lat={5.55} lng={-76.6} zoom={17} />)
    expect(container.querySelector('img')!.getAttribute('src')).toContain('/9/')
  })
})
