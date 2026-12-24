import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BottomNav } from "./BottomNav";

interface Props {
    children: React.ReactNode;
}

export function Layout({ children }: Props) {
    const navigate = useNavigate();
    // Al bajar, el botón se encoge a "+": con el texto tapaba montos y etiquetas de las tarjetas.
    const [bajo, setBajo] = useState(false);
    useEffect(() => {
        const alDesplazar = () => setBajo(window.scrollY > 40);
        window.addEventListener("scroll", alDesplazar, { passive: true });
        return () => window.removeEventListener("scroll", alDesplazar);
    }, []);

    return (
        // La altura mínima va aquí, junto al espacio inferior: si la pusiera cada página, el espacio
        // se sumaría a la pantalla completa y siempre se podría bajar hacia un hueco vacío.
        // El espacio deja libre la nav y el botón flotante al llegar al final.
        <div className="min-h-dvh bg-gray-50 pb-[calc(8.5rem+env(safe-area-inset-bottom))] lg:pb-10 lg:pl-56">
            {children}
            <BottomNav />
            {/* Botón flotante + siempre visible en las páginas principales */}
            <button
                type="button"
                onClick={() => navigate("/panel/pedidos/nuevo")}
                aria-label="Nuevo pedido"
                className={`fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-20 flex h-14 items-center justify-center gap-2 rounded-full bg-pink-700 text-base font-semibold text-white shadow-lg shadow-pink-700/30 transition-[background-color,transform] duration-150 ease-out hover:bg-pink-800 active:scale-95 active:duration-100 lg:hidden ${
                    bajo ? "w-14" : "pl-4 pr-5"
                }`}
            >
                <span aria-hidden className="text-2xl leading-none">+</span>
                {!bajo && "Nuevo pedido"}
            </button>
        </div>
    );
}