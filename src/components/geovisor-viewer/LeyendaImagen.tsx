import { useState } from 'react'
import { ImageOff } from 'lucide-react'

/** Imagen de leyenda de GeoServer; si no carga, lo dice en vez de dejar un ícono de imagen rota. */
export default function LeyendaImagen({ src, nombre }: { src: string; nombre: string }) {
  const [falla, setFalla] = useState(false)
  if (falla) {
    return (
      <p role="status" className="flex items-center gap-2 text-xs text-text-muted">
        <ImageOff className="w-4 h-4 shrink-0" aria-hidden="true" />
        La leyenda de esta capa no está disponible por ahora.
      </p>
    )
  }
  return (
    <img src={src} alt={`Leyenda de ${nombre}`} crossOrigin="use-credentials" loading="lazy" onError={() => setFalla(true)}
      className="max-w-full rounded border border-border/50 bg-white" />
  )
}
