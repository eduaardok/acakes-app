import { useEffect, useState } from "react";
import { useConfirmar } from "../hooks/useConfirmar";
import { api } from "../lib/api";
import { comprimirFoto } from "../lib/comprimirFoto";
import { BotonSobreFoto } from "./BotonSobreFoto";
import { BotonSubirFoto } from "./BotonSubirFoto";
import { TrashIcon } from "./icons";

const MAX_FOTOS = 3;

interface Foto {
    id: number;
}

/** La foto es privada: se pide con la sesión y no con una dirección que se pueda compartir. */
function Miniatura({ id }: { id: number }) {
    const [url, setUrl] = useState<string | null>(null);
    useEffect(() => {
        let creada: string | null = null;
        let cancelado = false;
        api.blob(`/fotos-lugar/${id}`).then(
            (b) => {
                if (cancelado) return;
                creada = URL.createObjectURL(b);
                setUrl(creada);
            },
            () => {}
        );
        return () => {
            cancelado = true;
            if (creada) URL.revokeObjectURL(creada);
        };
    }, [id]);
    return url && <img src={url} alt="" className="h-full w-full object-cover" />;
}

/** Fotos de dónde se retira, para el cliente que no conoce. */
export function FotosLugar() {
    const confirmar = useConfirmar();
    const [fotos, setFotos] = useState<Foto[] | null>(null);
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        api.get<Foto[]>("/fotos-lugar").then(setFotos, () => setError("No se pudieron cargar las fotos."));
    }, []);

    const ejecutar = async (accion: () => Promise<Foto[]>) => {
        setOcupado(true);
        setError(null);
        try {
            setFotos(await accion());
        } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo guardar");
        } finally {
            setOcupado(false);
        }
    };

    const subir = (archivo: File | undefined) => {
        if (!archivo) return;
        void ejecutar(async () => {
            const formData = new FormData();
            formData.set("imagen", await comprimirFoto(archivo));
            return api.postForm<Foto[]>("/fotos-lugar", formData);
        });
    };

    const eliminar = async (id: number) => {
        const si = await confirmar({
            titulo: "¿Eliminar esta foto?",
            texto: "Los clientes dejarán de verla.",
            confirmar: "Eliminar",
            destructivo: true,
        });
        if (si) void ejecutar(() => api.del<Foto[]>(`/fotos-lugar/${id}`));
    };

    return (
        <section className="space-y-3 border-t border-gray-200 pt-6" aria-labelledby="fotos-lugar">
            <div>
                <h2 id="fotos-lugar" className="text-sm font-semibold uppercase tracking-wide text-gray-500">Fotos del lugar de retiro</h2>
                <p className="mt-1 text-base text-gray-600">
                    El cliente puede abrirlas desde su boleto, solo mientras tenga un pedido por retirar.
                </p>
            </div>
            {fotos && fotos.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                    {fotos.map((f, i) => (
                        <li key={f.id} className="relative h-24 w-24 overflow-hidden rounded-xl bg-gray-100">
                            <Miniatura id={f.id} />
                            <BotonSobreFoto esquina="derecha" disabled={ocupado} aria-label={`Eliminar foto ${i + 1}`} onClick={() => void eliminar(f.id)}>
                                <TrashIcon className="h-4 w-4" />
                            </BotonSobreFoto>
                        </li>
                    ))}
                </ul>
            )}
            {fotos && fotos.length < MAX_FOTOS && (
                <BotonSubirFoto texto="Agregar foto" subiendo={ocupado} onArchivos={(l) => subir(l?.[0])} />
            )}
            {error && <p role="alert" className="text-base text-red-700">{error}</p>}
        </section>
    );
}
