import { describe, it, expect } from 'vitest'
import { detalleDeFeature } from '@/lib/geovisores/puntoDetalle'
import type { CapaGeoserver, PresentacionGeovisor, FichaPunto } from '@/types'

const capa = { id: 'ws:camaras', nombre: 'ws:camaras', titulo: 'Cámaras trampa', tipo: 'vectorial' } as CapaGeoserver
const presentacion: PresentacionGeovisor = { mostrarMetricas: false, mostrarImagenes: false, camposPopup: [] }
const feat = (properties: Record<string, unknown>, extra: object = {}) =>
  ({ type: 'Feature', id: 'f1', geometry: { type: 'Point', coordinates: [-76, 5] }, properties, ...extra }) as GeoJSON.Feature

describe('detalleDeFeature', () => {
  it('usa el campo nombre como título y descripción como texto breve, sin repetirlos en los atributos', () => {
    const d = detalleDeFeature(feat({ Nombre: 'Estación 3', descripcion: 'Cámara junto al río', altitud: 120 }), capa, '#123456', presentacion)
    expect(d.titulo).toBe('Estación 3')
    expect(d.descripcion).toBe('Cámara junto al río')
    expect(d.atributos).toEqual([{ alias: 'altitud', valor: '120' }])
    expect(d.capaNombre).toBe('Cámaras trampa')
  })

  it('sin campos conocidos, el título es el nombre de la capa y los atributos son todos los no técnicos', () => {
    const d = detalleDeFeature(feat({ codigo: 'A-1', shape_area: 9, fid_x: 1, vacio: null }), capa, '#000', presentacion)
    expect(d.titulo).toBe('Cámaras trampa')
    expect(d.atributos).toEqual([{ alias: 'codigo', valor: 'A-1' }])
  })

  it('con campos de popup configurados respeta alias y orden', () => {
    const p = { ...presentacion, camposPopup: [{ campo: 'altitud', alias: 'Altitud (m)' }] }
    const d = detalleDeFeature(feat({ altitud: 120, otro: 'x' }), capa, '#000', p)
    expect(d.atributos).toEqual([{ alias: 'Altitud (m)', valor: '120' }])
  })

  it('una ficha curada manda: título, descripción y solo medios listos y de origen confiable', () => {
    const ficha: FichaPunto = { id: 'fi1', titulo: 'Jaguar', descripcion: 'Registro de 2024', medios: [
      { id: 'm2', tipo: 'video', estado: 'listo', url: '/uploads/v.mp4', miniaturaUrl: '/uploads/v.jpg', ancho: null, alto: null, duracionS: 5, leyenda: null, creditos: null, orden: 2 },
      { id: 'm1', tipo: 'imagen', estado: 'listo', url: '/uploads/a.jpg', miniaturaUrl: null, ancho: null, alto: null, duracionS: null, leyenda: null, creditos: null, orden: 1 },
      { id: 'm3', tipo: 'video', estado: 'procesando', url: null, miniaturaUrl: null, ancho: null, alto: null, duracionS: null, leyenda: null, creditos: null, orden: 3 },
    ] }
    const d = detalleDeFeature(feat({ nombre: 'otro' }, { ficha }), capa, '#000', presentacion)
    expect(d.titulo).toBe('Jaguar')
    expect(d.descripcion).toBe('Registro de 2024')
    expect(d.ficha).toBe(ficha)
    expect(d.medios.map((m) => m.id)).toEqual(['m1', 'm2'])
  })

  it('la imagen de un campo configurado entra como medio; una URL no confiable no', () => {
    const p = { ...presentacion, mostrarImagenes: true, campoImagenUrl: 'foto' }
    const buena = detalleDeFeature(feat({ foto: '/uploads/x.jpg' }), capa, '#000', p)
    expect(buena.medios).toHaveLength(1)
    const mala = detalleDeFeature(feat({ foto: 'https://sitio-ajeno.example/x.jpg' }), capa, '#000', p)
    expect(mala.medios).toHaveLength(0)
  })

  it('recorta descripciones muy largas solo para la vista breve', () => {
    const d = detalleDeFeature(feat({ descripcion: 'a'.repeat(500) }), capa, '#000', presentacion)
    expect(d.descripcion.length).toBe(500)
  })
})
