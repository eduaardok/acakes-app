import { horaCorta } from "../lib/fechaPedido";
import { AvisoFechaPedido } from "./AvisoFechaPedido";

interface Props {
    id: string;
    /** "2026-12-29T15:30". Mientras se llena puede faltar una parte: "2026-12-29T" o "T15:30". */
    value: string;
    onChange: (valor: string) => void;
    /** Al editar, el propio pedido no se cuenta en el aviso del día. */
    excluirId?: string;
}

/** Cada media hora, de 6:00 a 22:00. */
const HORAS = Array.from({ length: 33 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

const CAMPO =
    "min-h-13 w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-3 text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-pink-600/25";

/**
 * Día y hora por separado. El selector del celular que junta los dos arranca en la hora actual
 * (12:46) y así se guardaba; con una lista solo se eligen horas en punto o y media.
 */
export function CampoFechaHora({ id, value, onChange, excluirId }: Props) {
    const [dia = "", hora = ""] = value.split("T");
    const cambiar = (d: string, h: string) => onChange(d || h ? `${d}T${h}` : "");
    // Un pedido anterior puede tener otra hora: se conserva mientras no se cambie.
    const horas = hora && !HORAS.includes(hora) ? [...HORAS, hora].sort() : HORAS;

    return (
        <div>
            <div className="grid grid-cols-2 gap-2">
                <div className="min-w-0">
                    <label htmlFor={id} className="mb-1 block text-base font-medium text-gray-800">
                        Día de entrega
                    </label>
                    <input id={id} type="date" value={dia} onChange={(e) => cambiar(e.target.value, hora)} className={CAMPO} />
                </div>
                <div className="min-w-0">
                    <label htmlFor={`${id}-hora`} className="mb-1 block text-base font-medium text-gray-800">
                        Hora
                    </label>
                    <select id={`${id}-hora`} value={hora} onChange={(e) => cambiar(dia, e.target.value)} className={CAMPO}>
                        <option value="">Elegir</option>
                        {horas.map((h) => (
                            <option key={h} value={h}>
                                {horaCorta(h)}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
            {/* Sin hora todavía, hoy no cuenta como pasado. */}
            <AvisoFechaPedido fecha={dia ? `${dia}T${hora || "23:59"}` : ""} excluirId={excluirId} />
        </div>
    );
}
