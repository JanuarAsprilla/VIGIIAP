import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, ChevronLeft, ChevronRight, Play } from 'lucide-react'
import Thumbnail from '@/components/ui/Thumbnail'
import { isTrustedUrl } from '@/lib/trustedUrl'
import type { FichaPunto, MedioFicha } from '@/types'

/** Solo medios ya procesados y con URL de origen confiable -- el visor
 *  público nunca debe intentar mostrar un video todavía "procesando" (no
 *  tiene archivo real detrás) ni una URL que no venga de este backend/CDN.
 *  Valida `url` Y `miniaturaUrl` por separado -- el render usa miniaturaUrl
 *  como preferencia (Thumbnail, poster de video) así que validar solo `url`
 *  dejaba pasar un miniaturaUrl de origen no confiable sin filtrar. */
function medioVisible(m: MedioFicha): m is MedioFicha & { url: string } {
  return m.estado === 'listo' && !!m.url && isTrustedUrl(m.url)
    && (!m.miniaturaUrl || isTrustedUrl(m.miniaturaUrl))
}

const BOTON_NAV = `absolute top-1/2 -translate-y-1/2 flex items-center justify-center w-11 h-11 md:w-9 md:h-9 rounded-full
  bg-black/55 text-white backdrop-blur-sm transition-opacity hover:bg-black/70
  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`

function sinMovimiento(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/** Carrusel de fotos y videos: desliza con el dedo (scroll-snap) y con botones; solo la primera foto carga con prioridad. */
function CarruselMedios({ medios, fotos, onAmpliar }: {
  medios: (MedioFicha & { url: string })[]
  fotos: MedioFicha[]
  onAmpliar: (indiceFoto: number) => void
}) {
  const pista = useRef<HTMLDivElement>(null)
  const [actual, setActual] = useState(0)

  const irA = (indice: number) => {
    const el = pista.current
    if (!el) return
    el.scrollTo?.({ left: indice * el.clientWidth, behavior: sinMovimiento() ? 'auto' : 'smooth' })
    setActual(indice)
  }
  const alDeslizar = () => {
    const el = pista.current
    if (el && el.clientWidth > 0) setActual(Math.round(el.scrollLeft / el.clientWidth))
  }

  return (
    <div className="relative rounded-xl overflow-hidden bg-bg-alt" role="group" aria-roledescription="carrusel" aria-label="Fotos y videos del punto">
      <div ref={pista} onScroll={alDeslizar}
        className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {medios.map((medio) => {
          const indiceFoto = fotos.findIndex((f) => f.id === medio.id)
          return (
            <div key={medio.id} className="snap-center shrink-0 w-full aspect-[4/3] bg-black">
              {medio.tipo === 'video' ? (
                <div className="relative w-full h-full">
                  <video controls preload="none" poster={medio.miniaturaUrl ?? undefined} className="w-full h-full object-contain">
                    <source src={medio.url} />
                  </video>
                  <Play className="absolute top-2 left-2 w-4 h-4 text-white/80 pointer-events-none" aria-hidden="true" />
                </div>
              ) : (
                <button type="button" onClick={() => onAmpliar(indiceFoto)} aria-label={`Ampliar foto ${indiceFoto + 1}`}
                  className="block w-full h-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700">
                  <Thumbnail src={medio.miniaturaUrl ?? medio.url} alt={medio.leyenda ?? ''} objectFit="cover" className="w-full h-full" />
                </button>
              )}
            </div>
          )
        })}
      </div>

      {medios.length > 1 && (
        <>
          {actual > 0 && (
            <button type="button" onClick={() => irA(actual - 1)} aria-label="Ver el anterior" className={`${BOTON_NAV} left-2`}>
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
          {actual < medios.length - 1 && (
            <button type="button" onClick={() => irA(actual + 1)} aria-label="Ver el siguiente" className={`${BOTON_NAV} right-2`}>
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
          <p className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/55 text-white text-[0.65rem] font-semibold backdrop-blur-sm" aria-live="polite">
            {actual + 1} / {medios.length}
          </p>
        </>
      )}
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
 * Drawer lateral (desktop) / hoja inferior (móvil) con el contenido completo
 * de una ficha: carrusel de fotos y videos, descripción y créditos. Vive
 * fuera de <MapContainer> en GeovisorViewer.tsx: un popup de Leaflet es
 * demasiado angosto para una galería real.
 */
export default function FichaPuntoPanel({ ficha, onClose }: {
  ficha: FichaPunto | null
  onClose: () => void
}) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const botonCerrar = useRef<HTMLButtonElement>(null)

  const medios = (ficha?.medios ?? []).filter(medioVisible).sort((a, b) => a.orden - b.orden)
  const fotos = medios.filter((m) => m.tipo === 'imagen')
  const hayLightbox = lightboxIdx !== null && !!fotos[lightboxIdx]

  useEffect(() => {
    if (!ficha) return
    botonCerrar.current?.focus()
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape' && !hayLightbox) onClose() }
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [ficha, hayLightbox, onClose])

  return (
    <AnimatePresence onExitComplete={() => setLightboxIdx(null)}>
      {ficha && (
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
            className="absolute inset-x-0 bottom-0 z-[1300] max-h-[80vh] rounded-t-2xl
              sm:inset-y-0 sm:right-0 sm:left-auto sm:bottom-auto sm:top-0 sm:max-h-full sm:h-full sm:w-full sm:max-w-md sm:rounded-none
              bg-[var(--card-bg)] shadow-2xl flex flex-col overflow-hidden"
            role="dialog" aria-label={ficha.titulo ?? 'Ficha del punto'}
          >
            <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-border shrink-0">
              <h2 className="text-base font-bold text-text leading-snug">{ficha.titulo || 'Ficha del punto'}</h2>
              <button ref={botonCerrar} type="button" onClick={onClose} aria-label="Cerrar ficha"
                className="flex items-center justify-center w-11 h-11 md:w-9 md:h-9 -mr-2 -mt-1.5 text-text-muted hover:text-text rounded-lg hover:bg-bg-alt transition-colors shrink-0
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {medios.length > 0 && <CarruselMedios medios={medios} fotos={fotos} onAmpliar={setLightboxIdx} />}

              {ficha.descripcion && (
                // Texto plano tal como lo escribió el administrador -- nunca HTML,
                // whitespace-pre-line solo respeta los saltos de línea.
                <p className="text-sm text-text leading-relaxed whitespace-pre-line">{ficha.descripcion}</p>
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

          {hayLightbox && (
            <Lightbox fotos={fotos} indice={lightboxIdx!} onCambiar={setLightboxIdx} onCerrar={() => setLightboxIdx(null)} />
          )}
        </>
      )}
    </AnimatePresence>
  )
}
