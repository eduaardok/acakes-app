import { useLayoutEffect, useRef } from "react";
import { XIcon } from "../../components/icons";

interface Props {
    url: string;
    nombre: string;
    onCerrar: () => void;
    /** Acciones sobre la foto, abajo. */
    children?: React.ReactNode;
}

/** Foto a pantalla completa. Se cierra con la X, con Escape o tocando fuera. */
export function FotoAmpliada({ url, nombre, onCerrar, children }: Props) {
    const ref = useRef<HTMLDialogElement>(null);

    // Layout: al desmontar se cierra antes de salir del DOM, y así el foco vuelve a su botón.
    useLayoutEffect(() => {
        const dialogo = ref.current;
        dialogo?.showModal();
        const previo = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previo;
            dialogo?.close();
        };
    }, []);

    return (
        <dialog
            ref={ref}
            aria-label={`Foto de ${nombre}`}
            onCancel={(e) => {
                e.preventDefault();
                onCerrar();
            }}
            onClick={(e) => {
                if (e.target === e.currentTarget) onCerrar();
            }}
            className="animate-fade-in m-0 h-dvh max-h-none w-screen max-w-none items-center justify-center bg-black/85 p-4 open:flex"
        >
            <button
                type="button"
                onClick={onCerrar}
                aria-label="Cerrar"
                className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white active:bg-white/25"
            >
                <XIcon className="h-5 w-5" />
            </button>
            <img src={url} alt={nombre} className="max-h-full max-w-full object-contain" />
            {children && (
                <div className="absolute inset-x-0 bottom-0 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
            )}
        </dialog>
    );
}
