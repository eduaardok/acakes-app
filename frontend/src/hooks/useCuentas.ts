import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

/** Alguien que puede recibir transferencias. */
export interface CuentaCobro {
    id: number;
    nombre: string;
    /** false = no se ofrece al registrar pagos nuevos. */
    activa: boolean;
    /** Cuántos pagos ha recibido: con alguno, solo se puede ocultar. */
    pagos: number;
}

export function useCuentas() {
    const [cuentas, setCuentas] = useState<CuentaCobro[] | null>(null);
    const [error, setError] = useState(false);

    const recargar = useCallback(
        () =>
            api.get<CuentaCobro[]>("/cuentas").then(
                (lista) => {
                    setCuentas(lista);
                    setError(false);
                },
                () => setError(true)
            ),
        []
    );

    useEffect(() => {
        void recargar();
    }, [recargar]);

    return { cuentas, error, recargar };
}
