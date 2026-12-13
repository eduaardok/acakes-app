import { useState } from "react";
import { PublicLayout } from "../components/PublicLayout";
import { ProductoCard } from "../components/ProductoCard";
import { useCatalogo } from "../hooks/useCatalogo";
import { useFiltrosCatalogo, type CategoriaFiltro } from "../hooks/useFiltrosCatalogo";
import { usePageTitle } from "../../hooks/usePageTitle";
import { CakeIcon } from "../../components/icons";
import { TIPOS_PRODUCTO, TIPO_PRODUCTO_LABEL, TIPO_PRODUCTO_ICON, type TipoProducto } from "../../lib/tipoProducto";

// Checkboxes múltiples por filtro (temática/ocasión): el catálogo filtra en AND
// entre las seleccionadas, cada chip se puede activar/desactivar independiente.
// acento por tipo: temática = rosa, ocasión = morado — misma lógica de color
// que los chips de ProductoCard/ProductoDetalle, ahora también en el filtro activo.
const ACENTO_ACTIVO: Record<"pink" | "purple", string> = {
    pink: "bg-pink-600 text-white",
    purple: "bg-brand-purple-700 text-white",
};

// Una sola fila de categorías (temáticas + ocasiones). Por dentro siguen siendo dos
// listas de ids con AND entre las elegidas; el color solo distingue el origen.
function FiltroCategorias({
    tematicas,
    ocasiones,
    tematicaIds,
    ocasionIds,
    onToggleTematica,
    onToggleOcasion,
    onLimpiar,
}: {
    tematicas: CategoriaFiltro[];
    ocasiones: CategoriaFiltro[];
    tematicaIds: string[];
    ocasionIds: string[];
    onToggleTematica: (id: string) => void;
    onToggleOcasion: (id: string) => void;
    onLimpiar: () => void;
}) {
    if (tematicas.length === 0 && ocasiones.length === 0) return null;
    const ninguna = tematicaIds.length === 0 && ocasionIds.length === 0;
    const base =
        "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-[color,background-color,transform] duration-150 ease-out active:scale-95 active:duration-100";
    const inactivo = "bg-white text-gray-700 ring-1 ring-black/10";

    return (
        <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1">
            <button
                type="button"
                onClick={onLimpiar}
                className={`${base} ${ninguna ? "bg-gray-800 text-white" : inactivo}`}
            >
                Todas
            </button>
            {tematicas.map((o) => (
                <button
                    key={`t${o.id}`}
                    type="button"
                    onClick={() => onToggleTematica(o.id)}
                    aria-pressed={tematicaIds.includes(o.id)}
                    className={`${base} ${tematicaIds.includes(o.id) ? ACENTO_ACTIVO.pink : inactivo}`}
                >
                    {o.nombre}
                </button>
            ))}
            {ocasiones.map((o) => (
                <button
                    key={`o${o.id}`}
                    type="button"
                    onClick={() => onToggleOcasion(o.id)}
                    aria-pressed={ocasionIds.includes(o.id)}
                    className={`${base} ${ocasionIds.includes(o.id) ? ACENTO_ACTIVO.purple : inactivo}`}
                >
                    {o.nombre}
                </button>
            ))}
        </div>
    );
}

// tipo es un solo valor por producto (no AND-múltiple como tematica/ocasion),
// así que el filtro es de selección única — gris, no pink/purple, para que
// no se confunda con la semántica AND de los otros dos filtros.
function FiltroTipoChips({
    activo,
    onSeleccionar,
}: {
    activo: TipoProducto | null;
    onSeleccionar: (tipo: TipoProducto | null) => void;
}) {
    return (
        <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1">
            <button
                type="button"
                onClick={() => onSeleccionar(null)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-[color,background-color,transform] duration-150 ease-out active:scale-95 active:duration-100 ${
                    activo === null ? "bg-gray-800 text-white" : "bg-white text-gray-700 ring-1 ring-black/10"
                }`}
            >
                Todos
            </button>
            {TIPOS_PRODUCTO.map((tipo) => {
                const Icon = TIPO_PRODUCTO_ICON[tipo];
                return (
                    <button
                        key={tipo}
                        type="button"
                        onClick={() => onSeleccionar(activo === tipo ? null : tipo)}
                        aria-pressed={activo === tipo}
                        className={`flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-sm font-medium transition-[color,background-color,transform] duration-150 ease-out active:scale-95 active:duration-100 ${
                            activo === tipo ? "bg-gray-800 text-white" : "bg-white text-gray-700 ring-1 ring-black/10"
                        }`}
                    >
                        <Icon className="h-4 w-4" />
                        {TIPO_PRODUCTO_LABEL[tipo]}
                    </button>
                );
            })}
        </div>
    );
}

export default function Catalogo() {
    usePageTitle("Catálogo");
    const [tematicaIds, setTematicaIds] = useState<string[]>([]);
    const [ocasionIds, setOcasionIds] = useState<string[]>([]);
    const [tipo, setTipo] = useState<TipoProducto | null>(null);

    const toggleId = (setter: typeof setTematicaIds) => (id: string) =>
        setter((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));

    const { tematicas, ocasiones } = useFiltrosCatalogo();
    const { productos, loading, error, hayMas, cargarMas, refetch } = useCatalogo(tematicaIds, ocasionIds, tipo);

    return (
        <PublicLayout>
            <div className="mx-auto max-w-6xl px-4 py-6">
                <h1 className="text-2xl font-semibold tracking-[-0.02em] text-gray-900">Nuestras creaciones</h1>
                <p className="mt-1 text-sm text-gray-500">
                    Cotiza el pastel perfecto para tu ocasión especial
                </p>

                <div className="mt-4 space-y-2">
                    <FiltroTipoChips activo={tipo} onSeleccionar={setTipo} />
                    <FiltroCategorias
                        tematicas={tematicas}
                        ocasiones={ocasiones}
                        tematicaIds={tematicaIds}
                        ocasionIds={ocasionIds}
                        onToggleTematica={toggleId(setTematicaIds)}
                        onToggleOcasion={toggleId(setOcasionIds)}
                        onLimpiar={() => {
                            setTematicaIds([]);
                            setOcasionIds([]);
                        }}
                    />
                </div>

                {error && (
                    <div className="mt-6 rounded-2xl bg-red-50 p-4 text-center text-sm text-red-600 space-y-2">
                        <p>{error}</p>
                        <button type="button" onClick={refetch} className="font-medium text-red-700 underline">
                            Reintentar
                        </button>
                    </div>
                )}

                {!error && productos.length === 0 && loading && (
                    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {[1, 2, 3, 4, 5, 6].map((i) => (
                            <div key={i} className="animate-pulse overflow-hidden rounded-2xl ring-1 ring-black/5 bg-white">
                                <div className="aspect-square bg-gray-100" />
                                <div className="p-3 space-y-2">
                                    <div className="h-4 w-2/3 rounded bg-gray-200" />
                                    <div className="h-3 w-1/3 rounded bg-gray-100" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {!error && !loading && productos.length === 0 && (
                    <div className="py-16 text-center">
                        <CakeIcon className="mx-auto h-10 w-10 text-gray-300" />
                        <p className="mt-3 text-gray-500">No hay productos con estos filtros por ahora.</p>
                    </div>
                )}

                {productos.length > 0 && (
                    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {productos.map((p, i) => (
                            <ProductoCard key={p.id} producto={p} animationDelayMs={Math.min(i, 8) * 35} />
                        ))}
                    </div>
                )}

                {hayMas && (
                    <div className="mt-6 flex justify-center">
                        <button
                            type="button"
                            onClick={cargarMas}
                            disabled={loading}
                            className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-pink-700 ring-1 ring-black/10 transition-[background-color,transform] duration-150 ease-out hover:bg-gray-50 active:scale-[0.97] active:duration-100 disabled:opacity-50"
                        >
                            {loading ? "Cargando..." : "Cargar más"}
                        </button>
                    </div>
                )}
            </div>
        </PublicLayout>
    );
}
