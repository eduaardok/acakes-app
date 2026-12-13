import { useNavigate } from "react-router-dom";
import { BottomNav } from "./BottomNav";

interface Props {
    children: React.ReactNode;
}

export function Layout({ children }: Props) {
    const navigate = useNavigate();

    return (
        <div className="pb-28"> {/* padding para que el contenido no quede bajo la nav */}
            {children}
            <BottomNav />
            {/* Botón flotante + siempre visible en las páginas principales */}
            <button
                type="button"
                onClick={() => navigate("/panel/pedidos/nuevo")}
                className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-20 flex h-14 items-center gap-2 rounded-full bg-pink-700 pl-4 pr-5 text-base font-semibold text-white shadow-lg shadow-pink-700/30 transition-[background-color,transform] duration-150 ease-out hover:bg-pink-800 active:scale-95 active:duration-100"
            >
                <span aria-hidden className="text-2xl leading-none">+</span>
                Nuevo pedido
            </button>
        </div>
    );
}