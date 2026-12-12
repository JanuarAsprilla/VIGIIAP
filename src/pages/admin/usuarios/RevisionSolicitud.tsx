import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  X, CheckCircle, XCircle, Clock, Loader2, AlertCircle, Mail, Building2,
  ShieldCheck, FileText, UserCheck, UserX,
} from 'lucide-react'
import { drawerAnim } from '@/lib/animations'
import { formatDate } from '@/lib/dateUtils'
import { useResolverSolicitud, type UsuarioData, type MetodoRegistro } from '@/hooks/useUsuarios'
import { requisitosSolicitud, MOTIVO_RECHAZO_MIN, MOTIVO_RECHAZO_MAX } from './requisitosSolicitud'

const METODO_LABEL: Record<MetodoRegistro, string> = {
  formulario: 'Formulario de registro',
  google:     'Cuenta de Google',
  microsoft:  'Cuenta de Microsoft',
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="bg-bg-alt rounded-xl p-3">
      <dt className="text-[0.6rem] font-bold uppercase tracking-wider text-text-muted mb-1">{etiqueta}</dt>
      <dd className="text-xs font-semibold text-text break-words">{children}</dd>
    </div>
  )
}

interface RevisionSolicitudProps {
  user: UsuarioData
  /** Roles que el administrador puede asignar al aprobar (sin Administrador SIG). */
  rolesAprobables: string[]
  /** false si es la propia cuenta o una cuenta que este administrador no gestiona. */
  puedeResolver: boolean
  onClose: () => void
  onResolved: (mensaje: string) => void
}

export default function RevisionSolicitud({ user, rolesAprobables, puedeResolver, onClose, onResolved }: RevisionSolicitudProps) {
  const resolver = useResolverSolicitud()
  const rolPedido = user.rolSolicitado && rolesAprobables.includes(user.rolSolicitado) ? user.rolSolicitado : null
  const [rolElegido, setRolElegido] = useState(rolPedido ?? (rolesAprobables.includes(user.rol) ? user.rol : rolesAprobables[0] ?? ''))
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [onClose])

  const requisitos = requisitosSolicitud(user)
  const faltantes = requisitos.filter((r) => !r.cumple).length
  const motivoLimpio = motivo.trim()
  const motivoValido = motivoLimpio.length >= MOTIVO_RECHAZO_MIN
  const resuelta = user.decision !== null
  const cambiaElRolPedido = rolPedido !== null && rolElegido !== rolPedido

  const aprobar = async () => {
    setError('')
    try {
      await resolver.mutateAsync({ id: user.id, decision: 'aprobar', rol: rolElegido })
      onResolved(`Acceso de ${user.nombre} aprobado como ${rolElegido}. Se le avisó por correo.`)
      onClose()
    } catch (err) {
      setError((err as Error)?.message || 'No se pudo aprobar la solicitud')
    }
  }

  const rechazar = async () => {
    if (!motivoValido) return
    setError('')
    try {
      await resolver.mutateAsync({ id: user.id, decision: 'rechazar', motivo: motivoLimpio })
      onResolved(`Solicitud de ${user.nombre} rechazada. Se le envió el motivo por correo.`)
      onClose()
    } catch (err) {
      setError((err as Error)?.message || 'No se pudo rechazar la solicitud')
    }
  }

  return (
    <>
      <motion.div
        key="overlay-revision"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <motion.aside
        key="drawer-revision"
        {...drawerAnim}
        role="dialog" aria-modal="true" aria-labelledby="revision-titulo"
        className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-lg bg-[var(--card-bg)] shadow-2xl flex flex-col"
      >
        <header className="px-6 py-5 border-b border-border bg-gradient-to-br from-primary-50 to-white">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-primary-600 to-primary-900 rounded-2xl flex items-center justify-center shadow-md shrink-0">
                <span className="text-white text-base font-bold">{user.initials}</span>
              </div>
              <div>
                <p className="text-[0.65rem] font-bold uppercase tracking-widest text-text-muted">Solicitud de acceso</p>
                <h3 id="revision-titulo" className="text-base font-bold text-text leading-tight">{user.nombre}</h3>
              </div>
            </div>
            <button onClick={onClose} aria-label="Cerrar revisión" className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-bg-alt transition-colors">
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-text-muted"><Mail className="w-3.5 h-3.5" aria-hidden="true" />{user.correo}</p>
        </header>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {resuelta && (
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 text-xs ${user.decision === 'aprobada' ? 'border-primary-500/30 bg-primary-500/8 text-primary-700' : 'border-red/30 bg-red/8 text-red-dark'}`}
            >
              <p className="font-bold flex items-center gap-1.5">
                {user.decision === 'aprobada' ? <UserCheck className="w-4 h-4" aria-hidden="true" /> : <UserX className="w-4 h-4" aria-hidden="true" />}
                {user.decision === 'aprobada' ? 'Solicitud aprobada' : 'Solicitud rechazada'}
                {user.decisionEn && <span className="font-medium"> · {formatDate(user.decisionEn)}</span>}
              </p>
              {user.decision === 'rechazada' && user.motivoRechazo && (
                <p className="mt-1.5 leading-relaxed">Motivo comunicado: {user.motivoRechazo}</p>
              )}
            </div>
          )}

          <section aria-labelledby="revision-formulario">
            <h4 id="revision-formulario" className="flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-2.5">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />Lo que la persona llenó
            </h4>
            <dl className="grid grid-cols-2 gap-3">
              <Dato etiqueta="Nombre completo">{user.nombre}</Dato>
              <Dato etiqueta="Registrada">{formatDate(user.creado_en)}</Dato>
              <Dato etiqueta="Institución">
                {user.institucion ? <span className="inline-flex items-center gap-1"><Building2 className="w-3 h-3" aria-hidden="true" />{user.institucion}</span> : <span className="text-text-muted font-normal">No indicada</span>}
              </Dato>
              <Dato etiqueta="Tipo de acceso">{user.tipoAcceso}</Dato>
              <Dato etiqueta="Rol que solicita">{user.rolSolicitado ?? <span className="text-text-muted font-normal">No pidió un rol específico</span>}</Dato>
              <Dato etiqueta="Cómo se registró">{METODO_LABEL[user.metodoRegistro]}</Dato>
            </dl>
            <div className="bg-bg-alt rounded-xl p-3 mt-3">
              <p className="text-[0.6rem] font-bold uppercase tracking-wider text-text-muted mb-1">Motivo de acceso</p>
              {user.motivoAcceso
                ? <p className="text-xs text-text leading-relaxed whitespace-pre-wrap break-words">{user.motivoAcceso}</p>
                : <p className="text-xs text-text-muted">No escribió un motivo.</p>}
            </div>
          </section>

          <section aria-labelledby="revision-requisitos">
            <h4 id="revision-requisitos" className="flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-2.5">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />Requisitos para aprobar
              <span className={`ml-auto normal-case tracking-normal font-semibold ${faltantes === 0 ? 'text-primary-600' : 'text-gold-500'}`}>
                {faltantes === 0 ? 'Todo en orden' : `${faltantes} por revisar`}
              </span>
            </h4>
            <ul className="space-y-2">
              {requisitos.map((r) => (
                <li key={r.clave} className="flex items-start gap-2.5 text-xs">
                  {r.cumple
                    ? <CheckCircle className="w-4 h-4 text-primary-500 shrink-0 mt-px" aria-label="Cumple" />
                    : <AlertCircle className="w-4 h-4 text-gold-500 shrink-0 mt-px" aria-label="Por revisar" />}
                  <span>
                    <span className="font-semibold text-text">{r.etiqueta}</span>
                    <span className="block text-text-muted leading-relaxed">{r.detalle}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-[0.65rem] text-text-muted mt-3">Estos puntos son una guía: la decisión es tuya aunque falte alguno.</p>
          </section>

          {!resuelta && puedeResolver && !rechazando && (
            <section aria-labelledby="revision-aprobar">
              <h4 id="revision-aprobar" className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-2.5">Rol al aprobar</h4>
              <select
                value={rolElegido}
                onChange={(e) => setRolElegido(e.target.value)}
                aria-label="Rol a asignar al aprobar"
                className="w-full px-3 py-2.5 bg-[var(--card-bg)] border border-border rounded-lg text-sm focus:outline-none focus:border-primary-800 focus:ring-2 focus:ring-primary-800/10 transition"
              >
                {rolesAprobables.map((r) => <option key={r} value={r}>{r}{r === rolPedido ? ' (el que pidió)' : ''}</option>)}
              </select>
              {cambiaElRolPedido && (
                <p className="text-[0.7rem] text-gold-500 mt-2 flex items-start gap-1.5">
                  <Clock className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
                  Pidió {rolPedido}. Se aprobará como {rolElegido} y se le avisará por correo.
                </p>
              )}
            </section>
          )}

          {!resuelta && puedeResolver && rechazando && (
            <section aria-labelledby="revision-rechazo">
              <h4 id="revision-rechazo" className="text-[0.65rem] font-bold uppercase tracking-wider text-text-muted mb-2.5">Motivo del rechazo</h4>
              <textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value.slice(0, MOTIVO_RECHAZO_MAX))}
                rows={4}
                autoFocus
                aria-label="Motivo del rechazo"
                aria-describedby="rechazo-ayuda"
                placeholder="Explica con claridad por qué no se aprueba. La persona lo recibirá por correo."
                className="w-full px-3 py-2.5 bg-[var(--card-bg)] border border-border rounded-lg text-sm focus:outline-none focus:border-primary-800 focus:ring-2 focus:ring-primary-800/10 transition resize-none"
              />
              <p id="rechazo-ayuda" className={`text-[0.65rem] mt-1 ${motivoValido ? 'text-text-muted' : 'text-gold-500'}`}>
                {motivoValido ? `${motivoLimpio.length}/${MOTIVO_RECHAZO_MAX}` : `Escribe al menos ${MOTIVO_RECHAZO_MIN} caracteres (${motivoLimpio.length}/${MOTIVO_RECHAZO_MIN}).`}
              </p>
            </section>
          )}

          {!resuelta && !puedeResolver && (
            <p className="text-xs text-text-muted flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />No puedes resolver esta solicitud desde tu cuenta.
            </p>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-500 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />{error}
            </p>
          )}
        </div>

        {!resuelta && puedeResolver && (
          <footer className="px-6 py-4 border-t border-border flex gap-3">
            {rechazando ? (
              <>
                <button
                  onClick={() => { setRechazando(false); setError('') }}
                  disabled={resolver.isPending}
                  className="flex-1 py-2.5 border border-border rounded-lg text-sm font-semibold text-text-muted hover:border-primary-800 disabled:opacity-50 transition-colors"
                >
                  Volver
                </button>
                <button
                  onClick={rechazar}
                  disabled={!motivoValido || resolver.isPending}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50 transition-colors"
                >
                  {resolver.isPending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <XCircle className="w-4 h-4" aria-hidden="true" />}
                  Confirmar rechazo
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => { setRechazando(true); setError('') }}
                  disabled={resolver.isPending}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 border border-red-300 text-red-dark rounded-lg text-sm font-semibold hover:bg-red/10 disabled:opacity-50 transition-colors"
                >
                  <XCircle className="w-4 h-4" aria-hidden="true" />Rechazar…
                </button>
                <button
                  onClick={aprobar}
                  disabled={resolver.isPending || !rolElegido}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 bg-primary-800 text-white rounded-lg text-sm font-semibold hover:bg-primary-700 disabled:opacity-60 transition-colors"
                >
                  {resolver.isPending ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <CheckCircle className="w-4 h-4" aria-hidden="true" />}
                  Aprobar acceso
                </button>
              </>
            )}
          </footer>
        )}
      </motion.aside>
    </>
  )
}
