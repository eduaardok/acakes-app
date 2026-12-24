import { useState } from "react";
import { api } from "../lib/api";
import { useCuentas, type CuentaCobro } from "../hooks/useCuentas";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { CheckIcon, PencilIcon, XIcon } from "./icons";

const CAMPO =
    "min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-pink-600/25";

/** Quién puede recibir transferencias. Sale como "Transferencia a …" al registrar un pago. */
export function CuentasCobro() {
    const { cuentas, error: errorCarga, recargar } = useCuentas();
    const [nueva, setNueva] = useState("");
    const [editando, setEditando] = useState<{ id: number; nombre: string } | null>(null);
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const ejecutar = async (accion: () => Promise<unknown>) => {
        setOcupado(true);
        setError(null);
        try {
            await accion();
            await recargar();
            return true;
        } catch (err) {
            setError(err instanceof Error ? err.message : "No se pudo guardar");
            return false;
        } finally {
            setOcupado(false);
        }
    };

    const agregar = async () => {
        if (nueva.trim() && (await ejecutar(() => api.post("/cuentas", { nombre: nueva })))) setNueva("");
    };
    const renombrar = async () => {
        if (!editando?.nombre.trim()) return;
        if (await ejecutar(() => api.patch(`/cuentas/${editando.id}`, { nombre: editando.nombre }))) setEditando(null);
    };
    // Con pagos se oculta (para no perder el historial); sin pagos se borra.
    const quitar = (c: CuentaCobro) =>
        ejecutar(() => (c.pagos > 0 ? api.patch(`/cuentas/${c.id}`, { activa: false }) : api.del(`/cuentas/${c.id}`)));

    return (
        <section className="space-y-3 border-t border-gray-200 pt-6" aria-labelledby="cuentas-cobro">
            <div>
                <h2 id="cuentas-cobro" className="text-sm font-semibold uppercase tracking-wide text-gray-500">
                    Quién recibe transferencias
                </h2>
                <p className="mt-1 text-base text-gray-600">
                    Al registrar un pago saldrá &quot;Transferencia a&quot; y el nombre. Escribe solo el nombre, no el número de cuenta.
                </p>
            </div>

            {errorCarga && <p className="text-base text-red-700">No se pudo cargar la lista.</p>}
            {cuentas && cuentas.length > 0 && (
                <ul className="divide-y divide-gray-100 rounded-2xl bg-white ring-1 ring-black/5">
                    {cuentas.map((c) => (
                        <li key={c.id} className="flex min-h-14 items-center gap-2 px-4 py-2">
                            {editando?.id === c.id ? (
                                <>
                                    <input
                                        autoFocus
                                        aria-label="Nombre"
                                        maxLength={40}
                                        value={editando.nombre}
                                        onChange={(e) => setEditando({ id: c.id, nombre: e.target.value })}
                                        onKeyDown={(e) => e.key === "Enter" && void renombrar()}
                                        className={CAMPO}
                                    />
                                    <IconButton type="button" disabled={ocupado} onClick={() => void renombrar()} aria-label="Guardar">
                                        <CheckIcon />
                                    </IconButton>
                                    <IconButton type="button" onClick={() => setEditando(null)} aria-label="Cancelar">
                                        <XIcon />
                                    </IconButton>
                                </>
                            ) : (
                                <>
                                    <span className={`flex-1 text-base ${c.activa ? "text-gray-900" : "text-gray-500"}`}>
                                        {c.nombre}
                                        {!c.activa && " (oculta)"}
                                    </span>
                                    <IconButton
                                        type="button"
                                        onClick={() => setEditando({ id: c.id, nombre: c.nombre })}
                                        aria-label={`Cambiar el nombre de ${c.nombre}`}
                                    >
                                        <PencilIcon />
                                    </IconButton>
                                    <button
                                        type="button"
                                        disabled={ocupado}
                                        onClick={() =>
                                            void (c.activa ? quitar(c) : ejecutar(() => api.patch(`/cuentas/${c.id}`, { activa: true })))
                                        }
                                        aria-label={`${!c.activa ? "Mostrar" : c.pagos > 0 ? "Ocultar" : "Eliminar"} ${c.nombre}`}
                                        className="min-h-11 pl-2 text-base font-medium text-pink-700"
                                    >
                                        {!c.activa ? "Mostrar" : c.pagos > 0 ? "Ocultar" : "Eliminar"}
                                    </button>
                                </>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            <form
                className="flex gap-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    void agregar();
                }}
            >
                <input
                    aria-label="Nombre de quien recibe"
                    placeholder="Nombre"
                    maxLength={40}
                    value={nueva}
                    onChange={(e) => setNueva(e.target.value)}
                    className={CAMPO}
                />
                <Button type="submit" size="sm" disabled={!nueva.trim()} loading={ocupado}>
                    Agregar
                </Button>
            </form>
            {error && (
                <p role="alert" className="text-base text-red-700">
                    {error}
                </p>
            )}
        </section>
    );
}
