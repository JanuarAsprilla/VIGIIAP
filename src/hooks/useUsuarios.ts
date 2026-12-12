import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { formatDate } from '@/lib/dateUtils'
import { ROLES, ROLES_POR_CLAVE } from '@/lib/constants/roles'
import type { ApiMeta } from '@/types'

const ROLE_MAP = ROLES_POR_CLAVE
const ROLE_MAP_REVERSE = {
  [ROLES.ADMIN]:         'admin_sig',
  [ROLES.INVESTIGADOR]:  'investigador',
  [ROLES.TECNICO]:       'tecnico',
  [ROLES.INSTITUCIONAL]: 'institucional',
  [ROLES.PUBLICO]:       'publico',
}

interface RawUsuario {
  id: string
  nombre: string
  email?: string | null
  rol: string
  activo: boolean
  email_verified?: boolean
  motivo_acceso?: string | null
  institucion?: string | null
  actualizado_en?: string | null
  creado_en: string
  rolSolicitado?: string | null
  tipo_acceso?: string | null
  metodoRegistro?: string | null
  terminosAceptadosEn?: string | null
  terminosVersion?: string | null
  perfilCompleto?: boolean | null
  ultimoAcceso?: string | null
  solicitudDecision?: 'aprobada' | 'rechazada' | null
  solicitudResueltaEn?: string | null
  solicitudMotivoRechazo?: string | null
  pendiente?: boolean | null
  [key: string]: unknown
}

export type MetodoRegistro = 'formulario' | 'google' | 'microsoft'
export type DecisionSolicitud = 'aprobada' | 'rechazada'

const METODOS_REGISTRO: readonly MetodoRegistro[] = ['formulario', 'google', 'microsoft']

function normalizeMetodo(valor?: string | null): MetodoRegistro {
  return METODOS_REGISTRO.find((m) => m === valor) ?? 'formulario'
}

function normalizeUser(u: RawUsuario) {
  const rolLabel = ROLE_MAP[u.rol] ?? ROLES.PUBLICO
  return {
    id:              u.id,
    nombre:          u.nombre,
    correo:          u.email ?? '',
    rol:             rolLabel,
    rolBackend:      u.rol,
    estado:          u.activo ? 'Activo' : 'Inactivo',
    activo:          u.activo,
    emailVerified:   u.email_verified ?? false,
    motivoAcceso:    u.motivo_acceso ?? '',
    // Solicitud pendiente de un usuario OAuth que pidió un rol elevado desde
    // "Completar Perfil" — ver auth.service.js#completarPerfil en el backend.
    // Aprobar es simplemente cambiar "rol" desde este mismo panel; el backend
    // limpia rolSolicitado solo al hacerlo (ver admin.service.js#actualizarUsuario).
    rolSolicitado:   u.rolSolicitado ? (ROLE_MAP[u.rolSolicitado] ?? u.rolSolicitado) : null,
    initials:        (u.nombre ?? '')
      .split(' ')
      .map((w) => w[0] ?? '')
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?',
    institucion:     u.institucion ?? '',
    ultimoAcceso:    formatDate(u.actualizado_en ?? u.creado_en),
    creado_en:       u.creado_en,
    // Datos del formulario de registro, para que el administrador revise la solicitud completa.
    tipoAcceso:      u.tipo_acceso === 'institucional' ? 'Institucional' : 'Externo',
    metodoRegistro:  normalizeMetodo(u.metodoRegistro),
    terminosAceptadosEn: u.terminosAceptadosEn ?? null,
    terminosVersion: u.terminosVersion ?? null,
    perfilCompleto:  u.perfilCompleto ?? true,
    pendiente:       u.pendiente ?? false,
    decision:        u.solicitudDecision ?? null,
    decisionEn:      u.solicitudResueltaEn ?? null,
    motivoRechazo:   u.solicitudMotivoRechazo ?? '',
    // Clave del backend de la solicitud (para mostrar el rol pedido aunque el label cambie).
    rolSolicitadoBackend: u.rolSolicitado ?? null,
  }
}

// ─── Tipos derivados ──────────────────────────────────────────────────────────
export type UsuarioData = ReturnType<typeof normalizeUser>
export type UsuarioListResult = { data: UsuarioData[]; meta: ApiMeta; pendientes: number }

// ─── Keys ─────────────────────────────────────────────────────────────────────
export const USUARIOS_KEYS = {
  all:  ['usuarios'],
  list: (params: Record<string, unknown>) => ['usuarios', 'list', params],
}

// GestionAdmins.tsx (panel de Administradores, exclusivo super_admin) mantiene
// su propia caché con estas claves — separada de USUARIOS_KEYS porque viene de
// un endpoint distinto (/admin/administradores, /admin/super/stats). Cualquier
// mutación que pueda mover a alguien dentro o fuera de ese rol (crear con
// rol admin_sig, cambiar rol, activar/desactivar, eliminar) debe invalidar
// también esta caché — si no, el admin recién promovido/degradado solo
// aparece después de un refresh manual.
function invalidateUsuariosYAdmins(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: USUARIOS_KEYS.all })
  qc.invalidateQueries({ queryKey: ['administradores'] })
  qc.invalidateQueries({ queryKey: ['super-stats'] })
}

// ─── Queries ──────────────────────────────────────────────────────────────────
export function useUsuariosList(params: Record<string, unknown> = {}, enabled: boolean = true) {
  return useQuery<UsuarioListResult>({
    queryKey: USUARIOS_KEYS.list(params),
    queryFn:  () => api.get('/admin/usuarios', { params }),
    select:   (res) => ({
      data: res.data.map(normalizeUser),
      meta: res.meta,
      pendientes: res.pendientes ?? 0,
    }),
    enabled,
  })
}

// ─── Mutations ────────────────────────────────────────────────────────────────
export function useCreateUsuario() {
  const qc = useQueryClient()
  return useMutation<unknown, Error, { nombre: string; email: string; rol: string; institucion?: string }>({
    mutationFn: ({ nombre, email, rol, institucion }) =>
      api.post('/admin/usuarios', {
        nombre,
        email,
        rol:         ROLE_MAP_REVERSE[rol] ?? rol,
        institucion: institucion ?? undefined,
        tipoAcceso:  'institucional',
      }),
    onSuccess: () => invalidateUsuariosYAdmins(qc),
  })
}

export function useUpdateUsuarioRol() {
  const qc = useQueryClient()
  return useMutation<unknown, Error, { id: string; rol: string }>({
    mutationFn: ({ id, rol }) =>
      api.patch(`/admin/usuarios/${id}`, {
        rol: ROLE_MAP_REVERSE[rol] ?? rol,
      }),
    onSuccess: () => invalidateUsuariosYAdmins(qc),
  })
}

/** Activa o desactiva un usuario sin tocar su rol */
export function useToggleActivo() {
  const qc = useQueryClient()
  return useMutation<unknown, Error, { id: string; activo: boolean }>({
    mutationFn: ({ id, activo }) =>
      api.patch(`/admin/usuarios/${id}`, { activo }),
    onSuccess: () => invalidateUsuariosYAdmins(qc),
  })
}

export type ResolverSolicitudInput =
  | { id: string; decision: 'aprobar'; rol?: string }
  | { id: string; decision: 'rechazar'; motivo: string }

/** Aprueba (con el rol pedido u otro) o rechaza, con motivo, una solicitud de acceso. */
export function useResolverSolicitud() {
  const qc = useQueryClient()
  return useMutation<unknown, Error, ResolverSolicitudInput>({
    mutationFn: (input) => {
      const cuerpo = input.decision === 'aprobar'
        ? { decision: 'aprobar', rol: input.rol ? (ROLE_MAP_REVERSE[input.rol] ?? input.rol) : undefined }
        : { decision: 'rechazar', motivo: input.motivo }
      return api.post(`/admin/usuarios/${input.id}/solicitud`, cuerpo)
    },
    onSuccess: () => invalidateUsuariosYAdmins(qc),
  })
}

export function useDeleteUsuario() {
  const qc = useQueryClient()
  return useMutation<unknown, Error, string>({
    mutationFn: (id) => api.delete(`/admin/usuarios/${id}`),
    onSuccess:  () => invalidateUsuariosYAdmins(qc),
  })
}

export function useUpdatePerfil() {
  return useMutation<unknown, Error, Record<string, unknown>>({
    mutationFn: (data) => api.patch('/usuarios/me', data),
  })
}

export function useUpdateAvatar() {
  return useMutation<{ avatar_url: string }, Error, File>({
    mutationFn: (file) => {
      const formData = new FormData()
      formData.append('avatar', file)
      return api.patch('/usuarios/me/avatar', formData) as Promise<{ avatar_url: string }>
    },
  })
}

export function useUpdatePassword() {
  return useMutation<unknown, Error, { currentPassword: string; newPassword: string }>({
    mutationFn: ({ currentPassword, newPassword }) =>
      api.patch('/usuarios/me/password', { currentPassword, newPassword }),
  })
}

export { ROLE_MAP_REVERSE }
