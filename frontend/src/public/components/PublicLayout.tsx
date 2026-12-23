import { Link } from "react-router-dom";
import { GridIcon, MapPinIcon } from "../../components/icons";
import { registrarCotizar } from "../lib/cotizar";
import { whatsappContactoUrl } from "../lib/whatsapp";
import { UBICACION_MAPS_URL, UBICACION_TEXTO } from "../lib/ubicacion";
import { GuirnaldaNavidad } from "../../components/Navidad";
import { esTemporadaNavidad } from "../../lib/temporada";
import { NEGOCIO_NOMBRE } from "../../negocio";

interface Props {
    children: React.ReactNode;
}

export function PublicLayout({ children }: Props) {
    const navidad = esTemporadaNavidad();
    return (
        <div className="min-h-screen bg-gray-50">
            {/* Chrome translúcido sin borde duro — el scroll-edge lo dibuja .material-chrome-top */}
            <header className="material-chrome material-chrome-top sticky top-0 z-20">
                <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
                    <Link to="/" className="flex items-center gap-2">
                        <img
                            src="/wordmark-184.webp"
                            alt={NEGOCIO_NOMBRE}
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
                        <a
                            href={whatsappContactoUrl()}
                            onClick={() => registrarCotizar()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-1 flex items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-2 font-semibold text-white shadow-sm shadow-emerald-700/20 transition-[background-color,transform] duration-150 ease-out hover:bg-emerald-800 active:scale-95 active:duration-100"
                        >
                            <img src="/WhatsApp.svg" alt="" width={16} height={16} className="h-4 w-4" aria-hidden="true" />
                            Cotizar
                        </a>
                    </nav>
                </div>
                {/* Luces colgando bajo el header, solo en temporada (se apagan solas el 7 de enero) */}
                {navidad && <GuirnaldaNavidad className="absolute inset-x-0 top-full" />}
            </header>

            <main>{children}</main>

            <footer className="border-t border-gray-200 bg-white">
                <div className="mx-auto flex max-w-3xl flex-col items-center gap-2 px-4 py-6 text-center text-sm text-gray-600 sm:flex-row sm:justify-between sm:text-left">
                    <p className="flex items-center gap-1.5">
                        <MapPinIcon className="h-4 w-4 shrink-0 text-gray-400" />
                        {UBICACION_TEXTO}
                    </p>
                    {UBICACION_MAPS_URL && (
                        <a
                            href={UBICACION_MAPS_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-brand-purple-700 underline-offset-2 hover:underline"
                        >
                            Cómo llegar
                        </a>
                    )}
                </div>
            </footer>
        </div>
    );
}
