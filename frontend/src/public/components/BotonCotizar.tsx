import { useState, type ReactNode } from "react";
import { CotizarDialogo } from "./CotizarDialogo";

interface Props {
    className: string;
    children: ReactNode;
}

/** "Cotizar" general, sin un producto elegido: el cliente cuenta su propia idea. */
export function BotonCotizar({ className, children }: Props) {
    const [abierto, setAbierto] = useState(false);
    return (
        <>
            <button type="button" onClick={() => setAbierto(true)} className={className}>
                {children}
            </button>
            {abierto && <CotizarDialogo onCerrar={() => setAbierto(false)} />}
        </>
    );
}
