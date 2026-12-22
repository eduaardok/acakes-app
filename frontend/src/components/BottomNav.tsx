import { useNavigate, useLocation } from "react-router-dom";
import { ShieldIcon } from "./icons";
import { esSystemAdmin } from "../lib/authAdmin";
import { GuirnaldaNavidad } from "./Navidad";
import { esTemporadaNavidad } from "../lib/temporada";

const iconWrap =
    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-[background-color,transform] duration-200 ease-out";

const navItems = [
    {
        path: "/panel",
        label: "Pedidos",
        icon: (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
            >
                <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                <rect x="9" y="3" width="6" height="4" rx="1" />
                <path d="M9 12h6M9 16h4" />
            </svg>
        ),
    },
    {
        path: "/panel/clientes",
        label: "Clientes",
        icon: (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
            >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
        ),
    },
    {
        path: "/panel/productos",
        label: "Productos",
        icon: (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
            >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="M21 15l-5-5L5 21" />
            </svg>
        ),
    },
    {
        path: "/panel/ingresos",
        label: "Ingresos",
        icon: (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
            >
                <line x1="12" y1="1" x2="12" y2="23" />
                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
        ),
    },
    {
        path: "/panel/cuenta",
        label: "Mi cuenta",
        icon: (
            <svg
                xmlns="http://www.w3.org/2000/svg"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
            >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20c0-3 2.5-6 8-6s8 3 8 6" />
            </svg>
        ),
    },
] as const;

// Switch a la vista de administración del sistema. Va aparte de navItems
// porque no es una sección más del negocio: es el cruce a la otra vista, y
// solo existe para SYSTEM_ADMIN. El gate es UX — quien fuerce la ruta igual
// se choca con requireRole en el backend.
const itemSistema = {
    path: "/panel/sistema",
    label: "Sistema",
    icon: <ShieldIcon className="h-6 w-6" />,
} as const;

const itemBtn =
    "flex min-h-[4rem] min-w-0 w-full flex-col items-center justify-center gap-0.5 px-0 py-2 touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[color,transform] duration-200 ease-out active:scale-95 active:duration-100";

export function BottomNav() {
    const navigate = useNavigate();
    const { pathname } = useLocation();

    // Un SYSTEM_ADMIN suma un sexto ítem; para todos los demás la nav queda
    // exactamente como estaba.
    const items = esSystemAdmin() ? [...navItems, itemSistema] : navItems;

    return (
        <nav className="material-chrome material-chrome-bottom fixed bottom-0 left-0 right-0 z-20 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {/* Luces sobre el borde superior de la nav, solo en temporada (se apagan solas el 7 de enero) */}
            {esTemporadaNavidad() && <GuirnaldaNavidad className="absolute inset-x-0 bottom-full" />}
            <div
                className={`mx-auto grid w-full max-w-lg ${
                    items.length === 6 ? "grid-cols-6" : "grid-cols-5"
                }`}
            >
                {items.map((item) => {
                    // La mayoría son rutas exactas; "Productos" también cubre sus
                    // subrutas (/nuevo, /:id) para que el ítem quede activo ahí.
                    const active =
                        item.path === "/panel/productos" || item.path === "/panel/sistema"
                            ? pathname === item.path || pathname.startsWith(`${item.path}/`)
                            : pathname === item.path;
                    return (
                        <button
                            key={item.path}
                            type="button"
                            onClick={() => navigate(item.path)}
                            className={`${itemBtn} ${
                                active ? "text-pink-700" : "text-gray-500"
                            }`}
                            aria-current={active ? "page" : undefined}
                        >
                            <span
                                className={`${iconWrap} ${active ? "scale-105 bg-pink-50" : ""}`}
                            >
                                {item.icon}
                            </span>
                            <span className="w-full min-w-0 truncate px-0 text-center text-xs font-medium leading-tight tracking-tight">
                                {item.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}
