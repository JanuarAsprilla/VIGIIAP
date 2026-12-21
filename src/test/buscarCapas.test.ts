import { describe, it, expect } from 'vitest'
import { buscarCapas } from '@/lib/geovisores/buscarCapas'
import type { TemaCapas } from '@/types'

const temas = [
  { id: 'suelos', nombre: 'Suelos', capas: [
    { id: 'suelos:Humedales_RAMSAR_2024', nombre: 'suelos:Humedales_RAMSAR_2024', tipo: 'vectorial' },
    { id: 'suelos:Uso_del_Suelo_100K', nombre: 'suelos:Uso_del_Suelo_100K', titulo: 'Uso del suelo', tipo: 'vectorial' },
  ] },
  { id: 'zonif', nombre: 'Zonificación', capas: [
    { id: 'zonif:Zonif_Bosques', nombre: 'zonif:Zonif_Bosques', tipo: 'vectorial' },
  ] },
] as unknown as TemaCapas[]

describe('buscarCapas', () => {
  it('encuentra por el nombre legible, sin importar tildes ni mayúsculas', () => {
    expect(buscarCapas(temas, 'HUMEDAL').map((r) => r.capa.id)).toEqual(['suelos:Humedales_RAMSAR_2024'])
    expect(buscarCapas(temas, 'zonificacion').map((r) => r.capa.id)).toEqual(['zonif:Zonif_Bosques'])
  })

  it('encuentra por el nombre del tema y trae ese tema en el resultado', () => {
    const r = buscarCapas(temas, 'suelos')
    expect(r.length).toBe(2)
    expect(r.every((x) => x.temaNombre === 'Suelos' && x.temaId === 'suelos')).toBe(true)
  })

  it('exige todas las palabras y no responde a textos de menos de 2 letras', () => {
    expect(buscarCapas(temas, 'uso suelo').map((r) => r.capa.id)).toEqual(['suelos:Uso_del_Suelo_100K'])
    expect(buscarCapas(temas, 'h')).toEqual([])
    expect(buscarCapas(temas, 'xyz')).toEqual([])
  })
})
