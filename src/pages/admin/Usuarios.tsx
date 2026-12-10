import { useState, useEffect } from 'react'
import PaginationBar from '@/components/ui/PaginationBar'
import type { FormErrors } from '@/types/forms'
import type { UsuarioData } from '@/hooks/useUsuarios'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, X, Send, Trash2, Edit2,
  CheckCircle, XCircle, UserPlus,
  User, Clock, Loader2, AlertCircle, Mail, ShieldCheck, ClipboardCheck,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { ROLES } from '@/lib/constants/roles'
import { fadeUpSm, panelAnim, drawerAnim, EASE_OUT_EXPO } from '@/lib/animations'
import Card3D from '@/components/ui/Card3D'
import { useUsuariosList, useCreateUsuario, useUpdateUsuarioRol, useToggleActivo, useDeleteUsuario, ROLE_MAP_REVERSE } from '@/hooks/useUsuarios'
import { useToast, ToastContainer } from '@/components/Toast'
import { SkeletonFilasTabla } from '@/components/ui/Skeleton'
import RevisionSolicitud from './usuarios/RevisionSolicitud'

const fadeUp = fadeUpSm

// Source of truth para roles: sincronizado con AuthContext
const ROLES_LIST = [ROLES.ADMIN, ROLES.INVESTIGADOR, ROLES.TECNICO, ROLES.INSTITUCIONAL, ROLES.PUBLICO]
const ROLE_COLORS = {
  [ROLES.ADMIN]:         'bg-primary-700/10 text-primary-700',
  [ROLES.INVESTIGADOR]:  'bg-gold-400/12 text-gold-400',
  [ROLES.TECNICO]:       'bg-magenta/12 text-magenta',
  [ROLES.INSTITUCIONAL]: 'bg-primary-500/12 text-primary-500',
  [ROLES.PUBLICO]:       'bg-bg-alt text-text-muted',
}

// ── User detail drawer ──
function UserDrawer({ user, onClose }: { user: UsuarioData; onClose: () => void }) {
  return (
    <>
      <motion.div
        key="overlay"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <motion.div key="drawer" {...drawerAnim} className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-sm bg-[var(--card-bg)] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-border bg-gradient-to-br from-primary-50 to-white">
          <div className="flex items-start justify-between mb-4">
            <div className="w-14 h-14 bg-gradient-to-br from-primary-600 to-primary-900 rounded-2xl flex items-center justify-center shadow-md">
              <span className="text-white text-lg font-bold">{user.initials}</span>
            </div>
            <button onClick={onClose} className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-bg-alt transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
          <h3 className="text-base font-bold text-text">{user.nombre}</h3>
          <p className="text-xs text-text-muted mt-0.5">{user.correo}</p>
          <div className="flex items-center gap-2 mt-3">
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${ROLE_COLORS[user.rol]}`}>{user.rol}</span>
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${user.estado === 'Activo' ? 'bg-primary-500/12 text-primary-500' : 'bg-red/10 text-red-dark'}`}>
              {user.estado}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Meta */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: User,  label: 'ID',           value: user.id?.slice(0, 8) + '…' },
              { icon: Clock, label: 'Última acción', value: user.ultimoAcceso },
            ].map(({ icon: Ic, label, value }) => (
              <div key={label} className="bg-bg-alt rounded-xl p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <Ic className="w-3 h-3 text-text-muted" />
                  <p className="text-[0.6rem] font-bold uppercase tracking-wider text-text-muted">{label}</p>
                </div>
                <p className="text-xs font-semibold text-text">{value}</p>
              </div>
            ))}
          </div>

          {/* Institución */}
          {user.institucion && (
            <div className="bg-bg-alt rounded-xl p-3">
              <p className="text-[0.6rem] font-bold uppercase tracking-wider text-text-muted mb-1">Institución</p>
              <p className="text-xs font-semibold text-text">{user.institucion}</p>
            </div>
          )}

          {/* Motivo de acceso */}
          {user.motivoAcceso && (
            <div className="bg-bg-alt rounded-xl p-3">
              <p className="text-[0.6rem] font-bold uppercase tracking-wider text-text-muted mb-1">Motivo de acceso</p>
              <p className="text-xs text-text leading-relaxed">{user.motivoAcceso}</p>
            </div>
          )}

          {/* Permissions summary */}
          <div>
            <p className="text-[0.6rem] font-bold uppercase tracking-wider text-text-muted mb-2">Permisos del Rol</p>
            <div className="space-y-1.5">
              {user.rol === 'Administrador SIG' && (
                <>
                  {['Panel de Administración', 'Gestión de Usuarios', 'Gestión de Contenido', 'Todos los módulos'].map((p) => (
                    <div key={p} className="flex items-center gap-2 text-xs text-text">
                      <CheckCircle className="w-3.5 h-3.5 text-green-500 shrink-0" />{p}
                    </div>
                  ))}
                </>
              )}
              {(user.rol === 'Investigador' || user.rol === 'Técnico SIG' || user.rol === 'Funcionario Institucional') && (
                <>
                  {['Mapas y Documentos', 'Geovisores', 'Herramientas SIG', 'Solicitudes'].map((p) => (
                    <div key={p} className="flex items-center gap-2 text-xs text-text">
                      <CheckCircle className="w-3.5 h-3.5 text-green-500 shrink-0" />{p}
                    </div>
                  ))}
                  <div className="flex items-center gap-2 text-xs text-text-muted">
                    <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />Panel de Administración
                  </div>
                </>
              )}
              {user.rol === 'Público' && (
                <>
                  <p className="text-xs text-text-muted mb-1.5">Cuenta no verificada — solo consulta contenido público.</p>
                  {['Mapas', 'Documentos', 'Herramientas', 'Geovisores', 'Solicitudes', 'Panel de Administración'].map((p) => (
                    <div key={p} className="flex items-center gap-2 text-xs text-text-muted">
                      <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />{p}
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

        </div>
      </motion.div>
    </>
  )
}

// ── Invite modal — crea usuario directamente vía API admin ──
function InviteModal({ onClose, assignableRoles }: { onClose: () => void; assignableRoles: string[] }) {
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [rol, setRol] = useState('Investigador')
  const [institucion, setInstitucion] = useState('')
  const [step, setStep] = useState('form') // 'form' | 'sent'
  const [error, setError] = useState('')
  const createUsuario = useCreateUsuario()

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nombre.trim() || !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Nombre y correo válido son requeridos')
      return
    }
    setError('')
    try {
      await createUsuario.mutateAsync({ nombre, email, rol, institucion })
      setStep('sent')
    } catch (err) {
      setError((err as Error)?.message ?? 'Error al crear el usuario')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <motion.div {...panelAnim} className="bg-[var(--card-bg)] rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-border">
          <h3 className="text-base font-bold text-text">Crear Usuario</h3>
          <button onClick={onClose} className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-bg-alt transition-colors"><X className="w-5 h-5" /></button>
        </div>

        {step === 'form' ? (
          <form onSubmit={handleSend} noValidate className="p-6 space-y-4">
            <div>
              <label className="block text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-1.5">
                Nombre completo <span className="text-orange-500">*</span>
              </label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. María García"
                className="w-full px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary-800 focus:ring-2 focus:ring-primary-800/10 transition"
              />
            </div>
            <div>
              <label className="block text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-1.5">
                Correo electrónico <span className="text-orange-500">*</span>
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@iiap.org.co"
                  className="w-full pl-9 pr-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary-800 focus:ring-2 focus:ring-primary-800/10 transition"
                />
              </div>
            </div>
            <div>
              <label className="block text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-1.5">Institución</label>
              <input
                type="text"
                value={institucion}
                onChange={(e) => setInstitucion(e.target.value)}
                placeholder="Ej. IIAP"
                className="w-full px-3 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary-800 transition"
              />
            </div>
            <div>
              <label className="block text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-1.5">Rol a asignar</label>
              <select value={rol} onChange={(e) => setRol(e.target.value)} className="w-full px-3 py-2.5 bg-[var(--card-bg)] border border-border rounded-lg text-sm focus:outline-none focus:border-primary-800 transition">
                {assignableRoles.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            {error && <p className="text-xs text-red-500">{error}</p>}
            <p className="text-xs text-text-muted">El usuario recibirá un correo con sus credenciales de acceso.</p>
            <div className="flex gap-3 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-border rounded-lg text-sm font-semibold text-text-muted hover:border-primary-800 transition-colors">Cancelar</button>
              <button
                type="submit"
                disabled={createUsuario.isPending}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 bg-primary-800 text-white rounded-lg text-sm font-semibold hover:bg-primary-700 disabled:opacity-60 transition-colors"
              >
                {createUsuario.isPending
                  ? <><Loader2 className="w-4 h-4 animate-spin" />Creando...</>
                  : <><Send className="w-4 h-4" /> Crear Usuario</>
                }
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 text-center space-y-4">
            <div className="w-14 h-14 bg-primary-500/12 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle className="w-7 h-7 text-primary-600" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-text mb-1">¡Usuario creado!</h4>
              <p className="text-xs text-text-muted">
                Se envió un correo a <strong className="text-text">{email}</strong> con sus credenciales de acceso y el rol <strong className="text-text">{rol}</strong>.
              </p>
            </div>
            <button onClick={onClose} className="w-full py-2.5 bg-primary-800 text-white rounded-lg text-sm font-semibold hover:bg-primary-700 transition-colors">Cerrar</button>
          </div>
        )}
      </motion.div>
    </div>
  )
}

export default function Usuarios() {
  const { user: currentUser, isSuperAdmin } = useAuth()
  // Solo el super_admin gestiona (edita/elimina/desactiva) cuentas admin_sig y
  // puede promover un usuario existente a Administrador. admin_sig solo gestiona roles inferiores.
  const assignableRoles = isSuperAdmin ? ROLES_LIST : ROLES_LIST.filter((r) => r !== ROLES.ADMIN)
  // Crear un usuario NUEVO con rol Administrador SIG no existe como flujo — eso
  // se hace exclusivamente desde Gestión de Administradores (crear-admin), para
  // que solo haya un camino de creación por tipo de cuenta.
  const rolesCreables = ROLES_LIST.filter((r) => r !== ROLES.ADMIN)
  // Determina si el viewer puede accionar sobre una fila concreta.
  const canManageRow = (u: UsuarioData) =>
    u.id !== currentUser?.id && (isSuperAdmin || u.rolBackend !== 'admin_sig')

  const PAGE_SIZE = 25
  const [search, setSearch] = useState('')
  const [filtroRol, setFiltroRol] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [soloPendientes, setSoloPendientes] = useState(false)
  const [page, setPage] = useState(1)

  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset intencional de paginación al cambiar filtros
  useEffect(() => { setPage(1) }, [search, filtroRol, filtroEstado, soloPendientes])

  const { data, isLoading } = useUsuariosList({
    limit: PAGE_SIZE,
    page,
    ...(search       && { q: search }),
    ...(filtroRol    && { rol: ROLE_MAP_REVERSE[filtroRol] ?? filtroRol }),
    ...(filtroEstado && { activo: filtroEstado === 'Activo' ? 'true' : 'false' }),
    ...(soloPendientes && { pendientes: 'true' }),
  })
  const updateRol   = useUpdateUsuarioRol()
  const toggleActivo = useToggleActivo()
  const deleteUser  = useDeleteUsuario()

  const { toasts, toast, dismiss } = useToast()
  const [showModal, setShowModal] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [editingUser, setEditingUser] = useState<UsuarioData | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<UsuarioData | null>(null)
  const [detailUser, setDetailUser] = useState<UsuarioData | null>(null)
  const [revisionUser, setRevisionUser] = useState<UsuarioData | null>(null)
  const [form, setForm] = useState({ rol: 'Público' })
  const [formErrors, setFormErrors] = useState<FormErrors>({})

  const paginated = data?.data ?? []
  const pendientes = data?.pendientes ?? 0
  const rolesAprobables = ROLES_LIST.filter((r) => r !== ROLES.ADMIN)

  const openEdit = (u: UsuarioData) => {
    setEditingUser(u)
    setForm((f) => ({ ...f, rol: u.rol }))
    setFormErrors({})
    setShowModal(true)
  }

  const validate = () => {
    const e: FormErrors = {}
    if (!form.rol) e.rol = 'Selecciona un rol'
    return e
  }

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = validate()
    if (Object.keys(e).length) { setFormErrors(e); return }
    try {
      if (editingUser) {
        await updateRol.mutateAsync({ id: editingUser.id, rol: form.rol })
        toast(`Rol de ${editingUser.nombre} actualizado a ${form.rol}`, 'success')
      }
      setShowModal(false)
    } catch {
      toast('Error al actualizar el rol', 'error')
    }
  }

  const toggleEstado = async (id: string) => {
    const u = paginated.find((x) => x.id === id)
    if (!u) return
    try {
      await toggleActivo.mutateAsync({ id, activo: !u.activo })
      toast(`${u.nombre} ${!u.activo ? 'activado' : 'desactivado'}`, 'success')
    } catch {
      toast('Error al cambiar el estado', 'error')
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const nombre = deleteTarget.nombre
    try {
      await deleteUser.mutateAsync(deleteTarget.id)
      setDeleteTarget(null)
      toast(`${nombre} eliminado correctamente`, 'success')
    } catch {
      toast('Error al eliminar el usuario', 'error')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div {...fadeUp(0)} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-[0.7rem] font-bold uppercase tracking-widest" style={{ color: 'var(--hero-eyebrow-text)' }}>Administración</span>
          <h1 className="font-display text-2xl font-bold text-text mt-0.5">Gestión de Usuarios</h1>
          <p className="text-sm text-text-muted mt-1">{data?.meta?.total ?? 0} usuarios registrados en el sistema</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => setShowInvite(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-800 text-white rounded-xl text-sm font-semibold hover:bg-primary-700 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Crear Usuario
          </button>
        </div>
      </motion.div>

      {/* Solicitudes de acceso por revisar */}
      {(pendientes > 0 || soloPendientes) && (
        <motion.div
          {...fadeUp(0.04)}
          className="flex flex-wrap items-center gap-3 rounded-xl border border-gold-500/30 bg-gold-500/8 px-4 py-3"
        >
          <ClipboardCheck className="w-5 h-5 text-gold-500 shrink-0" aria-hidden="true" />
          <p className="text-sm text-text flex-1 min-w-48">
            {pendientes > 0
              ? <><strong>{pendientes}</strong> {pendientes === 1 ? 'solicitud de acceso espera' : 'solicitudes de acceso esperan'} tu revisión.</>
              : 'No hay solicitudes de acceso pendientes.'}
          </p>
          <button
            onClick={() => setSoloPendientes((v) => !v)}
            aria-pressed={soloPendientes}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${soloPendientes ? 'bg-primary-800 text-white hover:bg-primary-700' : 'border border-gold-500/40 text-text hover:bg-gold-500/12'}`}
          >
            {soloPendientes ? 'Ver todos los usuarios' : 'Ver solo pendientes'}
          </button>
        </motion.div>
      )}

      {/* Filters */}
      <motion.div {...fadeUp(0.08)} className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            placeholder="Buscar por nombre o correo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2.5 bg-[var(--card-bg)] border border-border rounded-xl text-sm focus:outline-none focus:border-primary-800 focus:ring-2 focus:ring-primary-800/10 transition"
          />
        </div>
        <select value={filtroRol} onChange={(e) => setFiltroRol(e.target.value)} className="px-3 py-2.5 bg-[var(--card-bg)] border border-border rounded-xl text-sm focus:outline-none focus:border-primary-800 transition">
          <option value="">Todos los roles</option>
          {ROLES_LIST.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className="px-3 py-2.5 bg-[var(--card-bg)] border border-border rounded-xl text-sm focus:outline-none focus:border-primary-800 transition">
          <option value="">Todos los estados</option>
          <option value="Activo">Activo</option>
          <option value="Inactivo">Inactivo</option>
        </select>
      </motion.div>

      {/* Table — sin tilt 3D: es una superficie de datos que se opera, no se admira */}
      <Card3D
        disabled
        initial={{ opacity: 0, y: 20, rotateX: 4, scale: 0.97 }}
        animate={{ opacity: 1, y: 0,  rotateX: 0, scale: 1    }}
        transition={{ delay: 0.14, duration: 0.5, ease: EASE_OUT_EXPO }}
        style={{ transformPerspective: 900 }}
        glow="rgba(26,86,50,0.12)"
        intensity={3}
        className="bg-[var(--card-bg)] border border-border/70 rounded-xl overflow-hidden"
        whileHover={{ y: -2 }}
      >
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-bg-alt/50">
                {['Usuario', 'Correo', 'Rol', 'Verificado', 'Estado', 'Acciones'].map((h) => (
                  <th key={h} className="text-left text-[0.65rem] font-bold uppercase tracking-wider text-text-muted px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading && <SkeletonFilasTabla columnas={6} />}
              {!isLoading && paginated.length === 0 && (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-sm text-text-muted">Sin resultados</td></tr>
              )}
              {paginated.map((u) => { const manageable = canManageRow(u); return (
                <tr key={u.id} className="border-b border-border last:border-b-0 hover:bg-bg-alt/30 transition-colors">
                  <td className="px-5 py-3.5">
                    <button
                      onClick={() => setDetailUser(u)}
                      className="flex items-center gap-2.5 text-left group"
                    >
                      <div className="w-8 h-8 bg-gradient-to-br from-primary-600 to-primary-900 rounded-lg flex items-center justify-center shrink-0">
                        <span className="text-white text-xs font-bold">{u.initials}</span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-text group-hover:text-primary-800 transition-colors">{u.nombre}</p>
                        <p className="text-[0.65rem] text-text-muted">{u.id}</p>
                      </div>
                    </button>
                  </td>
                  <td className="px-5 py-3.5 text-sm text-text-muted">{u.correo}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-col items-start gap-1">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ROLE_COLORS[u.rol]}`}>{u.rol}</span>
                      {u.rolSolicitado && (
                        <span
                          title="Solicitud pendiente de aprobación"
                          className="inline-flex items-center gap-1 text-[0.65rem] font-semibold text-gold-500 bg-gold-500/12 px-2 py-0.5 rounded-full"
                        >
                          <Clock className="w-2.5 h-2.5" />Solicita: {u.rolSolicitado}
                        </span>
                      )}
                      {u.decision === 'rechazada' && (
                        <button
                          onClick={() => setRevisionUser(u)}
                          title="Ver el motivo del rechazo"
                          className="inline-flex items-center gap-1 text-[0.65rem] font-semibold text-red-dark bg-red/10 px-2 py-0.5 rounded-full hover:bg-red/15 transition-colors"
                        >
                          <XCircle className="w-2.5 h-2.5" />Solicitud rechazada
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    {u.emailVerified ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary-500 bg-primary-500/12 px-2 py-0.5 rounded-full">
                        <CheckCircle className="w-3 h-3" />Sí
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-gold-500 bg-gold-500/12 px-2 py-0.5 rounded-full">
                        <XCircle className="w-3 h-3" />Pendiente
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    {manageable ? (
                      <button
                        onClick={() => toggleEstado(u.id)}
                        disabled={toggleActivo.isPending}
                        title={u.activo ? 'Clic para desactivar' : 'Clic para activar'}
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full transition-colors disabled:opacity-50 ${
                          u.activo
                            ? 'bg-primary-500/12 text-primary-500 hover:bg-red/10 hover:text-red-dark'
                            : 'bg-red/10 text-red-dark hover:bg-primary-500/12 hover:text-primary-500'
                        }`}
                      >
                        {toggleActivo.isPending
                          ? <Loader2 className="w-3 h-3 animate-spin" />
                          : u.activo ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />
                        }
                        {u.estado}
                      </button>
                    ) : (
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${u.activo ? 'bg-primary-500/12 text-primary-500' : 'bg-red/10 text-red-dark'}`}>
                        {u.activo ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {u.estado}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    {manageable ? (
                      <div className="flex items-center gap-1.5">
                        {u.pendiente && (
                          <button
                            onClick={() => setRevisionUser(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gold-500/15 text-[0.7rem] font-semibold text-text hover:bg-gold-500/25 transition-colors"
                            aria-label={`Revisar solicitud de ${u.nombre}`}
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />Revisar
                          </button>
                        )}
                        <button onClick={() => openEdit(u)} className="p-1.5 rounded-lg text-text-muted hover:text-primary-800 hover:bg-primary-500/10 transition-colors" title="Cambiar rol" aria-label={`Editar rol de ${u.nombre}`}>
                          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(u)}
                          disabled={deleteUser.isPending && deleteTarget?.id === u.id}
                          className="p-1.5 rounded-lg text-text-muted hover:text-red-dark hover:bg-red/10 disabled:opacity-50 transition-colors"
                          aria-label={`Eliminar usuario ${u.nombre}`}
                        >
                          {deleteUser.isPending && deleteTarget?.id === u.id
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            : <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          }
                        </button>
                      </div>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 text-[0.65rem] font-semibold text-text-muted"
                        title={u.id === currentUser?.id ? 'No puedes gestionar tu propia cuenta' : 'Solo el Super Administrador gestiona cuentas de administrador'}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        Protegido
                      </span>
                    )}
                  </td>
                </tr>
              ) })}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={page}
          totalPages={data?.meta?.pages ?? 1}
          total={data?.meta?.total ?? 0}
          pageSize={PAGE_SIZE}
          onPage={setPage}
        />
      </Card3D>

      {/* User detail drawer */}
      <AnimatePresence>
        {detailUser && <UserDrawer user={detailUser} onClose={() => setDetailUser(null)} />}
      </AnimatePresence>

      {/* Revisión de solicitud de acceso */}
      <AnimatePresence>
        {revisionUser && (
          <RevisionSolicitud
            user={revisionUser}
            rolesAprobables={rolesAprobables}
            puedeResolver={canManageRow(revisionUser)}
            onClose={() => setRevisionUser(null)}
            onResolved={(mensaje) => toast(mensaje, 'success')}
          />
        )}
      </AnimatePresence>

      {/* Invite modal */}
      <AnimatePresence>
        {showInvite && <InviteModal onClose={() => setShowInvite(false)} assignableRoles={rolesCreables} />}
      </AnimatePresence>

      {/* Create/Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
            role="dialog" aria-modal="true" aria-labelledby="modal-rol-title"
            onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false) }}
          >
            <motion.div {...panelAnim} className="bg-[var(--card-bg)] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
              <div className="flex items-center justify-between px-6 py-5 border-b border-border">
                <div>
                  <h3 id="modal-rol-title" className="text-base font-bold text-text">Cambiar Rol</h3>
                  {editingUser && <p className="text-xs text-text-muted mt-0.5">{editingUser.nombre}</p>}
                </div>
                <button onClick={() => setShowModal(false)} aria-label="Cerrar modal" className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-bg-alt transition-colors">
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <form onSubmit={handleSave} className="p-6 space-y-4" noValidate>
                <div className="bg-bg-alt/60 rounded-xl px-4 py-3 text-xs text-text-muted border border-border/50">
                  El rol determina los permisos del usuario. Para activar o desactivar una cuenta usa el botón de estado en la tabla.
                </div>
                <div>
                  <label htmlFor="select-rol" className="block text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-1.5">Rol</label>
                  <select
                    id="select-rol"
                    value={form.rol}
                    onChange={(e) => { setForm((f) => ({ ...f, rol: e.target.value })); setFormErrors({}) }}
                    aria-describedby={formErrors.rol ? 'error-rol' : undefined}
                    className={`w-full px-3 py-2.5 bg-[var(--card-bg)] border rounded-lg text-sm focus:outline-none focus:border-primary-800 focus:ring-2 focus:ring-primary-800/10 transition ${formErrors.rol ? 'border-red-400' : 'border-border'}`}
                  >
                    {assignableRoles.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                  {formErrors.rol && (
                    <p id="error-rol" role="alert" className="text-xs text-red-500 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" aria-hidden="true" />{formErrors.rol}
                    </p>
                  )}
                </div>
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-2.5 border border-border rounded-lg text-sm font-semibold text-text-muted hover:border-primary-800 hover:text-primary-800 transition-colors">Cancelar</button>
                  <button type="submit" disabled={updateRol.isPending} className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 bg-primary-800 text-white rounded-lg text-sm font-semibold hover:bg-primary-700 disabled:opacity-60 transition-colors">
                    {updateRol.isPending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
                    {updateRol.isPending ? 'Guardando…' : 'Guardar Cambios'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ToastContainer toasts={toasts} dismiss={dismiss} />

      {/* Delete confirm */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div {...panelAnim} className="bg-[var(--card-bg)] rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
              <div className="w-12 h-12 bg-red/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-5 h-5 text-red-dark" />
              </div>
              <h3 className="text-base font-bold text-text mb-2">Eliminar Usuario</h3>
              <p className="text-sm text-text-muted mb-6">
                ¿Seguro que deseas eliminar a <strong className="text-text">{deleteTarget.nombre}</strong>? Esta acción no se puede deshacer.
              </p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteTarget(null)} disabled={deleteUser.isPending} className="flex-1 py-2.5 border border-border rounded-lg text-sm font-semibold text-text-muted hover:border-primary-800 disabled:opacity-50 transition-colors">Cancelar</button>
                <button
                  onClick={confirmDelete}
                  disabled={deleteUser.isPending}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-60 transition-colors"
                >
                  {deleteUser.isPending
                    ? <><Loader2 className="w-4 h-4 animate-spin" />Eliminando...</>
                    : 'Eliminar'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
