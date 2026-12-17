import { Loader2, ImageOff, Image, Video, Play, ChevronRight } from 'lucide-react'
import Thumbnail from '@/components/ui/Thumbnail'
import { detalleDeFeature, type PuntoDetalle } from '@/lib/geovisores/puntoDetalle'
import { nombreCapa } from '@/lib/geovisores/capas'
import type { CapaGeoserver, PresentacionGeovisor } from '@/types'

export interface ResultadoCapaClick {
  capa: CapaGeoserver
  color: string
  features: GeoJSON.Feature[]
  error?: string
}

const MAX_FEATURES_POR_CAPA = 3
const MAX_ATRIBUTOS_EN_POPUP = 3

/** Tarjeta breve de un punto: imagen, título, descripción corta y «Ver más información», que abre todo en el panel lateral. */
function TarjetaPunto({ detalle, onVerDetalle }: { detalle: PuntoDetalle; onVerDetalle: (detalle: PuntoDetalle) => void }) {
  const portada = detalle.medios.find((m) => m.tipo === 'imagen' || m.miniaturaUrl) ?? null
  const nFotos = detalle.medios.filter((m) => m.tipo === 'imagen').length
  const nVideos = detalle.medios.filter((m) => m.tipo === 'video').length
  const tituloPropio = detalle.titulo !== detalle.capaNombre
  const atributosBreves = detalle.descripcion ? [] : detalle.atributos.slice(0, MAX_ATRIBUTOS_EN_POPUP)
  const hayMas = !!detalle.ficha || detalle.medios.length > 0 || !!detalle.descripcion || !!detalle.metrica
    || detalle.atributos.length > MAX_ATRIBUTOS_EN_POPUP

  return (
    <div className="space-y-1.5">
      {portada ? (
        <div className="relative">
          <Thumbnail src={portada.miniaturaUrl ?? portada.url} alt={detalle.titulo} objectFit="cover" className="w-full h-24 rounded-lg" />
          {portada.tipo === 'video' && (
            <span className="absolute inset-0 grid place-items-center pointer-events-none" aria-hidden="true">
              <span className="grid place-items-center w-8 h-8 rounded-full bg-black/60 text-white"><Play className="w-4 h-4 ml-0.5" /></span>
            </span>
          )}
        </div>
      ) : detalle.ficha ? (
        <div className="w-full h-16 rounded-lg bg-bg-alt flex items-center justify-center text-text-muted/50">
          <ImageOff className="w-4 h-4" aria-hidden="true" />
        </div>
      ) : null}

      {tituloPropio && <p className="text-xs font-bold text-text">{detalle.titulo}</p>}
      {detalle.metrica && <p className="text-[0.65rem] font-bold text-(--hero-eyebrow-text)">{detalle.metrica}</p>}
      {detalle.descripcion && <p className="text-xs text-text-muted leading-relaxed line-clamp-2">{detalle.descripcion}</p>}

      {atributosBreves.length > 0 ? (
        <dl className="text-xs space-y-0.5">
          {atributosBreves.map(({ alias, valor }) => (
            <div key={alias} className="flex gap-2">
              <dt className="text-text-muted shrink-0">{alias}:</dt>
              <dd className="text-text font-medium truncate">{valor}</dd>
            </div>
          ))}
        </dl>
      ) : !detalle.descripcion && !detalle.ficha && !detalle.metrica && detalle.medios.length === 0 && !tituloPropio ? (
        <p className="text-xs text-text-muted italic">Sin atributos para mostrar</p>
      ) : null}

      {(hayMas || nFotos + nVideos > 0) && (
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2.5 text-[0.65rem] text-text-muted">
            {nFotos > 0 && <span className="inline-flex items-center gap-1"><Image className="w-3 h-3" aria-hidden="true" />{nFotos}</span>}
            {nVideos > 0 && <span className="inline-flex items-center gap-1"><Video className="w-3 h-3" aria-hidden="true" />{nVideos}</span>}
          </div>
          {hayMas && (
            <button type="button" onClick={() => onVerDetalle(detalle)}
              className="inline-flex items-center gap-1 min-h-8 text-[0.7rem] font-semibold text-(--hero-eyebrow-text) hover:underline underline-offset-2">
              Ver más información <ChevronRight className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default function PopupCapaContenido({ resultados, cargando, presentacion, onVerDetalle }: {
  resultados: ResultadoCapaClick[] | null
  cargando: boolean
  presentacion: PresentacionGeovisor
  onVerDetalle: (detalle: PuntoDetalle) => void
}) {
  if (cargando) {
    return (
      <div className="flex items-center gap-2 py-2 text-xs text-text-muted">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        Consultando…
      </div>
    )
  }

  const fallidas = (resultados ?? []).filter((r) => r.error)
  const sinDatos = !resultados || resultados.every((r) => r.features.length === 0)

  if (sinDatos && fallidas.length > 0 && fallidas.length === resultados?.length) {
    return (
      <p role="alert" className="text-xs text-red-dark py-1">
        No se pudo consultar este punto. Revisa tu conexión e inténtalo de nuevo.
      </p>
    )
  }

  if (sinDatos) {
    return (
      <div className="space-y-1.5 py-1">
        <p className="text-xs text-text-muted">Sin datos en este punto.</p>
        <AvisoCapasFallidas fallidas={fallidas} />
      </div>
    )
  }

  return (
    <div className="space-y-3 max-h-72 overflow-y-auto">
      {resultados.filter((r) => r.features.length > 0).map((resultado) => (
        <div key={resultado.capa.id} className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-text">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: resultado.color }} aria-hidden="true" />
            {nombreCapa(resultado.capa)}
          </p>
          <div className="space-y-2 pl-3.5 border-l-2" style={{ borderColor: `${resultado.color}40` }}>
            {resultado.features.slice(0, MAX_FEATURES_POR_CAPA).map((feature, i) => (
              <TarjetaPunto key={feature.id ?? i} detalle={detalleDeFeature(feature, resultado.capa, resultado.color, presentacion)} onVerDetalle={onVerDetalle} />
            ))}
            {resultado.features.length > MAX_FEATURES_POR_CAPA && (
              <p className="text-[0.65rem] text-text-muted">
                +{resultado.features.length - MAX_FEATURES_POR_CAPA} más en este punto
              </p>
            )}
          </div>
        </div>
      ))}
      <AvisoCapasFallidas fallidas={fallidas} />
    </div>
  )
}

/** Una capa que falla no debe pasar por "sin datos": el usuario creería que ahí no hay nada. */
function AvisoCapasFallidas({ fallidas }: { fallidas: ResultadoCapaClick[] }) {
  if (fallidas.length === 0) return null
  return (
    <p role="alert" className="text-[0.7rem] text-red-dark">
      No se pudo consultar: {fallidas.map((r) => nombreCapa(r.capa)).join(', ')}.
    </p>
  )
}
