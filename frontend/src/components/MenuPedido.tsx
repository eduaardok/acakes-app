import { Dialogo } from "./Dialogo";

export interface OpcionMenu {
    texto: string;
    destructivo?: boolean;
    /** Abre una página aparte en vez de ejecutar una acción. */
    enlace?: string;
    alElegir?: () => void;
}

interface Props {
    opciones: OpcionMenu[];
    onCerrar: () => void;
}

/** Lo que se usa de vez en cuando, fuera de la vista hasta que se pide con "…". */
export function MenuPedido({ opciones, onCerrar }: Props) {
    const clase = (o: OpcionMenu) =>
        `flex min-h-13 w-full items-center px-1 py-3 text-left text-base font-medium active:bg-gray-50 ${
            o.destructivo ? "text-red-700" : "text-gray-900"
        }`;
    return (
        <Dialogo titulo="Opciones del pedido" onCerrar={onCerrar}>
            <ul className="divide-y divide-gray-100">
                {opciones.map((o) => (
                    <li key={o.texto}>
                        {o.enlace ? (
                            <a href={o.enlace} target="_blank" rel="noopener noreferrer" onClick={onCerrar} className={clase(o)}>
                                {o.texto}
                            </a>
                        ) : (
                            <button
                                type="button"
                                // Primero se cierra: varias opciones abren otra ventana.
                                onClick={() => {
                                    onCerrar();
                                    o.alElegir?.();
                                }}
                                className={clase(o)}
                            >
                                {o.texto}
                            </button>
                        )}
                    </li>
                ))}
            </ul>
        </Dialogo>
    );
}
