import { useNavigate } from "react-router-dom";
import { MAX_RESULTADOS, useBuscarPedidos } from "../hooks/useBuscarPedidos";
import { REJILLA_PEDIDOS } from "../lib/rejillas";
import { PedidoCard } from "./PedidoCard";
import { Skeleton } from "./Skeleton";

/** Lo que encuentra la búsqueda de Pedidos, de cualquier fecha y estado. */
export function ResultadosPedidos({ texto }: { texto: string }) {
    const navigate = useNavigate();
    const { activa, buscando, error, pedidos, total } = useBuscarPedidos(texto);

    if (!activa) return <p className="py-10 text-center text-base text-gray-600">Busca en todos los pedidos, también los ya entregados.</p>;
    if (buscando) return <Skeleton className="h-24 w-full rounded-2xl" />;
    if (error) return <p role="alert" className="rounded-2xl bg-red-50 p-4 text-center text-base text-red-700">No se pudo buscar. Revisa la conexión.</p>;
    return (
        <div className="space-y-3">
            <p aria-live="polite" className="px-1 text-base text-gray-600">
                {total === 0 ? "No hay pedidos con eso" : `${total} ${total === 1 ? "pedido" : "pedidos"}`}
                {total > MAX_RESULTADOS && `. Se ven los ${MAX_RESULTADOS} más recientes: escribe algo más`}
            </p>
            <div className={REJILLA_PEDIDOS}>
                {pedidos.map((p) => (
                    <PedidoCard key={p.id} pedido={p} mostrarFechaDeEntrega onClick={() => navigate(`/panel/pedidos/${p.id}`)} />
                ))}
            </div>
        </div>
    );
}
