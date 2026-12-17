import { useEffect, useMemo, useState } from 'react'
import { useTheme } from '@/contexts/ThemeContext'
import { useParams, Link, useLocation } from 'react-router-dom'
import { MapContainer, WMSTileLayer, ScaleControl } from 'react-leaflet'
import type { WMSParams } from 'leaflet'
import { motion } from 'framer-motion'
import { Loader2, Lock, ArrowLeft, RotateCw, LogIn } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import 'leaflet-draw/dist/leaflet.draw.css'
import api from '@/lib/api'
import { fadeUp } from '@/lib/animations'
import { getApiErrorMessage, asApiError } from '@/lib/apiError'
import { useGeovisorPorSlug, useCatalogoDeGeovisor } from '@/hooks/useGeovisores'
import { registrarEvento } from '@/lib/analyticsEventos'
import BasemapCapas from '@/components/geovisor-viewer/BasemapCapas'
import BasemapGaleria from '@/components/geovisor-viewer/BasemapGaleria'
import PanelCapas from '@/components/geovisor-viewer/PanelCapas'
import HerramientasDibujo from '@/components/geovisor-viewer/HerramientasDibujo'
import BuscadorLugares from '@/components/geovisor-viewer/BuscadorLugares'
import CoordenadasMapa from '@/components/geovisor-viewer/CoordenadasMapa'
import VistaEnUrl from '@/components/geovisor-viewer/VistaEnUrl'
import type { PuntoDetalle } from '@/lib/geovisores/puntoDetalle'
import { leerVista } from '@/lib/geovisores/vistaCompartida'
import ControlesZoom from '@/components/geovisor-viewer/ControlesZoom'
import ConsultaCapaClick from '@/components/geovisor-viewer/ConsultaCapaClick'
import FichaPuntoPanel from '@/components/geovisor-viewer/FichaPuntoPanel'
import type { AreaInteresState } from '@/components/geovisor-viewer/ControlAreaInteres'
import type { CapaGeoserver, TemaCapas } from '@/types'

interface CapaActiva {
  capa: CapaGeoserver
  tema: string
}

const API_BASE = api.defaults.baseURL ?? '/api/v1'
const EMPTY_TEMAS: TemaCapas[] = []

export default function GeovisorViewer() {
  const { slug } = useParams<{ slug: string }>()
  const { data: geovisor, isLoading: cargandoGeovisor, isError, error, refetch: reintentarGeovisor } = useGeovisorPorSlug(slug)
  const { data: catalogo, isLoading: cargandoCapas, isError: errorCatalogo, refetch: reintentarCatalogo } = useCatalogoDeGeovisor(slug)
  const temas = catalogo?.temas ?? EMPTY_TEMAS
  const geovisorCargado = Boolean(geovisor)

  useEffect(() => {
    if (geovisorCargado && slug) registrarEvento('abrir_geovisor', slug)
  }, [geovisorCargado, slug])

  const { isDark } = useTheme()
  const { search } = useLocation()
  // La vista de la URL se lee una sola vez: después manda el estado del mapa, que es quien escribe la URL.
  const vistaInicial = useMemo(() => leerVista(new URLSearchParams(search)), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [basemap, setBasemap] = useState<string | null>(vistaInicial.basemap)
  const [opacidades, setOpacidades] = useState<Record<string, number>>({})
  const [capasActivas, setCapasActivas] = useState<CapaActiva[]>([])
  const [areaInteres, setAreaInteres] = useState<AreaInteresState | null>(null)
  const [detalleAbierto, setDetalleAbierto] = useState<PuntoDetalle | null>(null)

  const idsCapasActivas = useMemo(() => new Set(capasActivas.map((c) => c.capa.id)), [capasActivas])

  const toggleCapa = (capa: CapaGeoserver, tema: string) => {
    const seActiva = !capasActivas.some((c) => c.capa.id === capa.id)
    if (seActiva && slug) registrarEvento('activar_capa', `${slug} · ${capa.titulo || capa.nombre}`)
    setCapasActivas((prev) =>
      prev.some((c) => c.capa.id === capa.id)
        ? prev.filter((c) => c.capa.id !== capa.id)
        : [...prev, { capa, tema }],
    )
  }

  // Al abrir: las capas del enlace compartido o, si no hay, la primera del catálogo para que el visor no nazca vacío.
  const [capasInicializadas, setCapasInicializadas] = useState(false)
  if (!capasInicializadas && temas.length > 0) {
    setCapasInicializadas(true)
    const todas = temas.flatMap((t) => t.capas.map((capa) => ({ capa, tema: t.id })))
    const delEnlace = vistaInicial.capas.flatMap((id) => todas.filter((c) => c.capa.id === id))
    const iniciales = delEnlace.length > 0 ? delEnlace : todas.slice(0, 1)
    if (iniciales.length > 0) setCapasActivas(iniciales)
  }

  const cambiarOpacidad = (capaId: string, valor: number) => setOpacidades((prev) => ({ ...prev, [capaId]: valor }))

  const cambiarBasemap = (id: string) => {
    setBasemap(id)
    if (slug) registrarEvento('cambiar_mapa_base', `${slug} · ${id}`)
  }

  const verDetalle = (detalle: PuntoDetalle) => {
    setDetalleAbierto(detalle)
    if (slug) registrarEvento('consultar_punto', `${slug} · ${detalle.titulo}`)
  }

  const moverCapa = (capaId: string, direccion: 'subir' | 'bajar') => {
    setCapasActivas((prev) => {
      const i = prev.findIndex((c) => c.capa.id === capaId)
      const j = direccion === 'subir' ? i + 1 : i - 1
      if (i < 0 || j < 0 || j >= prev.length) return prev
      const next = [...prev]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  }

  if (cargandoGeovisor) {
    return (
      <div role="status" className="flex-1 flex flex-col items-center justify-center gap-2 min-h-[70vh]">
        <Loader2 className="w-6 h-6 animate-spin text-primary-700" aria-hidden="true" />
        <span className="text-xs text-text-muted">Cargando geovisor…</span>
      </div>
    )
  }

  if (isError || !geovisor) {
    const estado = asApiError(error)?.status
    // 4xx: el geovisor no existe o no hay permiso, reintentar no ayuda; lo demás (red, 5xx) sí puede.
    const esRecuperable = !estado || estado >= 500
    const pideSesion = estado === 401 || estado === 403
    return (
      <div className="flex-1 flex items-center justify-center min-h-[70vh] px-6" style={{ background: 'var(--shell-bg)' }}>
        <motion.div {...fadeUp(0)} className="max-w-md text-center flex flex-col items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-primary-800/10 flex items-center justify-center">
            <Lock className="w-8 h-8 text-primary-800" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-text">Geovisor no disponible</h1>
          <p role="alert" className="text-sm text-text-muted leading-relaxed">
            {getApiErrorMessage(error, 'Este geovisor no existe o no tienes permiso para verlo.')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {esRecuperable && (
              <button type="button" onClick={() => { void reintentarGeovisor() }}
                className="inline-flex items-center gap-2 min-h-11 px-4 rounded-xl bg-primary-800 text-white text-sm font-semibold hover:bg-primary-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700">
                <RotateCw className="w-4 h-4" aria-hidden="true" />
                Reintentar
              </button>
            )}
            {pideSesion && (
              <Link to="/login" className="inline-flex items-center gap-2 min-h-11 px-4 rounded-xl bg-primary-800 text-white text-sm font-semibold hover:bg-primary-700 no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700">
                <LogIn className="w-4 h-4" aria-hidden="true" />
                Iniciar sesión
              </Link>
            )}
          </div>
          <Link to="/geovisores" className="inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:text-primary-800 no-underline">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Volver al portal de geovisores
          </Link>
        </motion.div>
      </div>
    )
  }

  // dvh sigue la barra del navegador móvil; en teléfono además se descuenta la barra de pestañas fija (h-16).
  // Sin elección propia, el modo oscuro de la plataforma pide el mapa oscuro cuando el geovisor usa el de calles.
  const basemapActual = basemap ?? (isDark && geovisor.basemapDefecto === 'calles' ? 'oscuro' : geovisor.basemapDefecto)

  return (
    <div className="flex flex-col h-[calc(100dvh-7.5rem)] md:h-[calc(100dvh-3.5rem)]">
      <div className="px-4 sm:px-6 py-3 border-b border-border bg-[var(--card-bg)] shrink-0">
        <Link to="/geovisores" className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted hover:text-primary-700 no-underline mb-1">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Geovisores
        </Link>
        <h1 className="text-lg font-bold text-text leading-tight">{geovisor.titulo}</h1>
        {geovisor.subtitulo && <p className="text-xs text-text-muted mt-0.5">{geovisor.subtitulo}</p>}
      </div>

      <div className="relative flex-1 min-h-0">
        <MapContainer
          center={vistaInicial.centro ?? [geovisor.centro.lat, geovisor.centro.lng]}
          zoom={vistaInicial.zoom ?? geovisor.zoomInicial}
          className="w-full h-full"
          maxZoom={19}
          zoomControl={false}
        >
          <BasemapCapas basemapId={basemapActual} />

          {capasActivas.map((ca, i) => {
            const params: WMSParams & { geometria?: string } = {
              layers: ca.capa.id, format: 'image/png', transparent: true, version: '1.1.1',
              ...(areaInteres ? { geometria: JSON.stringify(areaInteres.geometria) } : {}),
            }
            return (
              <WMSTileLayer
                key={ca.capa.id}
                url={`${API_BASE}/geovisores/${geovisor.slug}/wms`}
                params={params as WMSParams}
                crossOrigin="use-credentials"
                zIndex={100 + i}
                opacity={opacidades[ca.capa.id] ?? 1}
              />
            )
          })}

          <ScaleControl position="bottomleft" imperial={false} />
          <CoordenadasMapa />
          <BuscadorLugares temas={temas} idsCapasActivas={idsCapasActivas} onActivarCapa={toggleCapa} />
          <VistaEnUrl capas={capasActivas.map((c) => c.capa.id)} basemap={basemap} />

          <ControlesZoom centro={[geovisor.centro.lat, geovisor.centro.lng]} zoomInicial={geovisor.zoomInicial} />

          <PanelCapas
            temas={temas}
            grupos={catalogo?.grupos}
            capasActivas={capasActivas}
            colorPorTema={geovisor.colorPorTema}
            apiBase={API_BASE}
            slug={geovisor.slug}
            onToggleCapa={toggleCapa}
            onMoverCapa={moverCapa}
            opacidades={opacidades}
            onCambiarOpacidad={cambiarOpacidad}
            cargandoCatalogo={cargandoCapas}
            errorCatalogo={errorCatalogo}
            onReintentar={() => { void reintentarCatalogo() }}
          />

          <BasemapGaleria basemapId={basemapActual} onChange={cambiarBasemap} />

          <HerramientasDibujo
            presetsArea={geovisor.presetsArea}
            areaMaxHa={geovisor.areaMaxHa ?? undefined}
            areaActual={areaInteres}
            onCambiarArea={setAreaInteres}
          />

          <ConsultaCapaClick
            slug={geovisor.slug}
            capasActivas={capasActivas}
            colorPorTema={geovisor.colorPorTema}
            presentacion={geovisor.presentacion}
            onVerDetalle={verDetalle}
          />
        </MapContainer>

        <FichaPuntoPanel detalle={detalleAbierto} onClose={() => setDetalleAbierto(null)} />

        {catalogo?.desactualizado && (
          <p role="status" className="absolute bottom-8 left-1/2 -translate-x-1/2 z-[1000] px-3 py-1.5 bg-[var(--card-bg)]/95 backdrop-blur-sm border border-border rounded-lg text-xs text-text-muted shadow-md">
            Datos de GeoServer de hace unos minutos; reintentando
          </p>
        )}
      </div>
    </div>
  )
}
