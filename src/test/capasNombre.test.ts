import { describe, it, expect } from 'vitest'
import { nombreCapa } from '@/lib/geovisores/capas'

describe('nombreCapa', () => {
  it('usa el título de GeoServer cuando existe', () => {
    expect(nombreCapa({ nombre: 'ws:x_1', titulo: '  Aptitud forestal ' })).toBe('Aptitud forestal')
  })

  it('también limpia un título que es el nombre técnico repetido', () => {
    expect(nombreCapa({ nombre: 'ws:x', titulo: 'Deforestacion_2014_2025' })).toBe('Deforestacion 2014 2025')
    expect(nombreCapa({ nombre: 'ws:x', titulo: 'Zonas de reserva' })).toBe('Zonas de reserva')
  })

  it('vuelve legible un nombre técnico sin título', () => {
    expect(nombreCapa({ nombre: 'AptitudForestal_UPRA_2014_100k' })).toBe('Aptitud Forestal UPRA 2014')
  })

  it('quita el espacio de trabajo y cambia guiones por espacios', () => {
    expect(nombreCapa({ nombre: 'iiap:cobertura-tierra_2018' })).toBe('Cobertura tierra 2018')
  })

  it('no rompe siglas ni nombres ya legibles', () => {
    expect(nombreCapa({ nombre: 'Municipios' })).toBe('Municipios')
    expect(nombreCapa({ nombre: 'RUNAP' })).toBe('RUNAP')
  })

  it('devuelve el nombre original si la limpieza lo dejara vacío', () => {
    expect(nombreCapa({ nombre: '100k' })).toBe('100k')
  })
})
