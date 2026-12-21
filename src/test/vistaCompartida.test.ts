import { describe, it, expect } from 'vitest'
import { leerVista, escribirVista } from '@/lib/geovisores/vistaCompartida'

describe('vistaCompartida', () => {
  it('lee centro, zoom, capas y mapa base', () => {
    const v = leerVista(new URLSearchParams('ll=5.69,-76.65&z=9&c=ws:a,ws:b&b=satelite'))
    expect(v).toEqual({ centro: [5.69, -76.65], zoom: 9, capas: ['ws:a', 'ws:b'], basemap: 'satelite' })
  })

  it('ignora valores inválidos o fuera de rango', () => {
    const v = leerVista(new URLSearchParams('ll=999,5&z=abc&c=,,'))
    expect(v).toEqual({ centro: null, zoom: null, capas: [], basemap: null })
  })

  it('escribe la vista sin borrar parámetros ajenos y quita los vacíos', () => {
    const base = new URLSearchParams('otro=1&c=viejo&b=viejo')
    const out = escribirVista(base, { centro: [5.6912345, -76.6], zoom: 9.04, capas: [], basemap: null })
    expect(out.get('otro')).toBe('1')
    expect(out.get('ll')).toBe('5.69123,-76.60000')
    expect(out.get('z')).toBe('9')
    expect(out.has('c')).toBe(false)
    expect(out.has('b')).toBe(false)
  })

  it('lo escrito se lee igual', () => {
    const vista = { centro: [5.5, -76.6] as [number, number], zoom: 10, capas: ['x:y'], basemap: 'calles' }
    expect(leerVista(escribirVista(new URLSearchParams(), vista))).toEqual(vista)
  })
})
