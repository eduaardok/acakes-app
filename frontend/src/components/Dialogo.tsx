import { useLayoutEffect, useId, useRef } from "react";
import { XIcon } from "./icons";

interface Props {
    titulo: string;
    onCerrar: () => void;
    /** Mientras una acción está en curso no se puede cerrar. */
    bloqueado?: boolean;
    children: React.ReactNode;
}

/**
 * Ventana modal del panel. Usa <dialog> nativo: retiene el foco, bloquea lo de atrás, cierra
 * con Escape y devuelve el foco al botón que la abrió.
 */
export function Dialogo({ titulo, onCerrar, bloqueado, children }: Props) {
    const ref = useRef<HTMLDialogElement>(null);
    const idTitulo = useId();

    // Layout: al desmontar se cierra antes de salir del DOM, y así el foco vuelve a su botón.
    useLayoutEffect(() => {
        const dialogo = ref.current;
        dialogo?.showModal();
        return () => dialogo?.close();
    }, []);

    return (
        <dialog
            ref={ref}
            aria-labelledby={idTitulo}
            onCancel={(e) => {
                e.preventDefault();
                if (!bloqueado) onCerrar();
            }}
            // overflow-visible: las listas desplegables de adentro pueden sobresalir.
            className="animate-materialize m-auto w-[calc(100%-2rem)] max-w-sm space-y-4 overflow-visible rounded-3xl bg-white p-5 shadow-2xl shadow-black/25 backdrop:bg-black/40 backdrop:backdrop-blur-sm"
        >
            <div className="flex items-start justify-between gap-3">
                <h2 id={idTitulo} className="text-lg font-semibold text-gray-900">
                    {titulo}
                </h2>
                <button
                    type="button"
                    onClick={onCerrar}
                    disabled={bloqueado}
                    aria-label="Cerrar"
                    className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-600 active:bg-gray-100 disabled:opacity-50"
                >
                    <XIcon className="h-5 w-5" />
                </button>
            </div>
            {children}
        </dialog>
    );
}
