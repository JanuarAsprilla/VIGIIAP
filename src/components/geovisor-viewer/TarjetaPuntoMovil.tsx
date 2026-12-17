import { useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useAislarEventosDelMapa } from '@/hooks/useAislarEventosDelMapa'

/** En pantallas pequeñas el popup de Leaflet queda bajo los controles flotantes: la consulta se muestra en una tarjeta inferior dentro del mapa. */
export default function TarjetaPuntoMovil({ contenedor, onCerrar, children }: {
  contenedor: HTMLElement
  onCerrar: () => void
  children: ReactNode
}) {
  const raiz = useRef<HTMLDivElement>(null)
  useAislarEventosDelMapa(raiz)

  return createPortal(
    <div ref={raiz} role="dialog" aria-label="Información del punto"
      className="absolute inset-x-2 bottom-2 z-[1100] max-h-[48%] overflow-y-auto rounded-2xl border border-border bg-bg p-3 pr-11 shadow-xl">
      <button type="button" onClick={onCerrar} aria-label="Cerrar información del punto"
        className="absolute top-0.5 right-0.5 grid place-items-center w-11 h-11 text-text-muted hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-700">
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
      {children}
    </div>,
    contenedor,
  )
}
