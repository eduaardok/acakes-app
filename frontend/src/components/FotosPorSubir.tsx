import { useEffect, useMemo } from "react";
import { BotonSubirFoto } from "./BotonSubirFoto";
import { BotonSobreFoto } from "./BotonSobreFoto";
import { XIcon } from "./icons";

interface Props {
    fotos: File[];
    onChange: (fotos: File[]) => void;
}

/** Fotos de referencia elegidas antes de que exista el pedido: se suben al guardarlo. */
export function FotosPorSubir({ fotos, onChange }: Props) {
    const vistas = useMemo(() => fotos.map((f) => URL.createObjectURL(f)), [fotos]);
    useEffect(() => () => vistas.forEach((v) => URL.revokeObjectURL(v)), [vistas]);
    const agregar = (lista: FileList | null) => lista && onChange([...fotos, ...lista]);

    if (fotos.length === 0) return <BotonSubirFoto discreto multiple texto="Foto de referencia" onArchivos={agregar} />;
    return (
        <ul className="flex flex-wrap gap-2 py-3" aria-label="Fotos de referencia">
            {vistas.map((v, i) => (
                <li key={v} className="relative h-24 w-24 overflow-hidden rounded-xl bg-gray-100">
                    <img src={v} alt="" className="h-full w-full object-cover" />
                    <BotonSobreFoto esquina="derecha" aria-label={`Quitar foto ${i + 1}`} onClick={() => onChange(fotos.filter((_, j) => j !== i))}>
                        <XIcon className="h-4 w-4" />
                    </BotonSobreFoto>
                </li>
            ))}
            <li>
                <BotonSubirFoto compacto multiple texto="Agregar otra foto" onArchivos={agregar} />
            </li>
        </ul>
    );
}
