// Teléfonos en formato internacional (E.164, "+593991234567"), que es como los guarda el
// backend. Misma regla que backend/src/lib/telefono.ts.
import { getCountryCallingCode, parsePhoneNumberFromString, type CountryCode, type PhoneNumber } from "libphonenumber-js";
import { NEGOCIO_PAIS } from "../negocio";

const PAIS = NEGOCIO_PAIS as CountryCode;

function leer(crudo: string): PhoneNumber | null {
    const texto = crudo.trim();
    if (!texto) return null;

    // Sin "+" se asume el país del negocio; con "+" o "00" manda el código de país.
    const local = parsePhoneNumberFromString(texto, PAIS);
    if (local?.isValid()) return local;

    // Número de otro país copiado sin el "+" (573001234567).
    const digitos = texto.replace(/\D/g, "");
    if (!texto.startsWith("+") && !digitos.startsWith("0") && digitos.length >= 10) {
        const conCodigo = parsePhoneNumberFromString(`+${digitos}`);
        if (conCodigo?.isValid()) return conCodigo;
    }
    return null;
}

const nombresPaises = new Intl.DisplayNames(["es"], { type: "region" });

/** Los del país del negocio se muestran como se dictan (099 123 4567); los demás, con su código. */
function formatear(numero: PhoneNumber): string {
    return numero.countryCallingCode === getCountryCallingCode(PAIS) ? numero.formatNational() : numero.formatInternational();
}

export interface TelefonoDetectado {
    /** "Ecuador", "Colombia"… o el código si el país no se puede precisar. */
    pais: string;
    formato: string;
}

/** Qué número y de qué país es lo escrito; null si todavía no es un teléfono válido. */
export function detectarTelefono(crudo: string): TelefonoDetectado | null {
    const numero = leer(crudo);
    if (!numero) return null;
    return {
        pais: (numero.country && nombresPaises.of(numero.country)) || `Código +${numero.countryCallingCode}`,
        formato: formatear(numero),
    };
}

/** Teléfono guardado, listo para mostrar. Si es antiguo y no se entiende, tal cual. */
export function formatoTelefono(guardado: string): string {
    const numero = leer(guardado);
    return numero ? formatear(numero) : guardado;
}

/** Enlace para escribirle a un cliente; null si su teléfono no es válido. */
export function whatsappClienteUrl(telefono: string, mensaje?: string): string | null {
    const numero = leer(telefono);
    if (!numero) return null;
    const texto = mensaje ? `?text=${encodeURIComponent(mensaje)}` : "";
    return `https://wa.me/${numero.number.slice(1)}${texto}`;
}

export const MENSAJE_TELEFONO_INVALIDO =
    "Número incompleto. Si es de otro país, empieza con + y el código.";
