import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { usePageTitle } from "../hooks/usePageTitle";
import { Button } from "../components/Button";
import { esSystemAdmin } from "../lib/authAdmin";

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
            });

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
        <div className="min-h-screen bg-pink-50 flex items-center justify-center p-6">
            <div className="animate-rise-in bg-white rounded-2xl shadow-sm p-8 w-full max-w-sm">

                <div className="text-center mb-8">
                    <img
                        src="/logo.png"
                        alt="Ainoa's Cakes"
                        className="mx-auto mb-3 h-24 w-auto max-w-full object-contain"
                    />
                    <h1 className="text-2xl font-bold text-gray-800">Ainoa's Cakes</h1>
                    <p className="text-gray-500 text-sm mt-1">Ingresa para continuar</p>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Usuario
                        </label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base transition-shadow duration-150 ease-out focus:outline-none focus:ring-2 focus:ring-pink-300 focus:border-pink-300"
                            placeholder="usuario"
                            autoComplete="email"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Contraseña
                        </label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base transition-shadow duration-150 ease-out focus:outline-none focus:ring-2 focus:ring-pink-300 focus:border-pink-300"
                            placeholder="••••••••"
                            autoComplete="current-password"
                        />
                    </div>

                    {error && (
                        <div className="animate-rise-in bg-red-50 text-red-600 text-sm rounded-xl px-4 py-3">
                            {error}
                        </div>
                    )}

                    <Button
                        onClick={handleSubmit}
                        disabled={!email || !password}
                        loading={cargando}
                        fullWidth
                        size="sm"
                    >
                        {cargando ? "Ingresando..." : "Ingresar"}
                    </Button>
                </div>

            </div>
        </div>
    );
}