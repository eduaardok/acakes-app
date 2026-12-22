import { useCallback, useState } from "react";
import { ConfirmarContext, type Confirmar, type OpcionesConfirmar } from "../hooks/useConfirmar";
import { ConfirmDialog } from "./ConfirmDialog";

interface Pendiente extends OpcionesConfirmar {
    responder: (si: boolean) => void;
}

/** Muestra un solo diálogo de confirmación para todo el panel. Se usa con useConfirmar(). */
export function ConfirmarProvider({ children }: { children: React.ReactNode }) {
    const [pendiente, setPendiente] = useState<Pendiente | null>(null);

    const confirmar = useCallback<Confirmar>(
        (opciones) => new Promise((resolver) => setPendiente({ ...opciones, responder: resolver })),
        []
    );
    const cerrar = (si: boolean) => {
        pendiente?.responder(si);
        setPendiente(null);
    };

    return (
        <ConfirmarContext.Provider value={confirmar}>
            {children}
            {pendiente && (
                <ConfirmDialog
                    titulo={pendiente.titulo}
                    textoConfirmar={pendiente.confirmar}
                    textoCancelar={pendiente.cancelar}
                    destructivo={pendiente.destructivo}
                    onConfirmar={() => cerrar(true)}
                    onCancelar={() => cerrar(false)}
                >
                    <p>{pendiente.texto}</p>
                </ConfirmDialog>
            )}
        </ConfirmarContext.Provider>
    );
}
