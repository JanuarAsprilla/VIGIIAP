import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, ChevronLeft, ChevronRight, Play } from 'lucide-react'
import type { MedioVisible, PuntoDetalle } from '@/lib/geovisores/puntoDetalle'
import Thumbnail from '@/components/ui/Thumbnail'
import type { MedioFicha } from '@/types'

const MAX_TESELAS = 5

/** Posición de cada tesela en una rejilla de 4×2: la primera es grande y el resto la rodea; con más de 5 la última dice cuántas faltan. */
function claseTesela(i: number, total: number): string {
  if (total === 1) return 'col-span-4 row-span-2'
  if (i === 0) return 'col-span-2 row-span-2'
  if (total === 2) return 'col-span-2 row-span-2'
  if (total === 3) return 'col-span-2 row-span-1'
  if (total === 4) return i === 1 ? 'col-span-2 row-span-1' : 'col-span-1 row-span-1'
  return 'col-span-1 row-span-1'
}

/** Collage de fotos y videos: una tesela principal grande y las demás alrededor; tocar una foto la amplía y un video lo reproduce. */
function CollageMedios({ medios, fotos, onAmpliar, onReproducir }: {
  medios: MedioVisible[]
  fotos: MedioFicha[]
  onAmpliar: (indiceFoto: number) => void
  onReproducir: (medio: MedioVisible) => void
}) {
  const visibles = medios.slice(0, MAX_TESELAS)
  const restantes = medios.length - visibles.length

  return (
    <div role="group" aria-label="Fotos y videos del punto"
      className="grid grid-cols-4 grid-rows-2 gap-1 aspect-[4/3] rounded-xl overflow-hidden bg-bg-alt">
      {visibles.map((medio, i) => {
        const indiceFoto = fotos.findIndex((f) => f.id === medio.id)
        const esVideo = medio.tipo === 'video'
        const etiqueta = esVideo ? `Reproducir video ${medios.filter((m) => m.tipo === 'video').indexOf(medio) + 1}` : `Ampliar foto ${indiceFoto + 1}`
        const ultimaConMas = i === visibles.length - 1 && restantes > 0
        return (
          <button key={medio.id} type="button" aria-label={etiqueta}
            onClick={() => (esVideo ? onReproducir(medio) : onAmpliar(indiceFoto))}
            className={`relative block min-h-0 overflow-hidden bg-black group focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700 ${claseTesela(i, visibles.length)}`}>
            {medio.miniaturaUrl || !esVideo ? (
              <Thumbnail src={medio.miniaturaUrl ?? medio.url} alt={medio.leyenda ?? ''} objectFit="cover"
                className="w-full h-full group-hover:scale-105 transition-transform duration-300" />
            ) : (
              <div className="w-full h-full bg-black" />
            )}
            {esVideo && (
              <span className="absolute inset-0 grid place-items-center bg-black/25">
                <span className="grid place-items-center w-11 h-11 rounded-full bg-black/60 text-white backdrop-blur-sm">
                  <Play className="w-5 h-5 ml-0.5" aria-hidden="true" />
                </span>
              </span>
            )}
            {ultimaConMas && (
              <span className="absolute inset-0 grid place-items-center bg-black/60 text-white text-lg font-bold">+{restantes}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function VisorVideo({ medio, onCerrar }: { medio: MedioVisible; onCerrar: () => void }) {
  const cerrar = useRef<HTMLButtonElement>(null)
  useEffect(() => { cerrar.current?.focus() }, [])
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onCerrar() } }
    document.addEventListener('keydown', alTeclear, true)
    return () => document.removeEventListener('keydown', alTeclear, true)
  }, [onCerrar])

  return (
    <div className="fixed inset-0 z-[1400] bg-black/90 flex items-center justify-center p-4" role="dialog" aria-modal="true"
      aria-label="Video del punto" onClick={onCerrar}>
      <button ref={cerrar} type="button" onClick={onCerrar} aria-label="Cerrar video"
        className="absolute top-4 right-4 flex items-center justify-center w-11 h-11 text-white/80 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-white">
        <X className="w-6 h-6" />
      </button>
      <figure className="max-w-full max-h-full flex flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <video controls autoPlay playsInline poster={medio.miniaturaUrl ?? undefined} className="max-w-full max-h-[80vh] bg-black">
          <source src={medio.url} />
        </video>
        {(medio.leyenda || medio.creditos) && (
          <figcaption className="text-xs text-white/80 text-center max-w-prose">
            {medio.leyenda}{medio.leyenda && medio.creditos ? ' — ' : ''}{medio.creditos}
          </figcaption>
        )}
      </figure>
    </div>
  )
}

function Lightbox({ fotos, indice, onCambiar, onCerrar }: {
  fotos: (MedioFicha & { url: string })[]
  indice: number
  onCambiar: (indice: number) => void
  onCerrar: () => void
}) {
  const cerrar = useRef<HTMLButtonElement>(null)
  const foto = fotos[indice]

  useEffect(() => { cerrar.current?.focus() }, [])
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onCerrar() }
      if (e.key === 'ArrowLeft' && indice > 0) onCambiar(indice - 1)
      if (e.key === 'ArrowRight' && indice < fotos.length - 1) onCambiar(indice + 1)
    }
    document.addEventListener('keydown', alTeclear, true)
    return () => document.removeEventListener('keydown', alTeclear, true)
  }, [indice, fotos.length, onCambiar, onCerrar])

  return (
    <div className="fixed inset-0 z-[1400] bg-black/90 flex items-center justify-center p-4" role="dialog" aria-modal="true"
      aria-label={`Foto ${indice + 1} de ${fotos.length}`} onClick={onCerrar}>
      <button ref={cerrar} type="button" onClick={onCerrar} aria-label="Cerrar imagen ampliada"
        className="absolute top-4 right-4 flex items-center justify-center w-11 h-11 text-white/80 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-white">
        <X className="w-6 h-6" />
      </button>
      {indice > 0 && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onCambiar(indice - 1) }}
          aria-label="Foto anterior" className="absolute left-2 sm:left-4 flex items-center justify-center w-11 h-11 text-white/80 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-white">
          <ChevronLeft className="w-8 h-8" />
        </button>
      )}
      <figure className="max-w-full max-h-full flex flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <img src={foto.url} alt={foto.leyenda ?? ''} decoding="async" className="max-w-full max-h-[80vh] object-contain" />
        {(foto.leyenda || foto.creditos) && (
          <figcaption className="text-xs text-white/80 text-center max-w-prose">
            {foto.leyenda}{foto.leyenda && foto.creditos ? ' — ' : ''}{foto.creditos}
          </figcaption>
        )}
      </figure>
      {indice < fotos.length - 1 && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onCambiar(indice + 1) }}
          aria-label="Foto siguiente" className="absolute right-2 sm:right-4 flex items-center justify-center w-11 h-11 text-white/80 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-white">
          <ChevronRight className="w-8 h-8" />
        </button>
      )}
    </div>
  )
}

/**
 * Panel lateral derecho (desktop) / hoja inferior (móvil) con todo lo de un
 * punto: collage de fotos y videos, descripción íntegra, datos de la capa y
 * créditos. Vive fuera de <MapContainer>: un popup de Leaflet es demasiado
 * angosto para esto.
 */
/** «n_registro» → «N registro»: solo el texto que se ve, el dato sigue siendo el mismo. */
function etiquetaLegible(alias: string): string {
  const t = alias.replace(/_+/g, ' ').trim()
  return t ? t[0].toUpperCase() + t.slice(1) : alias
}

export default function FichaPuntoPanel({ detalle, onClose }: {
  detalle: PuntoDetalle | null
  onClose: () => void
}) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const [video, setVideo] = useState<MedioVisible | null>(null)
  const botonCerrar = useRef<HTMLButtonElement>(null)

  const medios = detalle?.medios ?? []
  const fotos = medios.filter((m) => m.tipo === 'imagen')
  const hayVisorAbierto = (lightboxIdx !== null && !!fotos[lightboxIdx]) || !!video

  useEffect(() => {
    if (!detalle) return
    botonCerrar.current?.focus()
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape' && !hayVisorAbierto) onClose() }
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [detalle, hayVisorAbierto, onClose])

  return (
    <AnimatePresence onExitComplete={() => { setLightboxIdx(null); setVideo(null) }}>
      {detalle && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 z-[1200] bg-black/30 sm:hidden"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'tween', duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 bottom-0 z-[1300] max-h-[85vh] rounded-t-2xl
              sm:inset-y-0 sm:right-0 sm:left-auto sm:bottom-auto sm:top-0 sm:max-h-full sm:h-full sm:w-full sm:max-w-md sm:rounded-none
              bg-bg shadow-2xl flex flex-col overflow-hidden"
            role="dialog" aria-label={detalle.titulo}
          >
            <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-border shrink-0">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-wide text-text-muted">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ background: detalle.color }} aria-hidden="true" />
                  <span className="truncate">{detalle.capaNombre}</span>
                </p>
                <h2 className="text-base font-bold text-text leading-snug mt-0.5">{detalle.titulo}</h2>
              </div>
              <button ref={botonCerrar} type="button" onClick={onClose} aria-label="Cerrar ficha"
                className="flex items-center justify-center w-11 h-11 md:w-9 md:h-9 -mr-2 -mt-1.5 text-text-muted hover:text-text rounded-lg hover:bg-bg-alt transition-colors shrink-0
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {medios.length > 0 && <CollageMedios medios={medios} fotos={fotos} onAmpliar={setLightboxIdx} onReproducir={setVideo} />}

              {detalle.metrica && <p className="text-sm font-bold text-(--hero-eyebrow-text)">{detalle.metrica}</p>}

              {detalle.descripcion && (
                // Texto plano tal como llegó -- nunca HTML; whitespace-pre-line solo respeta los saltos de línea.
                <p className="text-sm text-text leading-relaxed whitespace-pre-line">{detalle.descripcion}</p>
              )}

              {detalle.atributos.length > 0 && (
                <section aria-label="Datos de la capa" className="space-y-1.5">
                  <h3 className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted">Datos</h3>
                  <dl className="rounded-xl border border-border divide-y divide-border/60 text-xs">
                    {detalle.atributos.map(({ alias, valor }) => (
                      <div key={alias} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 px-3 py-2">
                        <dt className="text-text-muted break-words">{etiquetaLegible(alias)}</dt>
                        <dd className="text-text font-medium break-words">{valor}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {medios.some((m) => m.creditos) && (
                <div className="pt-2 border-t border-border space-y-0.5">
                  {medios.filter((m) => m.creditos).map((m) => (
                    <p key={m.id} className="text-[0.65rem] text-text-muted">{m.leyenda ? `${m.leyenda} — ` : ''}{m.creditos}</p>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {lightboxIdx !== null && !!fotos[lightboxIdx] && (
            <Lightbox fotos={fotos as MedioVisible[]} indice={lightboxIdx} onCambiar={setLightboxIdx} onCerrar={() => setLightboxIdx(null)} />
          )}
          {video && <VisorVideo medio={video} onCerrar={() => setVideo(null)} />}
        </>
      )}
    </AnimatePresence>
  )
}
