import { describe, it, expect } from 'vitest'
import { teselaFraccionaria, teselasAlrededor } from '@/lib/geovisores/teselas'

describe('teselas', () => {
  it('el origen (0,0) cae en el centro de la rejilla del zoom 1', () => {
    const { x, y } = teselaFraccionaria(0, 0, 1)
    expect(x).toBeCloseTo(1)
    expect(y).toBeCloseTo(1)
  })

  it('la coordenada queda en el centro del recuadro', () => {
    const lat = 5.55, lng = -76.6, zoom = 8
    const ts = teselasAlrededor(lat, lng, zoom, 320, 256)
    const { x, y } = teselaFraccionaria(lat, lng, zoom)
    const t = ts.find((e) => e.url.endsWith(`/${zoom}/${Math.floor(x)}/${Math.floor(y)}.png`))!
    const px = t.izquierdaPx + (x - Math.floor(x)) * 256
    const py = t.arribaPx + (y - Math.floor(y)) * 256
    expect(px).toBeCloseTo(160)
    expect(py).toBeCloseTo(128)
  })

  it('no pide teselas fuera del mundo en el borde norte', () => {
    const ts = teselasAlrededor(85, 0, 3, 300, 250)
    expect(ts.every((t) => !t.url.includes('/-1.png'))).toBe(true)
  })
})
