import { useState } from "react";
import { Link } from "react-router-dom";
import { PublicLayout } from "../components/PublicLayout";
import { publicApi } from "../lib/publicApi";
import { usePageTitle } from "../../hooks/usePageTitle";
import { Button } from "../../components/Button";

export default function OlvidePassword() {
    usePageTitle("Recuperar contraseña");
    const [email, setEmail] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [error, setError] = useState("");
    const [cargando, setCargando] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setCargando(true);

        try {
            const data = await publicApi.post<{ message: string }>("/olvide-password", { email });
            setMensaje(data.message);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Error al procesar la solicitud");
        } finally {
            setCargando(false);
        }
    };

    return (
        <PublicLayout>
            <div className="w-full">
                <div className="mx-auto flex min-h-[70vh] max-w-3xl items-center justify-center px-4 py-10">
                    <form
                        onSubmit={handleSubmit}
                        className="animate-rise-in w-full max-w-sm rounded-3xl bg-white p-8 shadow-sm ring-1 ring-black/5"
                    >
                        <h1 className="text-center text-2xl font-semibold tracking-[-0.02em] text-gray-900">Recupera tu contraseña</h1>
                        <p className="mt-1 text-center text-sm text-gray-500">
                            Te enviamos un enlace por email para crear una nueva contraseña
                        </p>

                        <div className="mt-6 space-y-4">
                            {mensaje ? (
                                <div className="animate-rise-in rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-700">
                                    {mensaje}
                                </div>
                            ) : (
                                <>
                                    <div>
                                        <label className="mb-1 block text-sm font-medium text-gray-700">Email</label>
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-base transition-shadow duration-150 ease-out focus:border-pink-600/50 focus:outline-none focus:ring-2 focus:ring-pink-600/25"
                                            autoComplete="email"
                                            required
                                        />
                                    </div>

                                    {error && (
                                        <div className="animate-rise-in rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
                                            {error}
                                        </div>
                                    )}

                                    <Button type="submit" shape="pill" fullWidth loading={cargando} disabled={!email}>
                                        {cargando ? "Enviando..." : "Enviar enlace"}
                                    </Button>
                                </>
                            )}
                        </div>

                        <p className="mt-5 text-center text-sm text-gray-500">
                            <Link to="/login-cliente" className="font-semibold text-pink-600 transition-colors duration-150 ease-out hover:text-pink-700">
                                Volver a ingresar
                            </Link>
                        </p>
                    </form>
                </div>
            </div>
        </PublicLayout>
    );
}
