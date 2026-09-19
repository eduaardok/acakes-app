import { Link, useNavigate } from "react-router-dom";
import { getClienteToken, clearClienteToken } from "../lib/publicApi";
import { GridIcon, HeartIcon } from "../../components/icons";

interface Props {
    children: React.ReactNode;
}

export function PublicLayout({ children }: Props) {
    const navigate = useNavigate();
    const logueado = Boolean(getClienteToken());

    const cerrarSesion = () => {
        clearClienteToken();
        navigate("/");
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Chrome translúcido sin borde duro — el scroll-edge lo dibuja .material-chrome-top */}
            <header className="material-chrome material-chrome-top sticky top-0 z-20">
                <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
                    <Link to="/" className="flex items-center gap-2">
                        <img src="/wordmark.png" alt="Ainoa's Cakes" className="h-8 w-auto object-contain" />
                    </Link>

                    <nav className="flex items-center gap-3 text-sm font-medium text-gray-600">
                        <Link
                            to="/catalogo"
                            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-[color,background-color,transform] duration-150 ease-out hover:bg-black/5 hover:text-gray-900 active:scale-95 active:duration-100"
                        >
                            <GridIcon className="h-4 w-4" />
                            Catálogo
                        </Link>
                        {logueado ? (
                            <>
                                <Link
                                    to="/mis-favoritos"
                                    className="flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-[color,background-color,transform] duration-150 ease-out hover:bg-black/5 hover:text-gray-900 active:scale-95 active:duration-100"
                                >
                                    <HeartIcon className="h-4 w-4" />
                                    Favoritos
                                </Link>
                                <button
                                    type="button"
                                    onClick={cerrarSesion}
                                    className="rounded-full px-3 py-1.5 transition-[color,background-color,transform] duration-150 ease-out hover:bg-black/5 hover:text-gray-900 active:scale-95 active:duration-100"
                                >
                                    Cerrar sesión
                                </button>
                            </>
                        ) : (
                            <Link
                                to="/login-cliente"
                                className="rounded-full bg-pink-600 px-3.5 py-1.5 font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-pink-700 active:scale-95 active:duration-100"
                            >
                                Ingresar
                            </Link>
                        )}
                    </nav>
                </div>
            </header>

            <main>{children}</main>
        </div>
    );
}
