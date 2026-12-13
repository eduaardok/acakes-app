import { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { IconButton } from "./IconButton";
import { Button } from "./Button";
import { ShieldIcon, CakeIcon } from "./icons";
import { esSystemAdmin } from "../lib/authAdmin";

// Cinco tabs no entran a 390px repartiendo el ancho (se truncaban feo), así
// que la barra scrollea horizontal y cada tab mide lo que mide su texto —
// el patrón móvil de siempre, en vez de esconder pestañas en un dropdown.
const TABS = [
    { path: "/panel/sistema/usuarios", label: "Usuarios" },
    { path: "/panel/sistema/cuentas-cliente", label: "Cuentas" },
    { path: "/panel/sistema/audit-log", label: "Audit log" },
    { path: "/panel/sistema/metricas", label: "Métricas" },
    { path: "/panel/sistema/salud", label: "Salud" },
] as const;

/**
 * Cascarón de la sección "Administración del sistema": header, tabs y el gate
 * por rol.
 *
 * El gate es UX, no seguridad — evita que un ADMIN que escribe la URL a mano
 * vea una pantalla rota llena de 403. La autorización de verdad vive en el
 * backend (requireRole(SYSTEM_ADMIN) sobre /admin/*), que rechaza el request
 * sin importar lo que muestre esta UI.
 */
export function SistemaLayout({ children }: { children: React.ReactNode }) {
    const navigate = useNavigate();
    const { pathname } = useLocation();

    // Con la barra scrolleable, la pestaña activa puede quedar fuera de vista
    // al entrar por URL directa a una de las últimas. Se la trae al viewport;
    // "nearest" no mueve nada si ya se ve, ni scrollea la página vertical.
    const tabActiva = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        tabActiva.current?.scrollIntoView({ inline: "nearest", block: "nearest" });
    }, [pathname]);

    if (!esSystemAdmin()) {
        return (
            <div className="min-h-screen bg-gray-50">
                <header className="material-chrome material-chrome-top sticky top-0 z-10 px-4 py-4">
                    <div className="mx-auto flex max-w-lg items-center gap-3">
                        <IconButton onClick={() => navigate("/panel")} className="-ml-2" aria-label="Volver">
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"
                                 viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M15 18l-6-6 6-6" />
                            </svg>
                        </IconButton>
                        <h1 className="text-xl font-bold tracking-[-0.01em] text-gray-900">Acceso denegado</h1>
                    </div>
                </header>

                <main className="mx-auto max-w-lg space-y-4 px-4 py-10 text-center">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-purple-50 text-brand-purple-700">
                        <ShieldIcon className="h-7 w-7" />
                    </span>
                    <div className="space-y-1">
                        <p className="text-base font-semibold text-gray-900">
                            Esta sección es solo para administradores del sistema
                        </p>
                        <p className="text-sm text-gray-500">
                            Tu cuenta no tiene ese permiso. Si crees que deberías tenerlo, pide a un
                            administrador del sistema que te lo asigne.
                        </p>
                    </div>
                    <Button type="button" variant="secondary" size="sm" onClick={() => navigate("/panel")}>
                        Volver al panel
                    </Button>
                </main>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 pb-10">
            <header className="material-chrome material-chrome-top sticky top-0 z-10">
                <div className="mx-auto max-w-lg px-4 py-4">
                    <div className="flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                            {/* text-lg y no text-xl: con el switch al lado, a 390px
                                el título entra justo — en text-xl se truncaba. */}
                            <h1 className="truncate text-lg font-semibold tracking-[-0.01em] text-gray-900">
                                Administración del sistema
                            </h1>
                            <p className="truncate text-sm text-gray-500">Usuarios, roles y cuentas</p>
                        </div>
                        {/* Cruce a la vista operativa — estas pantallas no llevan
                            bottom nav, así que este es el único camino de vuelta.
                            Esta rama solo se renderiza para SYSTEM_ADMIN (ver el
                            gate de arriba): un ADMIN nunca ve el switch. */}
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => navigate("/panel")}
                            className="shrink-0"
                            aria-label="Ir a la vista operativa"
                        >
                            <CakeIcon className="h-4 w-4" />
                            {/* Bajo 400px el botón queda solo con el ícono: con la
                                etiqueta, el título del header se truncaba. El
                                aria-label de arriba lo sigue nombrando igual. */}
                            <span className="hidden min-[400px]:inline">Panel</span>
                        </Button>
                    </div>
                </div>

                <div className="mx-auto max-w-lg">
                    {/* px-4 va adentro del scroller para que el primer y el
                        último tab tengan margen al llegar al borde. La
                        scrollbar se oculta: el gesto de deslizar alcanza. */}
                    <div
                        className="flex gap-1 overflow-x-auto border-t border-gray-100 px-4 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                        role="tablist"
                    >
                        {TABS.map((tab) => {
                            const activa = pathname === tab.path;
                            return (
                                <button
                                    key={tab.path}
                                    ref={activa ? tabActiva : undefined}
                                    type="button"
                                    role="tab"
                                    onClick={() => navigate(tab.path)}
                                    aria-selected={activa}
                                    aria-current={activa ? "page" : undefined}
                                    className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors duration-150 ease-out ${
                                        activa
                                            ? "border-pink-600 text-pink-600"
                                            : "border-transparent text-gray-500 hover:text-gray-600"
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-lg space-y-5 px-4 py-6">{children}</main>
        </div>
    );
}
