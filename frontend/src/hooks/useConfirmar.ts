import { createContext, useContext } from "react";

export interface OpcionesConfirmar {
    titulo: string;
    texto: string;
    confirmar: string;
    cancelar?: string;
    destructivo?: boolean;
}

export type Confirmar = (opciones: OpcionesConfirmar) => Promise<boolean>;

export const ConfirmarContext = createContext<Confirmar | null>(null);

/** Reemplazo de window.confirm con el diseño del panel: `if (!(await confirmar({...}))) return;` */
export function useConfirmar(): Confirmar {
    const confirmar = useContext(ConfirmarContext);
    if (!confirmar) throw new Error("useConfirmar necesita <ConfirmarProvider>");
    return confirmar;
}
