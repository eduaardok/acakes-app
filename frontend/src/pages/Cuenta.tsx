import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { usePageTitle } from "../hooks/usePageTitle";
import { MIN_PASSWORD_ADMIN } from "../lib/password";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { PasswordInput } from "../components/PasswordInput";
import { ChevronDownIcon, LockIcon, ShieldIcon, UserIcon } from "../components/icons";
import { esSystemAdmin } from "../lib/authAdmin";
import { FotosLugar } from "../components/FotosLugar";
import { CuentasCobro } from "../components/CuentasCobro";
import { borrarBorrador } from "../lib/borradorPedido";
import { LOCALE } from "../negocio";

interface UsuarioMe {
    id: number;
    email: string;
    creadoEn: string;
}

interface RespuestaUpdateMe {
    token: string;
    usuario: UsuarioMe;
}


// El backend responde 401 cuando la contraseña actual no es correcta; sin esto
// api.ts cerraba la sesión y mandaba al login por un simple error de tipeo.
const SIN_CERRAR_SESION = { cerrarSesionEn401: false };

const TARJETA = "rounded-2xl bg-white p-4 ring-1 ring-black/5 shadow-sm space-y-4";

export default function Cuenta() {
    usePageTitle("Cuenta");
    const navigate = useNavigate();
    const [cargandoPerfil, setCargandoPerfil] = useState(true);
    const [perfilCargado, setPerfilCargado] = useState(false);
    const [reintentoPerfil, setReintentoPerfil] = useState(0);
    const [errorPerfil, setErrorPerfil] = useState<string | null>(null);
    const [creadoEn, setCreadoEn] = useState<string | null>(null);
    // Aviso de éxito compartido por las dos tarjetas (se muestra arriba).
    const [ok, setOk] = useState<string | null>(null);

    // --- Usuario ---
    const [usuarioGuardado, setUsuarioGuardado] = useState("");
    const [nombreUsuario, setNombreUsuario] = useState("");
    const [passwordParaUsuario, setPasswordParaUsuario] = useState("");
    const [errorUsuario, setErrorUsuario] = useState<string | null>(null);
    const [guardandoUsuario, setGuardandoUsuario] = useState(false);

    // --- Contraseña (sección plegada por defecto) ---
    const [abiertoPassword, setAbiertoPassword] = useState(false);
    const [passwordActual, setPasswordActual] = useState("");
    const [passwordNueva, setPasswordNueva] = useState("");
    const [passwordNueva2, setPasswordNueva2] = useState("");
    const [errorPassword, setErrorPassword] = useState<string | null>(null);
    const [intentoPassword, setIntentoPassword] = useState(false);
    const [guardandoPassword, setGuardandoPassword] = useState(false);

    // Gate de UX: la sección solo se ofrece a quien el JWT dice que es
    // SYSTEM_ADMIN. No es seguridad — el backend rechaza /admin/* con 403
    // aunque alguien fuerce este valor; acá solo evitamos mostrar un
    // camino que terminaría en error.
    const puedeAdministrarSistema = esSystemAdmin();

    useEffect(() => {
        let cancel = false;
        (async () => {
            setCargandoPerfil(true);
            setErrorPerfil(null);
            try {
                const u = await api.get<UsuarioMe>("/auth/me");
                if (cancel) return;
                setNombreUsuario(u.email);
                setUsuarioGuardado(u.email);
                setCreadoEn(u.creadoEn);
                setPerfilCargado(true);
            } catch {
                if (!cancel) {
                    setErrorPerfil("No se pudo cargar tu cuenta.");
                    setPerfilCargado(false);
                }
            } finally {
                if (!cancel) setCargandoPerfil(false);
            }
        })();
        return () => {
            cancel = true;
        };
    }, [reintentoPerfil]);

    const handleLogout = () => {
        localStorage.removeItem("token");
        borrarBorrador();
        navigate("/login");
    };

    const aplicarRespuesta = (res: RespuestaUpdateMe) => {
        localStorage.setItem("token", res.token);
        setNombreUsuario(res.usuario.email);
        setUsuarioGuardado(res.usuario.email);
        if (res.usuario.creadoEn) setCreadoEn(res.usuario.creadoEn);
    };

    const usuarioCambiado = nombreUsuario.trim() !== usuarioGuardado;

    const cancelarUsuario = () => {
        setNombreUsuario(usuarioGuardado);
        setPasswordParaUsuario("");
        setErrorUsuario(null);
    };

    const handleGuardarUsuario = async () => {
        setOk(null);
        setErrorUsuario(null);
        if (!nombreUsuario.trim()) {
            setErrorUsuario("El nombre de usuario no puede estar vacío");
            return;
        }
        if (!passwordParaUsuario) {
            setErrorUsuario("Escribe tu contraseña actual para confirmar el cambio");
            return;
        }
        setGuardandoUsuario(true);
        try {
            const res = await api.patch<RespuestaUpdateMe>("/auth/me", {
                nombreUsuario: nombreUsuario.trim(),
                passwordActual: passwordParaUsuario,
            }, SIN_CERRAR_SESION);
            aplicarRespuesta(res);
            setPasswordParaUsuario("");
            setOk("Usuario actualizado");
        } catch (err) {
            setErrorUsuario(err instanceof Error ? err.message : "Error al guardar");
        } finally {
            setGuardandoUsuario(false);
        }
    };

    // Errores por campo: se muestran después del primer intento de guardar,
    // salvo "no coinciden", que ayuda desde que se escribe la confirmación.
    const errorNueva =
        intentoPassword && passwordNueva.length > 0 && passwordNueva.length < MIN_PASSWORD_ADMIN
            ? `Usa al menos ${MIN_PASSWORD_ADMIN} caracteres`
            : intentoPassword && !passwordNueva
              ? "Escribe la nueva contraseña"
              : null;
    const errorConfirmacion =
        passwordNueva2.length > 0 && passwordNueva2 !== passwordNueva
            ? "No coincide con la nueva contraseña"
            : intentoPassword && !passwordNueva2
              ? "Repite la nueva contraseña"
              : null;
    const errorActual = intentoPassword && !passwordActual ? "Escribe tu contraseña actual" : null;

    const cerrarPassword = () => {
        setAbiertoPassword(false);
        setPasswordActual("");
        setPasswordNueva("");
        setPasswordNueva2("");
        setErrorPassword(null);
        setIntentoPassword(false);
    };

    const handleGuardarPassword = async () => {
        setOk(null);
        setErrorPassword(null);
        setIntentoPassword(true);
        if (
            !passwordActual ||
            passwordNueva.length < MIN_PASSWORD_ADMIN ||
            passwordNueva !== passwordNueva2
        ) {
            return;
        }
        setGuardandoPassword(true);
        try {
            // Solo la contraseña: se manda el usuario guardado, no lo que esté
            // a medio editar en la otra tarjeta.
            const res = await api.patch<RespuestaUpdateMe>("/auth/me", {
                nombreUsuario: usuarioGuardado,
                passwordNueva,
                passwordActual,
            }, SIN_CERRAR_SESION);
            aplicarRespuesta(res);
            cerrarPassword();
            setOk("Contraseña actualizada");
        } catch (err) {
            setErrorPassword(err instanceof Error ? err.message : "Error al guardar");
        } finally {
            setGuardandoPassword(false);
        }
    };

    const fechaRegistro =
        creadoEn &&
        new Date(creadoEn).toLocaleDateString(LOCALE, {
            day: "numeric",
            month: "long",
            year: "numeric",
        });

    return (
        <div>
            <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900 max-w-lg lg:max-w-[40rem] mx-auto">Mi cuenta</h1>
                <p className="text-sm text-gray-500 max-w-lg lg:max-w-[40rem] mx-auto mt-0.5">
                    Datos de acceso a la app
                </p>
            </header>

            <main className="px-4 py-6 max-w-lg lg:max-w-2xl mx-auto space-y-6">
                {cargandoPerfil && (
                    <div className="space-y-3">
                        <Skeleton className="h-28 rounded-2xl" />
                        <Skeleton className="h-16 rounded-2xl" />
                    </div>
                )}

                {!cargandoPerfil && !perfilCargado && errorPerfil && (
                    <div className="bg-red-50 rounded-xl p-4 text-center space-y-3">
                        <p className="text-sm text-red-700">{errorPerfil}</p>
                        <button
                            type="button"
                            onClick={() => {
                                setErrorPerfil(null);
                                setReintentoPerfil((n) => n + 1);
                            }}
                            className="text-sm font-medium text-red-800 underline"
                        >
                            Reintentar
                        </button>
                    </div>
                )}

                {!cargandoPerfil && perfilCargado && (
                    <div className="space-y-4">
                        {ok && (
                            <div role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">
                                {ok}
                            </div>
                        )}

                        {/* Usuario: la contraseña actual solo se pide si se edita */}
                        <section className={TARJETA} aria-labelledby="titulo-usuario">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pink-50 text-pink-700">
                                    <UserIcon className="h-5 w-5" />
                                </span>
                                <div className="min-w-0">
                                    <h2 id="titulo-usuario" className="text-base font-semibold text-gray-900">
                                        Usuario
                                    </h2>
                                    {fechaRegistro && (
                                        <p className="text-sm text-gray-500">Cuenta creada el {fechaRegistro}</p>
                                    )}
                                </div>
                            </div>

                            <div>
                                <label htmlFor="cuenta-usuario" className="mb-1.5 block text-sm font-medium text-gray-700">
                                    Nombre de usuario
                                </label>
                                <input
                                    id="cuenta-usuario"
                                    type="text"
                                    value={nombreUsuario}
                                    onChange={(e) => {
                                        setNombreUsuario(e.target.value);
                                        setErrorUsuario(null);
                                    }}
                                    autoComplete="username"
                                    autoCapitalize="none"
                                    className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                />
                                <p className="mt-1 px-0.5 text-sm text-gray-500">Es con lo que inicias sesión.</p>
                            </div>

                            {usuarioCambiado && (
                                <div className="animate-rise-in reduced-fade space-y-4">
                                    <PasswordInput
                                        label="Contraseña actual"
                                        value={passwordParaUsuario}
                                        onChange={(v) => {
                                            setPasswordParaUsuario(v);
                                            setErrorUsuario(null);
                                        }}
                                        autoComplete="current-password"
                                        ayuda="Para confirmar que eres tú."
                                    />
                                    {errorUsuario && (
                                        <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                                            {errorUsuario}
                                        </div>
                                    )}
                                    <div className="grid grid-cols-2 gap-3">
                                        <Button type="button" variant="secondary" size="sm" onClick={cancelarUsuario}>
                                            Cancelar
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={handleGuardarUsuario}
                                            loading={guardandoUsuario}
                                        >
                                            Guardar
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </section>

                        {/* Contraseña: plegada; solo se abre cuando se va a cambiar */}
                        <section className={TARJETA} aria-labelledby="titulo-password">
                            <button
                                type="button"
                                onClick={() => (abiertoPassword ? cerrarPassword() : setAbiertoPassword(true))}
                                aria-expanded={abiertoPassword}
                                aria-controls="panel-password"
                                className="-m-1 flex w-[calc(100%+0.5rem)] items-center gap-3 rounded-xl p-1 text-left transition-transform duration-150 active:scale-[0.99] active:duration-100"
                            >
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pink-50 text-pink-700">
                                    <LockIcon className="h-5 w-5" />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span id="titulo-password" className="block text-base font-semibold text-gray-900">
                                        Cambiar contraseña
                                    </span>
                                    <span className="block text-sm text-gray-500">
                                        {abiertoPassword ? "Completa los tres campos" : "Toca para cambiarla"}
                                    </span>
                                </span>
                                <ChevronDownIcon
                                    className={`h-5 w-5 shrink-0 text-gray-400 transition-transform duration-200 ${
                                        abiertoPassword ? "rotate-180" : ""
                                    }`}
                                />
                            </button>

                            {abiertoPassword && (
                                <form
                                    id="panel-password"
                                    className="animate-rise-in reduced-fade space-y-4 border-t border-gray-100 pt-4"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        handleGuardarPassword();
                                    }}
                                >
                                    {/* Campo oculto para que el gestor de contraseñas asocie la cuenta */}
                                    <input
                                        type="text"
                                        name="username"
                                        value={usuarioGuardado}
                                        autoComplete="username"
                                        readOnly
                                        hidden
                                    />
                                    <PasswordInput
                                        label="Contraseña actual"
                                        value={passwordActual}
                                        onChange={(v) => {
                                            setPasswordActual(v);
                                            setErrorPassword(null);
                                        }}
                                        autoComplete="current-password"
                                        error={errorActual}
                                        autoFocus
                                    />
                                    <PasswordInput
                                        label="Nueva contraseña"
                                        value={passwordNueva}
                                        onChange={setPasswordNueva}
                                        autoComplete="new-password"
                                        ayuda={`Al menos ${MIN_PASSWORD_ADMIN} caracteres. Se cerrará la sesión en otros equipos.`}
                                        error={errorNueva}
                                    />
                                    <PasswordInput
                                        label="Repetir nueva contraseña"
                                        value={passwordNueva2}
                                        onChange={setPasswordNueva2}
                                        autoComplete="new-password"
                                        error={errorConfirmacion}
                                    />
                                    {errorPassword && (
                                        <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                                            {errorPassword}
                                        </div>
                                    )}
                                    <div className="grid grid-cols-2 gap-3">
                                        <Button type="button" variant="secondary" size="sm" onClick={cerrarPassword}>
                                            Cancelar
                                        </Button>
                                        <Button type="submit" size="sm" loading={guardandoPassword}>
                                            Guardar
                                        </Button>
                                    </div>
                                </form>
                            )}
                        </section>
                    </div>
                )}

                <section className="border-t border-gray-200 pt-6 space-y-3">
                    <div>
                        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                            Catálogo
                        </h2>
                        <p className="text-sm text-gray-500 mt-1">
                            Productos que se muestran en la tienda pública.
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        fullWidth
                        onClick={() => navigate("/panel/productos")}
                    >
                        Gestionar productos
                    </Button>
                </section>

                <CuentasCobro />
                <FotosLugar />

                {puedeAdministrarSistema && (
                    <section className="border-t border-gray-200 pt-6 space-y-3">
                        <div>
                            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                                Administración del sistema
                            </h2>
                            <p className="text-sm text-gray-500 mt-1">
                                Usuarios del panel, roles y cuentas de clientes del catálogo.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            fullWidth
                            onClick={() => navigate("/panel/sistema")}
                        >
                            <ShieldIcon className="h-4 w-4" />
                            Gestionar usuarios y roles
                        </Button>
                    </section>
                )}

                <section className="border-t border-gray-200 pt-6 space-y-3">
                    <div>
                        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                            Sesión
                        </h2>
                        <p className="text-sm text-gray-500 mt-1">
                            Cierra la sesión solo en este dispositivo.
                        </p>
                    </div>
                    <Button type="button" variant="danger" size="sm" fullWidth onClick={handleLogout}>
                        Cerrar sesión
                    </Button>
                </section>
            </main>
        </div>
    );
}
