import { teselasAlrededor } from '@/lib/geovisores/teselas'

const ANCHO = 360
const ALTO = 288
const ZOOM_MIN = 5
const ZOOM_MAX = 9

/** Recuadro de mapa real (teselas OSM) centrado donde abre el geovisor; sustituye al degradado cuando no hay miniatura. */
export default function VistaPreviaMapa({ lat, lng, zoom, className }: { lat: number; lng: number; zoom: number; className?: string }) {
  const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom))
  return (
    <div className={`overflow-hidden bg-bg-alt ${className ?? ''}`} aria-hidden="true">
      <div className="absolute left-1/2 top-1/2" style={{ width: ANCHO, height: ALTO, transform: 'translate(-50%, -50%)' }}>
        {teselasAlrededor(lat, lng, z, ANCHO, ALTO).map((t) => (
          <img key={t.url} src={t.url} alt="" width={256} height={256} loading="lazy" decoding="async" draggable={false}
            className="absolute max-w-none select-none" style={{ left: t.izquierdaPx, top: t.arribaPx }} />
        ))}
      </div>
    </div>
  )
}
