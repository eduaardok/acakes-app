import { useState } from "react";
import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";
import { useUsuariosSistema, type UsuarioSistema } from "../hooks/useUsuariosSistema";
import { SistemaLayout } from "../components/SistemaLayout";
import { generarPassword, MIN_PASSWORD_ADMIN } from "../lib/password";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Button } from "../components/Button";
import { PasswordInput } from "../components/PasswordInput";
import { Skeleton } from "../components/Skeleton";
import { AlertTriangleIcon } from "../components/icons";
import { ROLES_USUARIO, ROL_LABEL, getIdAdmin, type RolUsuario } from "../lib/authAdmin";
import { LOCALE } from "../negocio";


const inputBase =
    "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-pink-600/25";

const ACCION =
    "inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-sm font-semibold text-gray-700 ring-1 ring-black/10 transition-[background-color,transform] duration-150 ease-out hover:bg-gray-50 active:scale-[0.97] active:duration-100";

/** Badge de rol — brand-purple para SYSTEM_ADMIN, gris neutro para ADMIN. */
function RoleBadge({ role }: { role: RolUsuario }) {
    const esSistema = role === "SYSTEM_ADMIN";
    return (
        <span
            className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                esSistema
                    ? "bg-brand-purple-50 text-brand-purple-700"
                    : "bg-gray-100 text-gray-600"
            }`}
        >
            {ROL_LABEL[role]}
        </span>
    );
}

const formatoFecha = (iso: string) =>
    new Date(iso).toLocaleDateString(LOCALE, {
        day: "numeric",
        month: "short",
        year: "numeric",
    });

const formatoFechaHora = (iso: string) =>
    new Date(iso).toLocaleString(LOCALE, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function SistemaUsuarios() {
    usePageTitle("Usuarios del sistema");
    const { usuarios, loading, error, crear, cambiarRole, restablecerPassword, cerrarSesiones, eliminar } =
        useUsuariosSistema();

    // El backend igual impide borrarse o quitarse el rol a uno mismo; aquí solo se evita ofrecerlo.
    const idPropio = getIdAdmin();

    const [mostrarForm, setMostrarForm] = useState(false);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [rolNuevo, setRolNuevo] = useState<RolUsuario>("ADMIN");
    const [creando, setCreando] = useState(false);
    const [errorForm, setErrorForm] = useState<string | null>(null);
    const [ok, setOk] = useState<string | null>(null);

    const [aCambiarRole, setACambiarRole] = useState<{
        usuario: UsuarioSistema;
        nuevoRole: RolUsuario;
    } | null>(null);
    const [aEliminar, setAEliminar] = useState<UsuarioSistema | null>(null);
    const [aRestablecer, setARestablecer] = useState<UsuarioSistema | null>(null);
    const [claveNueva, setClaveNueva] = useState("");
    const [aCerrarSesiones, setACerrarSesiones] = useState<UsuarioSistema | null>(null);
    const [accionEnCurso, setAccionEnCurso] = useState(false);
    const [errorAccion, setErrorAccion] = useState<string | null>(null);

    const handleCrear = async () => {
        setErrorForm(null);
        setOk(null);

        if (!email.trim()) {
            setErrorForm("Escribe el usuario");
            return;
        }
        if (password.length < MIN_PASSWORD_ADMIN) {
            setErrorForm(`La contraseña debe tener al menos ${MIN_PASSWORD_ADMIN} caracteres`);
            return;
        }

        setCreando(true);
        try {
            await crear({ email: email.trim(), password, role: rolNuevo });
            setEmail("");
            setPassword("");
            setRolNuevo("ADMIN");
            setMostrarForm(false);
            setOk("Usuario creado");
        } catch (err) {
            // Mensaje real del backend (ej. "Ya existe un usuario con ese email").
            setErrorForm(err instanceof Error ? err.message : "Error al crear el usuario");
        } finally {
            setCreando(false);
        }
    };

    const confirmarCambioRole = async () => {
        if (!aCambiarRole) return;
        setAccionEnCurso(true);
        setErrorAccion(null);
        setOk(null);
        try {
            await cambiarRole(aCambiarRole.usuario.id, aCambiarRole.nuevoRole);
            setOk(`Rol actualizado a ${ROL_LABEL[aCambiarRole.nuevoRole]}`);
            setACambiarRole(null);
        } catch (err) {
            // Los 400 de regla de negocio (auto-degradación, último
            // SYSTEM_ADMIN) traen el texto que hay que mostrar tal cual.
            setErrorAccion(err instanceof Error ? err.message : "No se pudo cambiar el rol");
        } finally {
            setAccionEnCurso(false);
        }
    };

    const confirmarEliminar = async () => {
        if (!aEliminar) return;
        setAccionEnCurso(true);
        setErrorAccion(null);
        setOk(null);
        try {
            await eliminar(aEliminar.id);
            setOk("Usuario eliminado");
            setAEliminar(null);
        } catch (err) {
            // Idem: auto-eliminación y "último SYSTEM_ADMIN" llegan con mensaje.
            setErrorAccion(err instanceof Error ? err.message : "No se pudo eliminar el usuario");
        } finally {
            setAccionEnCurso(false);
        }
    };

    const ejecutar = async (accion: () => Promise<void>, mensajeOk: string, mensajeError: string) => {
        setAccionEnCurso(true);
        setErrorAccion(null);
        setOk(null);
        try {
            await accion();
            setOk(mensajeOk);
            cerrarDialogos();
        } catch (err) {
            setErrorAccion(err instanceof Error ? err.message : mensajeError);
        } finally {
            setAccionEnCurso(false);
        }
    };

    const confirmarRestablecer = () => {
        if (!aRestablecer) return;
        if (claveNueva.length < MIN_PASSWORD_ADMIN) {
            setErrorAccion(`La contraseña debe tener al menos ${MIN_PASSWORD_ADMIN} caracteres`);
            return;
        }
        void ejecutar(
            () => restablecerPassword(aRestablecer.id, claveNueva),
            `Contraseña de ${aRestablecer.email} cambiada. Tiene que volver a ingresar.`,
            "No se pudo cambiar la contraseña"
        );
    };

    const cerrarDialogos = () => {
        setARestablecer(null);
        setClaveNueva("");
        setACerrarSesiones(null);
        setACambiarRole(null);
        setAEliminar(null);
        setErrorAccion(null);
    };

    return (
        <SistemaLayout>
            <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Usuarios del panel
                        </h2>
                        <p className="mt-1 text-xs text-gray-600">
                            Cuentas con acceso al panel de administración.
                        </p>
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                            setMostrarForm((v) => !v);
                            setErrorForm(null);
                        }}
                        className="shrink-0"
                    >
                        {mostrarForm ? "Cancelar" : "Nuevo usuario"}
                    </Button>
                </div>

                {mostrarForm && (
                    <div className="space-y-3 rounded-2xl ring-1 ring-black/5 bg-white p-4">
                        <div>
                            <label
                                htmlFor="nuevo-email"
                                className="mb-1.5 block text-sm font-medium text-gray-700"
                            >
                                Usuario o correo
                            </label>
                            <input
                                id="nuevo-email"
                                type="text"
                                autoCapitalize="none"
                                spellCheck={false}
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="off"
                                className={inputBase}
                            />
                        </div>

                        <PasswordInput
                            label="Contraseña"
                            value={password}
                            onChange={setPassword}
                            autoComplete="new-password"
                            ayuda={`Mínimo ${MIN_PASSWORD_ADMIN} caracteres.`}
                        />

                        <div>
                            <label
                                htmlFor="nuevo-role"
                                className="mb-1.5 block text-sm font-medium text-gray-700"
                            >
                                Rol
                            </label>
                            <select
                                id="nuevo-role"
                                value={rolNuevo}
                                onChange={(e) => setRolNuevo(e.target.value as RolUsuario)}
                                className={inputBase}
                            >
                                {ROLES_USUARIO.map((rol) => (
                                    <option key={rol} value={rol}>
                                        {ROL_LABEL[rol]}
                                    </option>
                                ))}
                            </select>
                            <p className="mt-1 px-0.5 text-xs text-gray-600">
                                {rolNuevo === "SYSTEM_ADMIN"
                                    ? "Podrá gestionar usuarios y roles, además del negocio."
                                    : "Acceso al negocio (pedidos, clientes, productos)."}
                            </p>
                        </div>

                        {errorForm && (
                            <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{errorForm}</p>
                        )}

                        <Button type="button" fullWidth size="sm" loading={creando} onClick={handleCrear}>
                            {creando ? "Creando..." : "Crear usuario"}
                        </Button>
                    </div>
                )}

                {ok && (
                    <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{ok}</p>
                )}

                <div className="divide-y divide-gray-100 rounded-2xl ring-1 ring-black/5 bg-white">
                    {loading && (
                        <div className="space-y-3 p-4">
                            <Skeleton className="h-4 w-2/3" />
                            <Skeleton className="h-4 w-1/2" />
                            <Skeleton className="h-4 w-3/5" />
                        </div>
                    )}

                    {!loading && error && <p className="p-4 text-sm text-red-700">{error}</p>}

                    {!loading && !error && usuarios.length === 0 && (
                        <p className="p-4 text-sm text-gray-600">No hay usuarios todavía.</p>
                    )}

                    {!loading &&
                        !error &&
                        usuarios.map((usuario) => {
                            const otroRole: RolUsuario =
                                usuario.role === "SYSTEM_ADMIN" ? "ADMIN" : "SYSTEM_ADMIN";
                            const esPropio = usuario.id === idPropio;
                            return (
                                <div key={usuario.id} className="space-y-3 px-4 py-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate text-base font-semibold text-gray-900">
                                                {usuario.email}
                                                {esPropio && <span className="font-normal text-gray-600"> (tú)</span>}
                                            </p>
                                            <p className="mt-0.5 text-sm text-gray-600">
                                                {usuario.ultimoAcceso
                                                    ? `Último acceso: ${formatoFechaHora(usuario.ultimoAcceso)}`
                                                    : "Sin accesos registrados"}
                                                {" · "}Creado el {formatoFecha(usuario.creadoEn)}
                                            </p>
                                        </div>
                                        <RoleBadge role={usuario.role} />
                                    </div>
                                    {esPropio ? (
                                        <p className="text-sm text-gray-600">
                                            Tu contraseña se cambia en{" "}
                                            <Link
                                                to="/panel/cuenta"
                                                className="font-medium text-pink-700 underline underline-offset-2"
                                            >
                                                Mi cuenta
                                            </Link>
                                            . Eso también cierra tus otras sesiones.
                                        </p>
                                    ) : (
                                        <div className="flex flex-wrap gap-2">
                                            <button type="button" className={ACCION} onClick={() => setARestablecer(usuario)}>
                                                Restablecer contraseña
                                            </button>
                                            <button type="button" className={ACCION} onClick={() => setACerrarSesiones(usuario)}>
                                                Cerrar sesiones
                                            </button>
                                            <button
                                                type="button"
                                                className={ACCION}
                                                onClick={() => setACambiarRole({ usuario, nuevoRole: otroRole })}
                                            >
                                                Cambiar rol
                                            </button>
                                            <button
                                                type="button"
                                                className={`${ACCION} text-red-700`}
                                                onClick={() => setAEliminar(usuario)}
                                            >
                                                Eliminar
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                </div>
            </section>

            {aRestablecer && (
                <ConfirmDialog
                    titulo="Restablecer contraseña"
                    textoConfirmar="Cambiar"
                    cargando={accionEnCurso}
                    error={errorAccion}
                    onConfirmar={confirmarRestablecer}
                    onCancelar={cerrarDialogos}
                >
                    <p>
                        <span className="font-medium text-gray-700">{aRestablecer.email}</span> saldrá de todos sus
                        dispositivos y entrará con la nueva.
                    </p>
                    <PasswordInput
                        label="Contraseña nueva"
                        value={claveNueva}
                        onChange={setClaveNueva}
                        autoComplete="new-password"
                        ayuda="Anótala antes de cambiarla: después no se puede ver."
                    />
                    <button type="button" className={ACCION} onClick={() => setClaveNueva(generarPassword())}>
                        Generar una
                    </button>
                    {claveNueva && (
                        <p>
                            Será: <code className="select-all break-all font-semibold text-gray-900">{claveNueva}</code>
                        </p>
                    )}
                </ConfirmDialog>
            )}

            {aCerrarSesiones && (
                <ConfirmDialog
                    titulo="Cerrar sesiones"
                    textoConfirmar="Cerrar sesiones"
                    cargando={accionEnCurso}
                    error={errorAccion}
                    onConfirmar={() =>
                        void ejecutar(
                            () => cerrarSesiones(aCerrarSesiones.id),
                            `Sesiones de ${aCerrarSesiones.email} cerradas.`,
                            "No se pudieron cerrar las sesiones"
                        )
                    }
                    onCancelar={cerrarDialogos}
                >
                    <p>
                        <span className="font-medium text-gray-700">{aCerrarSesiones.email}</span> tendrá que ingresar
                        de nuevo con su contraseña de siempre. Sirve si perdió el celular o entró en un equipo ajeno.
                    </p>
                </ConfirmDialog>
            )}

            {aCambiarRole && (
                <ConfirmDialog
                    titulo="Cambiar rol"
                    textoConfirmar="Cambiar rol"
                    cargando={accionEnCurso}
                    error={errorAccion}
                    onConfirmar={confirmarCambioRole}
                    onCancelar={cerrarDialogos}
                >
                    <p>
                        <span className="font-medium text-gray-700">{aCambiarRole.usuario.email}</span>{" "}
                        pasará de {ROL_LABEL[aCambiarRole.usuario.role]} a{" "}
                        <span className="font-medium text-gray-700">
                            {ROL_LABEL[aCambiarRole.nuevoRole]}
                        </span>
                        .
                    </p>
                    {aCambiarRole.nuevoRole === "SYSTEM_ADMIN" ? (
                        <p className="flex gap-2 rounded-xl bg-brand-purple-50 p-3 text-brand-purple-700">
                            <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>
                                Podrá crear y eliminar usuarios del panel, cambiar roles y
                                restablecer contraseñas.
                            </span>
                        </p>
                    ) : (
                        <p>Perderá el acceso a esta sección de administración del sistema.</p>
                    )}
                </ConfirmDialog>
            )}

            {aEliminar && (
                <ConfirmDialog
                    titulo="Eliminar usuario"
                    textoConfirmar="Eliminar"
                    destructivo
                    cargando={accionEnCurso}
                    error={errorAccion}
                    onConfirmar={confirmarEliminar}
                    onCancelar={cerrarDialogos}
                >
                    <p>
                        Se eliminará la cuenta de{" "}
                        <span className="font-medium text-gray-700">{aEliminar.email}</span> y perderá
                        el acceso al panel. Esta acción no se puede deshacer.
                    </p>
                    <p>
                        El registro de auditoría de lo que hizo se conserva.
                    </p>
                </ConfirmDialog>
            )}
        </SistemaLayout>
    );
}
