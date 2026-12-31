import { LOCALE } from "../negocio";

const HORA: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit", hour12: true };

/** "martes 22 de diciembre", a partir de YYYY-MM-DD. */
export function fechaDiaLarga(dia: string): string {
    const [y, m, d] = dia.split("-").map(Number);
    return new Date(y, m - 1, d)
        .toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" })
        .replace(",", "");
}

/** "22 de diciembre", a partir de YYYY-MM-DD. */
export function fechaDiaCorta(dia: string): string {
    const [y, m, d] = dia.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(LOCALE, { day: "numeric", month: "long" });
}

/** "martes 22 de diciembre, 1:00 p. m.". Sin zona horaria usa la de quien mira. */
export function fechaEntregaLarga(iso: string, timeZone?: string): string {
    const f = new Date(iso);
    const dia = f.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long", timeZone }).replace(",", "");
    return `${dia}, ${f.toLocaleTimeString(LOCALE, { ...HORA, timeZone })}`;
}

export function yaPasoLaHora(iso: string): boolean {
    return new Date(iso).getTime() < Date.now();
}

/** "1:00 p. m.", a partir de "13:00". */
export function horaCorta(hora: string): string {
    const [h, m] = hora.split(":").map(Number);
    return new Date(2000, 0, 1, h, m).toLocaleTimeString(LOCALE, HORA);
}

/** "Mar 22 dic, 1:00 p. m." — cabe en una línea en el celular. */
export function fechaEntregaCorta(iso: string): string {
    const f = new Date(iso);
    const dia = f
        .toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "short" })
        .replace(/[.,]/g, "");
    return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${f.toLocaleTimeString(LOCALE, HORA)}`;
}
