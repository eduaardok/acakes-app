import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { usePageTitle } from "../hooks/usePageTitle";
import { Button } from "../components/Button";
import { PasswordInput } from "../components/PasswordInput";
import { esSystemAdmin } from "../lib/authAdmin";
import { NEGOCIO_NOMBRE } from "../negocio";

export default function Login() {
    usePageTitle("Iniciar sesión");
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [cargando, setCargando] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setCargando(true);

        try {
            const data = await api.post<{ token: string }>("/auth/login", {
                email,
                password,
            }, { cerrarSesionEn401: false }); // 401 = credenciales malas: mostrar el error, no recargar

            localStorage.setItem("token", data.token);
            // El rol sale del token recién guardado, así que esto va después
            // del setItem. Un SYSTEM_ADMIN aterriza en su vista; /panel/sistema
            // ya redirige a la pestaña por defecto, no lo duplicamos acá.
            navigate(esSystemAdmin() ? "/panel/sistema" : "/panel");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Error al iniciar sesión");
        } finally {
            setCargando(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
            <div className="animate-rise-in w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm ring-1 ring-black/5">

                <div className="text-center mb-8">
                    <img
                        src="/logo-252.webp"
                        alt={NEGOCIO_NOMBRE}
                        width={126}
                        height={66}
                        className="mx-auto mb-3 h-24 w-auto max-w-full object-contain"
                    />
                    <h1 className="text-xl font-semibold tracking-[-0.02em] text-gray-900">Panel de administración</h1>
                    <p className="text-gray-500 text-sm mt-1">Ingresa para continuar</p>
                </div>

                {/* Form para que Enter envíe y el gestor de contraseñas lo reconozca.
                    noValidate: el usuario no siempre es un correo (type="email"
                    solo está por el teclado del celular). */}
                <form className="space-y-4" onSubmit={handleSubmit} noValidate>
                    <div>
                        <label htmlFor="login-usuario" className="block text-sm font-medium text-gray-700 mb-1.5">
                            Usuario
                        </label>
                        <input
                            id="login-usuario"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full border border-gray-200 rounded-xl px-4 py-3 text-base transition-shadow duration-150 ease-out focus:outline-none focus:ring-2 focus:ring-pink-600/25 focus:border-pink-600/50"
                            placeholder="usuario"
                            autoComplete="email"
                        />
                    </div>

                    <PasswordInput
                        label="Contraseña"
                        value={password}
                        onChange={setPassword}
                        autoComplete="current-password"
                    />

                    {error && (
                        <div className="animate-rise-in bg-red-50 text-red-700 text-sm rounded-xl px-4 py-3">
                            {error}
                        </div>
                    )}

                    <Button
                        type="submit"
                        disabled={!email || !password}
                        loading={cargando}
                        fullWidth
                        size="sm"
                    >
                        {cargando ? "Ingresando..." : "Ingresar"}
                    </Button>
                </form>

            </div>
        </div>
    );
}