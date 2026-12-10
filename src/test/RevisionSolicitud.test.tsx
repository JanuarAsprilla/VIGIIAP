import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement, type ReactNode } from 'react'
import RevisionSolicitud from '@/pages/admin/usuarios/RevisionSolicitud'
import { requisitosSolicitud } from '@/pages/admin/usuarios/requisitosSolicitud'
import Usuarios from '@/pages/admin/Usuarios'
import type { UsuarioData } from '@/hooks/useUsuarios'

vi.mock('framer-motion', () => {
  const cache = new Map<string, (p: Record<string, unknown>) => ReactNode>()
  const motion = new Proxy({}, {
    get: (_t, tag: string) => {
      if (!cache.has(tag)) {
        cache.set(tag, ({ children, ...p }: Record<string, unknown>) => createElement(tag, p, children as ReactNode))
      }
      return cache.get(tag)
    },
  })
  return { motion, AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</> }
})

vi.mock('@/components/ui/Card3D', () => ({
  default: ({ children, className }: { children: ReactNode; className?: string }) =>
    <div className={className}>{children}</div>,
}))

vi.mock('@/hooks/useUsuarios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useUsuarios')>()
  return {
    ...actual,
    useUsuariosList: vi.fn(),
    useCreateUsuario: vi.fn(),
    useUpdateUsuarioRol: vi.fn(),
    useToggleActivo: vi.fn(),
    useDeleteUsuario: vi.fn(),
    useResolverSolicitud: vi.fn(),
  }
})
import {
  useUsuariosList, useCreateUsuario, useUpdateUsuarioRol, useToggleActivo, useDeleteUsuario, useResolverSolicitud,
} from '@/hooks/useUsuarios'

const authMock = { user: { id: 'me', role: 'Administrador SIG' }, isSuperAdmin: false }
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => authMock }))

const ROLES_APROBABLES = ['Investigador', 'Técnico SIG', 'Funcionario Institucional', 'Público']

function solicitud(overrides: Partial<UsuarioData> = {}): UsuarioData {
  return {
    id: 'u1', nombre: 'Ana Restrepo', correo: 'ana@universidad.edu.co',
    rol: 'Público', rolBackend: 'publico', estado: 'Inactivo', activo: false,
    emailVerified: true,
    motivoAcceso: 'Necesito consultar la cartografía de cuencas para mi tesis de maestría.',
    rolSolicitado: 'Investigador', rolSolicitadoBackend: 'investigador',
    initials: 'AR', institucion: 'Universidad Tecnológica del Chocó',
    ultimoAcceso: '10 dic 2026', creado_en: '2026-12-09T10:00:00Z',
    tipoAcceso: 'Externo', metodoRegistro: 'formulario',
    terminosAceptadosEn: '2026-12-09T10:00:00Z', terminosVersion: '2026-11',
    perfilCompleto: true, pendiente: true, decision: null, decisionEn: null, motivoRechazo: '',
    ...overrides,
  } as UsuarioData
}

const mutateAsync = vi.fn()

function montar(user: UsuarioData, extra: Partial<React.ComponentProps<typeof RevisionSolicitud>> = {}) {
  const props = {
    user,
    rolesAprobables: ROLES_APROBABLES,
    puedeResolver: true,
    onClose: vi.fn(),
    onResolved: vi.fn(),
    ...extra,
  }
  render(<RevisionSolicitud {...props} />)
  return props
}

beforeEach(() => {
  vi.clearAllMocks()
  authMock.user = { id: 'me', role: 'Administrador SIG' }
  authMock.isSuperAdmin = false
  mutateAsync.mockResolvedValue({})
  vi.mocked(useResolverSolicitud).mockReturnValue({ mutateAsync, isPending: false } as unknown as ReturnType<typeof useResolverSolicitud>)
})

describe('requisitosSolicitud()', () => {
  test('marca todo en orden cuando el formulario está completo', () => {
    const lista = requisitosSolicitud(solicitud())
    expect(lista.map((r) => r.clave)).toEqual(['correo', 'terminos', 'institucion', 'motivo'])
    expect(lista.every((r) => r.cumple)).toBe(true)
  })

  test('señala lo que falta: correo sin verificar, sin institución, motivo breve y sin términos', () => {
    const lista = requisitosSolicitud(solicitud({
      emailVerified: false, institucion: '  ', motivoAcceso: 'Quiero acceso', terminosAceptadosEn: null,
    }))
    expect(lista.filter((r) => !r.cumple).map((r) => r.clave)).toEqual(['correo', 'terminos', 'institucion', 'motivo'])
    expect(lista.find((r) => r.clave === 'motivo')?.detalle).toMatch(/muy breve/)
  })

  test('sin motivo lo dice distinto a un motivo breve', () => {
    const lista = requisitosSolicitud(solicitud({ motivoAcceso: '' }))
    expect(lista.find((r) => r.clave === 'motivo')?.detalle).toMatch(/No escribió/)
  })

  test('para cuentas de Google/Microsoft añade "Perfil completado"', () => {
    const lista = requisitosSolicitud(solicitud({ metodoRegistro: 'google', perfilCompleto: false }))
    const perfil = lista.find((r) => r.clave === 'perfil')
    expect(perfil?.cumple).toBe(false)
    expect(perfil?.detalle).toMatch(/no llenó/)
  })

  test('para el formulario tradicional no pide perfil completado', () => {
    expect(requisitosSolicitud(solicitud()).some((r) => r.clave === 'perfil')).toBe(false)
  })
})

describe('RevisionSolicitud — qué ve el administrador', () => {
  test('muestra el formulario completo tal como lo llenó la persona', () => {
    montar(solicitud())
    const dialogo = screen.getByRole('dialog', { name: /Ana Restrepo/ })
    expect(within(dialogo).getByText('ana@universidad.edu.co')).toBeInTheDocument()
    // Aparece en el formulario y en el detalle del requisito "Institución indicada".
    expect(within(dialogo).getAllByText('Universidad Tecnológica del Chocó')).toHaveLength(2)
    expect(within(dialogo).getByText(/tesis de maestría/)).toBeInTheDocument()
    expect(within(dialogo).getByText('Formulario de registro')).toBeInTheDocument()
    expect(within(dialogo).getByText('Externo')).toBeInTheDocument()
    expect(within(dialogo).getAllByText('Investigador').length).toBeGreaterThan(0)
  })

  test('indica cómo se registró cuando fue con Google', () => {
    montar(solicitud({ metodoRegistro: 'google' }))
    expect(screen.getByText('Cuenta de Google')).toBeInTheDocument()
  })

  test('resume cuántos requisitos están por revisar', () => {
    montar(solicitud({ emailVerified: false, institucion: '' }))
    expect(screen.getByText('2 por revisar')).toBeInTheDocument()
  })

  test('dice "Todo en orden" cuando cumple todos los requisitos', () => {
    montar(solicitud())
    expect(screen.getByText('Todo en orden')).toBeInTheDocument()
  })

  test('avisa cuando no escribió motivo ni institución', () => {
    montar(solicitud({ motivoAcceso: '', institucion: '', rolSolicitado: null }))
    expect(screen.getByText('No escribió un motivo.', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('No indicada')).toBeInTheDocument()
    expect(screen.getByText('No pidió un rol específico')).toBeInTheDocument()
  })

  test('Escape y el botón cerrar cierran el panel', async () => {
    const user = userEvent.setup()
    const { onClose } = montar(solicitud())
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Cerrar revisión' }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})

describe('RevisionSolicitud — aprobar', () => {
  test('aprueba con el rol que pidió la persona y avisa del resultado', async () => {
    const user = userEvent.setup()
    const { onClose, onResolved } = montar(solicitud())

    await user.click(screen.getByRole('button', { name: /Aprobar acceso/ }))

    expect(mutateAsync).toHaveBeenCalledWith({ id: 'u1', decision: 'aprobar', rol: 'Investigador' })
    expect(onResolved).toHaveBeenCalledWith(expect.stringContaining('aprobado como Investigador'))
    expect(onClose).toHaveBeenCalled()
  })

  test('permite aprobar con otro rol y avisa que cambia lo pedido', async () => {
    const user = userEvent.setup()
    montar(solicitud())

    await user.selectOptions(screen.getByLabelText('Rol a asignar al aprobar'), 'Técnico SIG')
    expect(screen.getByText(/Pidió Investigador\. Se aprobará como Técnico SIG/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Aprobar acceso/ }))

    expect(mutateAsync).toHaveBeenCalledWith({ id: 'u1', decision: 'aprobar', rol: 'Técnico SIG' })
  })

  test('sin rol pedido parte del rol actual de la cuenta', async () => {
    const user = userEvent.setup()
    montar(solicitud({ rolSolicitado: null, rolSolicitadoBackend: null }))

    await user.click(screen.getByRole('button', { name: /Aprobar acceso/ }))

    expect(mutateAsync).toHaveBeenCalledWith({ id: 'u1', decision: 'aprobar', rol: 'Público' })
  })

  test('si el servidor falla muestra el error y deja el panel abierto', async () => {
    const user = userEvent.setup()
    mutateAsync.mockRejectedValueOnce(new Error('Esta solicitud ya fue resuelta'))
    const { onClose, onResolved } = montar(solicitud())

    await user.click(screen.getByRole('button', { name: /Aprobar acceso/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Esta solicitud ya fue resuelta')
    expect(onClose).not.toHaveBeenCalled()
    expect(onResolved).not.toHaveBeenCalled()
  })
})

describe('RevisionSolicitud — rechazar', () => {
  test('exige un motivo de al menos 10 caracteres antes de confirmar', async () => {
    const user = userEvent.setup()
    montar(solicitud())

    await user.click(screen.getByRole('button', { name: /Rechazar…/ }))
    const confirmar = screen.getByRole('button', { name: /Confirmar rechazo/ })
    expect(confirmar).toBeDisabled()

    await user.type(screen.getByRole('textbox', { name: 'Motivo del rechazo' }), 'corto')
    expect(confirmar).toBeDisabled()
    expect(screen.getByText(/Escribe al menos 10 caracteres \(5\/10\)/)).toBeInTheDocument()
  })

  test('envía el motivo sin espacios sobrantes y avisa a la persona', async () => {
    const user = userEvent.setup()
    const { onClose, onResolved } = montar(solicitud())

    await user.click(screen.getByRole('button', { name: /Rechazar…/ }))
    await user.type(screen.getByRole('textbox', { name: 'Motivo del rechazo' }), '  No pudimos verificar tu institución.  ')
    await user.click(screen.getByRole('button', { name: /Confirmar rechazo/ }))

    expect(mutateAsync).toHaveBeenCalledWith({ id: 'u1', decision: 'rechazar', motivo: 'No pudimos verificar tu institución.' })
    expect(onResolved).toHaveBeenCalledWith(expect.stringContaining('rechazada'))
    expect(onClose).toHaveBeenCalled()
  })

  test('Volver regresa a la aprobación sin enviar nada', async () => {
    const user = userEvent.setup()
    montar(solicitud())

    await user.click(screen.getByRole('button', { name: /Rechazar…/ }))
    await user.click(screen.getByRole('button', { name: 'Volver' }))

    expect(screen.getByRole('button', { name: /Aprobar acceso/ })).toBeInTheDocument()
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  test('muestra el error del servidor al rechazar', async () => {
    const user = userEvent.setup()
    mutateAsync.mockRejectedValueOnce(new Error('No se pudo rechazar la solicitud'))
    montar(solicitud())

    await user.click(screen.getByRole('button', { name: /Rechazar…/ }))
    await user.type(screen.getByRole('textbox', { name: 'Motivo del rechazo' }), 'Motivo suficientemente largo')
    await user.click(screen.getByRole('button', { name: /Confirmar rechazo/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo rechazar')
  })
})

describe('RevisionSolicitud — solicitudes ya resueltas o sin permiso', () => {
  test('una solicitud aprobada muestra la decisión y no ofrece acciones', () => {
    montar(solicitud({ pendiente: false, decision: 'aprobada', decisionEn: '2026-12-10T08:00:00Z', activo: true }))
    expect(screen.getByRole('status')).toHaveTextContent('Solicitud aprobada')
    expect(screen.queryByRole('button', { name: /Aprobar acceso/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Rechazar…/ })).not.toBeInTheDocument()
  })

  test('una solicitud rechazada muestra el motivo que se le comunicó', () => {
    montar(solicitud({ pendiente: false, decision: 'rechazada', motivoRechazo: 'No pudimos verificar tu vínculo.' }))
    expect(screen.getByRole('status')).toHaveTextContent('Solicitud rechazada')
    expect(screen.getByRole('status')).toHaveTextContent('No pudimos verificar tu vínculo.')
  })

  test('sin permiso para resolver no aparecen las acciones y se explica por qué', () => {
    montar(solicitud(), { puedeResolver: false })
    expect(screen.queryByRole('button', { name: /Aprobar acceso/ })).not.toBeInTheDocument()
    expect(screen.getByText(/No puedes resolver esta solicitud/)).toBeInTheDocument()
  })
})

describe('Usuarios (admin) — bandeja de solicitudes', () => {
  beforeEach(() => {
    vi.mocked(useCreateUsuario).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as unknown as ReturnType<typeof useCreateUsuario>)
    vi.mocked(useUpdateUsuarioRol).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as unknown as ReturnType<typeof useUpdateUsuarioRol>)
    vi.mocked(useToggleActivo).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as unknown as ReturnType<typeof useToggleActivo>)
    vi.mocked(useDeleteUsuario).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as unknown as ReturnType<typeof useDeleteUsuario>)
  })

  function listaConPendientes(pendientes: number, usuarios: UsuarioData[]) {
    vi.mocked(useUsuariosList).mockReturnValue({
      data: { data: usuarios, meta: { total: usuarios.length }, pendientes },
    } as unknown as ReturnType<typeof useUsuariosList>)
  }

  test('avisa cuántas solicitudes esperan revisión', () => {
    listaConPendientes(3, [solicitud()])
    render(<Usuarios />)
    expect(screen.getByText(/solicitudes de acceso esperan/)).toBeInTheDocument()
  })

  test('usa el singular con una sola solicitud', () => {
    listaConPendientes(1, [solicitud()])
    render(<Usuarios />)
    expect(screen.getByText(/solicitud de acceso espera/)).toBeInTheDocument()
  })

  test('sin pendientes no muestra el aviso', () => {
    listaConPendientes(0, [solicitud({ pendiente: false })])
    render(<Usuarios />)
    expect(screen.queryByText(/esperan tu revisión|espera tu revisión/)).not.toBeInTheDocument()
  })

  test('"Ver solo pendientes" pide al servidor solo las pendientes', async () => {
    const user = userEvent.setup()
    listaConPendientes(2, [solicitud()])
    render(<Usuarios />)

    await user.click(screen.getByRole('button', { name: 'Ver solo pendientes' }))

    expect(vi.mocked(useUsuariosList).mock.lastCall?.[0]).toMatchObject({ pendientes: 'true' })
    expect(screen.getByRole('button', { name: 'Ver todos los usuarios' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('el botón Revisar abre el panel de la solicitud', async () => {
    const user = userEvent.setup()
    listaConPendientes(1, [solicitud()])
    render(<Usuarios />)

    await user.click(screen.getByRole('button', { name: /Revisar solicitud de Ana Restrepo/ }))

    expect(screen.getByRole('dialog', { name: /Ana Restrepo/ })).toBeInTheDocument()
  })

  test('una cuenta sin solicitud pendiente no muestra el botón Revisar', () => {
    listaConPendientes(0, [solicitud({ pendiente: false, activo: true, estado: 'Activo', rolSolicitado: null })])
    render(<Usuarios />)
    expect(screen.queryByRole('button', { name: /Revisar solicitud/ })).not.toBeInTheDocument()
  })

  test('una solicitud rechazada permite ver el motivo desde la tabla', async () => {
    const user = userEvent.setup()
    listaConPendientes(0, [solicitud({ pendiente: false, decision: 'rechazada', motivoRechazo: 'Sin vínculo verificable', rolSolicitado: null })])
    render(<Usuarios />)

    await user.click(screen.getByRole('button', { name: /Solicitud rechazada/ }))

    expect(screen.getByRole('status')).toHaveTextContent('Sin vínculo verificable')
  })
})
