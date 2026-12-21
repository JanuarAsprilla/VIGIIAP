import { useEffect, type RefObject } from 'react'

type ElementoLeaflet = HTMLElement & { _leaflet_disable_click?: boolean }

/** Eventos que el mapa interpretaría (arrastre con Mayús, doble clic para acercar, rueda...) aunque ocurran sobre un panel. */
const EVENTOS_AISLADOS = ['mousedown', 'touchstart', 'dblclick', 'contextmenu', 'wheel'] as const

/**
 * Los paneles flotantes del visor son hijos del contenedor del mapa, así que sus clics y su rueda
 * llegaban al mapa: "Quitar capa" abría una consulta de punto y la rueda sobre el panel acercaba el mapa.
 *
 * No se usa `DomEvent.disableClickPropagation` de Leaflet: para `dblclick` activa su emulación de doble
 * toque, que en pantallas táctiles detiene el `click` real del segundo toque rápido -- y React escucha
 * los clics en su raíz, por encima del panel, así que perdería ese toque (p. ej. al acercar dos veces).
 * El `click` no se detiene: se marca el panel para que el mapa lo ignore por su cuenta.
 */
export function useAislarEventosDelMapa(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current as ElementoLeaflet | null
    if (!el) return
    el._leaflet_disable_click = true
    const detener = (e: Event) => e.stopPropagation()
    EVENTOS_AISLADOS.forEach((tipo) => el.addEventListener(tipo, detener, { passive: true }))
    return () => {
      delete el._leaflet_disable_click
      EVENTOS_AISLADOS.forEach((tipo) => el.removeEventListener(tipo, detener))
    }
  }, [ref])
}
