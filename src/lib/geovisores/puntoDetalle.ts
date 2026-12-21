import { metricaDeGeometria } from '@/lib/geo/areaUtils'
import { isTrustedUrl } from '@/lib/trustedUrl'
import { nombreCapa } from './capas'
import type { CapaGeoserver, FeatureConFicha, FichaPunto, MedioFicha, PresentacionGeovisor } from '@/types'

export type MedioVisible = MedioFicha & { url: string }

export interface PuntoDetalle {
  clave: string
  capaNombre: string
  color: string
  titulo: string
  descripcion: string
  ficha: FichaPunto | null
  medios: MedioVisible[]
  atributos: { alias: string; valor: string }[]
  metrica: string | null
}

const CLAVES_TECNICAS = /^(shape_|fid_|objectid|the_geom|geom)/i
const CAMPOS_TITULO = ['nombre', 'name', 'titulo', 'title', 'etiqueta', 'label']
const CAMPOS_DESCRIPCION = ['descripcion', 'description', 'observaciones', 'observacion', 'detalle', 'notas', 'comentarios']

/** Solo medios ya procesados y de origen confiable: nunca un video "procesando" ni una URL ajena a este backend/CDN. */
export function medioVisible(m: MedioFicha): m is MedioVisible {
  return m.estado === 'listo' && !!m.url && isTrustedUrl(m.url) && (!m.miniaturaUrl || isTrustedUrl(m.miniaturaUrl))
}

function claveDe(props: Record<string, unknown>, candidatas: string[]): string | null {
  for (const c of candidatas) {
    const k = Object.keys(props).find((p) => p.toLowerCase() === c)
    const v = k ? props[k] : null
    if (k && typeof v === 'string' && v.trim()) return k
  }
  return null
}

/** Convierte cualquier feature (con ficha curada o con atributos crudos) en lo que el popup y el panel lateral necesitan. */
export function detalleDeFeature(
  feature: GeoJSON.Feature, capa: CapaGeoserver, color: string, presentacion: PresentacionGeovisor,
): PuntoDetalle {
  const props = (feature.properties ?? {}) as Record<string, unknown>
  const ficha = (feature as FeatureConFicha).ficha ?? null
  const capaNombreLegible = nombreCapa(capa)

  const kTitulo = claveDe(props, CAMPOS_TITULO)
  const kDescripcion = claveDe(props, CAMPOS_DESCRIPCION)
  const usadas = new Set<string>([kTitulo, kDescripcion].filter((k): k is string => !!k))

  let atributos: { alias: string; valor: string }[]
  if (presentacion.camposPopup.length > 0) {
    atributos = presentacion.camposPopup
      .filter(({ campo }) => props[campo] !== undefined && props[campo] !== null)
      .map(({ campo, alias }) => ({ alias, valor: String(props[campo]) }))
  } else {
    atributos = Object.entries(props)
      .filter(([k, v]) => v !== null && v !== undefined && String(v).trim() !== '' && !CLAVES_TECNICAS.test(k) && !usadas.has(k))
      .map(([k, v]) => ({ alias: k, valor: String(v) }))
  }

  let medios: MedioVisible[] = ficha ? ficha.medios.filter(medioVisible).sort((a, b) => a.orden - b.orden) : []
  const urlCampo = presentacion.mostrarImagenes && presentacion.campoImagenUrl ? props[presentacion.campoImagenUrl] : null
  if (!ficha && typeof urlCampo === 'string' && isTrustedUrl(urlCampo)) {
    medios = [{ id: 'campo-imagen', tipo: 'imagen', estado: 'listo', url: urlCampo, miniaturaUrl: null, ancho: null, alto: null, duracionS: null, leyenda: null, creditos: null, orden: 0 }]
  }

  return {
    clave: `${capa.id}-${feature.id ?? ficha?.id ?? JSON.stringify(feature.geometry)}`,
    capaNombre: capaNombreLegible,
    color,
    titulo: ficha?.titulo?.trim() || (kTitulo ? String(props[kTitulo]) : capaNombreLegible),
    descripcion: ficha ? ficha.descripcion : (kDescripcion ? String(props[kDescripcion]) : ''),
    ficha,
    medios,
    atributos,
    metrica: presentacion.mostrarMetricas && feature.geometry ? metricaDeGeometria(feature.geometry) : null,
  }
}
