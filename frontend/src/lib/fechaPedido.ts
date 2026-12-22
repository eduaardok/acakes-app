const HORA: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit", hour12: true };

/** "martes 22 de diciembre", a partir de YYYY-MM-DD. */
export function fechaDiaLarga(dia: string): string {
    const [y, m, d] = dia.split("-").map(Number);
    return new Date(y, m - 1, d)
        .toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" })
        .replace(",", "");
}

/** "martes 22 de diciembre, 1:00 p. m." */
export function fechaEntregaLarga(iso: string): string {
    const f = new Date(iso);
    const dia = f.toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
    return `${dia}, ${f.toLocaleTimeString("es-EC", HORA)}`;
}

/** "Mar 22 dic, 1:00 p. m." — cabe en una línea en el celular. */
export function fechaEntregaCorta(iso: string): string {
    const f = new Date(iso);
    const dia = f
        .toLocaleDateString("es-EC", { weekday: "short", day: "numeric", month: "short" })
        .replace(/[.,]/g, "");
    return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${f.toLocaleTimeString("es-EC", HORA)}`;
}
