export type EstadoSistema = "ok" | "atencion" | "falla" | "sinDato";

const PUNTO: Record<EstadoSistema, string> = {
    ok: "bg-green-500",
    atencion: "bg-amber-400",
    falla: "bg-red-500",
    sinDato: "bg-gray-300",
};

const TEXTO: Record<EstadoSistema, string> = {
    ok: "text-gray-900",
    atencion: "text-amber-800",
    falla: "text-red-700",
    sinDato: "text-gray-600",
};

// El color no basta para quien no lo distingue: el estado también se dice en texto.
const NOMBRE: Record<EstadoSistema, string> = {
    ok: "Bien",
    atencion: "Revisar",
    falla: "Falla",
    sinDato: "Sin dato",
};

interface Props {
    titulo: string;
    estado: EstadoSistema;
    resumen: string;
    children?: React.ReactNode;
}

/** Una pieza del sistema: qué es, cómo está y el detalle. */
export function TarjetaSistema({ titulo, estado, resumen, children }: Props) {
    return (
        <section className="flex flex-col rounded-2xl bg-white p-4 ring-1 ring-black/5">
            <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${PUNTO[estado]}`} aria-hidden />
                <h3 className="min-w-0 flex-1 text-sm font-medium text-gray-600">{titulo}</h3>
                <span className="sr-only">{NOMBRE[estado]}</span>
            </div>
            <p className={`mt-1.5 text-base font-semibold ${TEXTO[estado]}`}>{resumen}</p>
            {children && <div className="mt-1 space-y-1 text-sm text-gray-600">{children}</div>}
        </section>
    );
}
