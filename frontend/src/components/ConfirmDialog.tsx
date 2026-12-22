import { Button } from "./Button";
import { Dialogo } from "./Dialogo";

interface Props {
    titulo: string;
    /** Cuerpo del diálogo: texto o markup (ej. una advertencia de cascada). */
    children: React.ReactNode;
    textoConfirmar: string;
    textoCancelar?: string;
    /** Rojo para acciones destructivas; primario para el resto. */
    destructivo?: boolean;
    cargando?: boolean;
    /** Error del backend, mostrado dentro del diálogo sin cerrarlo. */
    error?: string | null;
    onConfirmar: () => void;
    onCancelar: () => void;
}

/**
 * Confirmación modal. Para un simple "¿seguro?" conviene useConfirmar(); este componente es
 * para cuando hay que explicar consecuencias y mostrar el error del backend sin cerrar.
 */
export function ConfirmDialog({
    titulo,
    children,
    textoConfirmar,
    textoCancelar = "Cancelar",
    destructivo,
    cargando,
    error,
    onConfirmar,
    onCancelar,
}: Props) {
    return (
        <Dialogo titulo={titulo} onCerrar={onCancelar} bloqueado={cargando}>
            <div className="space-y-2 text-base text-gray-600">{children}</div>

            {error && (
                <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </p>
            )}

            <div className="flex gap-2">
                <Button type="button" variant="secondary" size="sm" className="flex-1" disabled={cargando} onClick={onCancelar}>
                    {textoCancelar}
                </Button>
                <Button
                    type="button"
                    variant={destructivo ? "danger" : "primary"}
                    size="sm"
                    className="flex-1"
                    loading={cargando}
                    onClick={onConfirmar}
                >
                    {textoConfirmar}
                </Button>
            </div>
        </Dialogo>
    );
}
