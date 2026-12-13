import { Link, useNavigate } from "react-router-dom";
import { getClienteToken, clearClienteToken } from "../lib/publicApi";
import { GridIcon, HeartIcon, UserIcon } from "../../components/icons";
import { whatsappContactoUrl } from "../lib/whatsapp";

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
                        <img
                            src="/wordmark-184.webp"
                            alt="Ainoa's Cakes"
                            width={61}
                            height={32}
                            className="h-8 w-auto object-contain"
                        />
                    </Link>

                    <nav className="flex items-center gap-1 text-sm font-medium text-gray-600">
                        <Link
                            to="/catalogo"
                            className="flex items-center gap-1.5 rounded-full px-3 py-2 transition-[color,background-color,transform] duration-150 ease-out hover:bg-black/5 hover:text-gray-900 active:scale-95 active:duration-100"
                        >
                            <GridIcon className="h-4 w-4" />
                            Catálogo
                        </Link>
                        {logueado && (
                            <Link
                                to="/mis-favoritos"
                                aria-label="Mis favoritos"
                                className="flex h-9 w-9 items-center justify-center rounded-full transition-[color,background-color,transform] duration-150 ease-out hover:bg-black/5 hover:text-gray-900 active:scale-95 active:duration-100"
                            >
                                <HeartIcon className="h-5 w-5" />
                            </Link>
                        )}
                        <a
                            href={whatsappContactoUrl()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-1 flex items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-2 font-semibold text-white shadow-sm shadow-emerald-700/20 transition-[background-color,transform] duration-150 ease-out hover:bg-emerald-800 active:scale-95 active:duration-100"
                        >
                            <img src="/WhatsApp.svg" alt="" width={16} height={16} className="h-4 w-4" aria-hidden="true" />
                            Cotizar
                        </a>
                        {logueado ? (
                            <button
                                type="button"
                                onClick={cerrarSesion}
                                aria-label="Cerrar sesión"
                                title="Cerrar sesión"
                                className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition-[color,background-color,transform] duration-150 ease-out hover:bg-black/5 hover:text-gray-900 active:scale-95 active:duration-100"
                            >
                                <UserIcon className="h-5 w-5" />
                            </button>
                        ) : (
                            <Link
                                to="/login-cliente"
                                aria-label="Ingresar"
                                title="Ingresar"
                                className="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition-[color,background-color,transform] duration-150 ease-out hover:bg-black/5 hover:text-gray-900 active:scale-95 active:duration-100"
                            >
                                <UserIcon className="h-5 w-5" />
                            </Link>
                        )}
                    </nav>
                </div>
            </header>

            <main>{children}</main>
        </div>
    );
}
