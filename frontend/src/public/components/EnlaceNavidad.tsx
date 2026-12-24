import { Link } from "react-router-dom";
import { EstrellaIcon } from "../../components/Navidad";
import { useFiltrosCatalogo } from "../hooks/useFiltrosCatalogo";
import { slug } from "../lib/filtrosUrl";

/** Aviso de temporada de la portada: lleva al catálogo ya filtrado por la categoría de Navidad. */
export function EnlaceNavidad() {
    const { tematicas, ocasiones } = useFiltrosCatalogo();
    // "Navidad", "Navideño"… en cualquiera de los dos grupos. Si no hay, el catálogo completo.
    const buscar = (lista: { nombre: string }[]) => lista.map((c) => slug(c.nombre)).find((s) => s.startsWith("navid"));
    const ocasion = buscar(ocasiones);
    const tema = buscar(tematicas);
    const filtro = ocasion ? `?ocasion=${ocasion}` : tema ? `?tema=${tema}` : "";

    return (
        <Link
            to={`/catalogo${filtro}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-red-50 px-3.5 py-1.5 text-sm font-medium text-red-800 ring-1 ring-red-600/15 transition-[background-color,transform] duration-150 ease-out hover:bg-red-100 active:scale-[0.97] active:duration-100"
        >
            <EstrellaIcon className="h-4 w-4 text-amber-500" />
            Felices fiestas · Pide tu pastel navideño
            <span aria-hidden="true">→</span>
        </Link>
    );
}
