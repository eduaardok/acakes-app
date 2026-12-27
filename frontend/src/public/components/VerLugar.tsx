import { useId, useState } from "react";
import { ChevronDownIcon } from "../../components/icons";
import { publicUrl } from "../lib/publicApi";
import { FotoAmpliada } from "./FotoAmpliada";

/** Fotos del lugar, plegadas: son para quien no conoce y se descargan solo al abrirlas. */
export function VerLugar({ codigo, fotos }: { codigo: string; fotos: number[] }) {
    const id = useId();
    const [abierto, setAbierto] = useState(false);
    const [ampliada, setAmpliada] = useState<string | null>(null);
    if (fotos.length === 0) return null;

    return (
        <div className="mt-3 border-t border-gray-100 pt-1">
            <button
                type="button"
                onClick={() => setAbierto((v) => !v)}
                aria-expanded={abierto}
                aria-controls={id}
                className="-mb-2 flex min-h-11 w-full items-center justify-between gap-3 text-left text-base text-gray-600"
            >
                ¿No conoces el lugar? {abierto ? "Ocultar" : fotos.length === 1 ? "Ver foto" : "Ver fotos"}
                <ChevronDownIcon className={`h-5 w-5 shrink-0 transition-transform duration-150 ${abierto ? "rotate-180" : ""}`} />
            </button>
            {abierto && (
                <ul id={id} className="mt-3 flex flex-wrap gap-2">
                    {fotos.map((f, i) => {
                        const url = publicUrl(`/pedido/${codigo}/lugar/${f}`);
                        return (
                            <li key={f}>
                                <button
                                    type="button"
                                    onClick={() => setAmpliada(url)}
                                    aria-label={`Ver en grande la foto ${i + 1} del lugar`}
                                    className="block h-24 w-24 overflow-hidden rounded-xl bg-gray-100 transition-transform duration-150 ease-out active:scale-95 active:duration-100"
                                >
                                    <img src={url} alt="" className="h-full w-full object-cover" />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
            {ampliada && <FotoAmpliada url={ampliada} nombre="el lugar de retiro" onCerrar={() => setAmpliada(null)} />}
        </div>
    );
}
