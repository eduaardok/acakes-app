/** Mismo mínimo que MIN_PASSWORD_ADMIN en backend/src/lib/sesionAdmin.ts. */
export const MIN_PASSWORD_ADMIN = 10;

// Sin caracteres que se confundan al dictarla o copiarla a mano (0/o, 1/l/i).
const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";

/** Contraseña al azar fácil de dictar: "k7mw-x3fp-9hrt". */
export function generarPassword(): string {
    // Se descartan los valores que harían más probables a las primeras letras.
    const tope = 256 - (256 % LETRAS.length);
    let salida = "";
    while (salida.length < 12) {
        for (const n of crypto.getRandomValues(new Uint8Array(16))) {
            if (n < tope && salida.length < 12) salida += LETRAS[n % LETRAS.length];
        }
    }
    return salida.replace(/(.{4})(?=.)/g, "$1-");
}
