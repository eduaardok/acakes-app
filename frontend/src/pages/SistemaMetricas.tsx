import { usePageTitle } from "../hooks/usePageTitle";
import { useMetricas, type Metricas } from "../hooks/useMetricas";
import { SistemaLayout } from "../components/SistemaLayout";
import { IconButton } from "../components/IconButton";
import { Skeleton } from "../components/Skeleton";
import { RefreshIcon } from "../components/icons";
import { ROL_LABEL } from "../lib/authAdmin";
import { LOCALE } from "../negocio";

// Misma tarjeta de número que Ingresos: label chico arriba, cifra grande en
// brand-purple, nota gris abajo.
function CardNumero({
    label,
    valor,
    nota,
}: {
    label: string;
    valor: number;
    nota?: string;
}) {
    return (
        <div className="animate-rise-in rounded-2xl ring-1 ring-black/5 bg-white p-4">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-600">{label}</p>
            <p className="text-3xl font-bold tracking-[-0.02em] tabular-nums text-brand-purple-700">{valor}</p>
            {nota && <p className="mt-1 text-xs text-gray-600">{nota}</p>}
        </div>
    );
}

const MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const etiquetaMes = (yyyyMm: string) => MES_CORTO[Number(yyyyMm.slice(5, 7)) - 1] ?? yyyyMm;

// Barras en SVG a mano: seis valores no justifican una librería. viewBox
// fijo y width 100% para que escale con la tarjeta sin recalcular nada.
function GraficoBarras({ datos }: { datos: Metricas["registrosClientesPorMes"] }) {
    const ANCHO = 300;
    const ALTO = 120;
    const MARGEN_INF = 18; // espacio para las etiquetas de mes
    const MARGEN_SUP = 14; // espacio para el número encima de la barra
    const maximo = Math.max(1, ...datos.map((d) => d.cantidad));
    const paso = ANCHO / datos.length;
    const anchoBarra = paso * 0.56;
    const altoUtil = ALTO - MARGEN_INF - MARGEN_SUP;

    return (
        <svg
            viewBox={`0 0 ${ANCHO} ${ALTO}`}
            className="h-auto w-full"
            role="img"
            aria-label={`Registros de clientes por mes: ${datos
                .map((d) => `${etiquetaMes(d.mes)} ${d.cantidad}`)
                .join(", ")}`}
        >
            {/* Línea base */}
            <line
                x1="0"
                y1={ALTO - MARGEN_INF}
                x2={ANCHO}
                y2={ALTO - MARGEN_INF}
                className="stroke-gray-200"
                strokeWidth="1"
            />
            {datos.map((d, i) => {
                const alto = (d.cantidad / maximo) * altoUtil;
                const x = i * paso + (paso - anchoBarra) / 2;
                const y = ALTO - MARGEN_INF - alto;
                const esActual = i === datos.length - 1;
                return (
                    <g key={d.mes}>
                        {/* Un mes en 0 deja una marca mínima: la ausencia también es dato. */}
                        <rect
                            x={x}
                            y={d.cantidad === 0 ? ALTO - MARGEN_INF - 2 : y}
                            width={anchoBarra}
                            height={d.cantidad === 0 ? 2 : alto}
                            rx="3"
                            className={esActual ? "fill-pink-600" : "fill-brand-purple-300"}
                        />
                        <text
                            x={x + anchoBarra / 2}
                            y={(d.cantidad === 0 ? ALTO - MARGEN_INF - 2 : y) - 4}
                            textAnchor="middle"
                            className="fill-gray-500"
                            fontSize="9"
                            fontWeight="600"
                        >
                            {d.cantidad}
                        </text>
                        <text
                            x={x + anchoBarra / 2}
                            y={ALTO - 5}
                            textAnchor="middle"
                            className={esActual ? "fill-gray-700" : "fill-gray-400"}
                            fontSize="9"
                        >
                            {etiquetaMes(d.mes)}
                        </text>
                    </g>
                );
            })}
        </svg>
    );
}

export default function SistemaMetricas() {
    usePageTitle("Métricas del sistema");
    const { data, loading, error, refetch } = useMetricas();

    const sumaVentana = data?.registrosClientesPorMes.reduce((s, d) => s + d.cantidad, 0) ?? 0;

    return (
        <SistemaLayout>
            <section className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Métricas
                        </h2>
                        <p className="mt-1 text-xs text-gray-600">
                            Tamaño del sistema en este momento. Se recalcula en cada carga.
                        </p>
                    </div>
                    <IconButton
                        type="button"
                        onClick={refetch}
                        aria-label="Recargar"
                        className="shrink-0"
                    >
                        <RefreshIcon className="h-4 w-4" />
                    </IconButton>
                </div>

                {loading && (
                    <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                            <Skeleton className="h-24 rounded-2xl" />
                            <Skeleton className="h-24 rounded-2xl" />
                            <Skeleton className="h-24 rounded-2xl" />
                            <Skeleton className="h-24 rounded-2xl" />
                        </div>
                        <Skeleton className="h-44 rounded-2xl" />
                    </div>
                )}

                {!loading && error && (
                    <div className="rounded-2xl bg-red-50 p-4 text-center">
                        <p className="text-sm text-red-700">{error}</p>
                    </div>
                )}

                {!loading && !error && data && (
                    <>
                        <div className="grid grid-cols-2 gap-3">
                            <CardNumero
                                label="Usuarios del panel"
                                valor={data.totalUsuarios.total}
                                nota={`${data.totalUsuarios.porRole.SYSTEM_ADMIN} ${
                                    ROL_LABEL.SYSTEM_ADMIN.toLowerCase()
                                } · ${data.totalUsuarios.porRole.ADMIN} ${ROL_LABEL.ADMIN.toLowerCase()}`}
                            />
                            <CardNumero
                                label="Cuentas de clientes"
                                valor={data.totalClientes}
                                nota="Registradas en el catálogo"
                            />
                            <CardNumero label="Productos" valor={data.totalProductos} />
                            <CardNumero label="Pedidos" valor={data.totalPedidos} nota="Histórico total" />
                        </div>

                        <div className="animate-rise-in rounded-2xl ring-1 ring-black/5 bg-white p-4">
                            <div className="mb-3 flex items-baseline justify-between gap-2">
                                <p className="text-xs font-medium uppercase tracking-wide text-gray-600">
                                    Registros de clientes por mes
                                </p>
                                <p className="text-xs text-gray-600">
                                    {sumaVentana} en 6 meses
                                </p>
                            </div>
                            <GraficoBarras datos={data.registrosClientesPorMes} />
                        </div>

                        <p className="px-1 text-xs text-gray-600">
                            Calculado{" "}
                            {new Date(data.generadoEn).toLocaleTimeString(LOCALE, {
                                hour: "2-digit",
                                minute: "2-digit",
                                second: "2-digit",
                            })}
                        </p>
                    </>
                )}
            </section>
        </SistemaLayout>
    );
}
