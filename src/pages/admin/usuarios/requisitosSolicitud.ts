import { formatDate } from '@/lib/dateUtils'
import type { UsuarioData } from '@/hooks/useUsuarios'

export const MOTIVO_RECHAZO_MIN = 10
export const MOTIVO_RECHAZO_MAX = 500
export const MOTIVO_ACCESO_MIN = 20

export interface Requisito {
  clave: string
  etiqueta: string
  cumple: boolean
  detalle: string
}

/** Lo que el administrador debería comprobar antes de aprobar. Informativo: no bloquea la decisión. */
export function requisitosSolicitud(user: UsuarioData): Requisito[] {
  const motivo = user.motivoAcceso.trim()
  const institucion = user.institucion.trim()
  const lista: Requisito[] = [
    {
      clave: 'correo',
      etiqueta: 'Correo verificado',
      cumple: user.emailVerified,
      detalle: user.emailVerified ? 'La persona confirmó que el correo es suyo.' : 'Aún no confirmó su correo.',
    },
    {
      clave: 'terminos',
      etiqueta: 'Términos y tratamiento de datos aceptados',
      cumple: Boolean(user.terminosAceptadosEn),
      detalle: user.terminosAceptadosEn
        ? `Aceptados el ${formatDate(user.terminosAceptadosEn)}${user.terminosVersion ? ` (versión ${user.terminosVersion})` : ''}.`
        : 'No hay registro de aceptación.',
    },
    {
      clave: 'institucion',
      etiqueta: 'Institución indicada',
      cumple: institucion.length > 0,
      detalle: institucion || 'No indicó a qué institución pertenece.',
    },
    {
      clave: 'motivo',
      etiqueta: 'Motivo de acceso explicado',
      cumple: motivo.length >= MOTIVO_ACCESO_MIN,
      detalle: motivo.length >= MOTIVO_ACCESO_MIN
        ? 'Describe para qué necesita el acceso.'
        : motivo ? 'El motivo es muy breve para valorar la solicitud.' : 'No escribió un motivo.',
    },
  ]
  if (user.metodoRegistro !== 'formulario') {
    lista.push({
      clave: 'perfil',
      etiqueta: 'Perfil completado',
      cumple: user.perfilCompleto,
      detalle: user.perfilCompleto
        ? 'Completó el formulario tras ingresar con su cuenta externa.'
        : 'Ingresó con su cuenta externa pero no llenó el formulario de perfil.',
    })
  }
  return lista
}
