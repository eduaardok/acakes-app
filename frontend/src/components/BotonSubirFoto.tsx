import { CameraIcon } from "./icons";
import { Spinner } from "./Spinner";

interface Props {
    texto: string;
    subiendo?: boolean;
    multiple?: boolean;
    /** Cuadro del tamaño de una miniatura, solo con el ícono. */
    compacto?: boolean;
    /** Sin fondo: para cuando subir una foto no es lo principal de la pantalla. */
    discreto?: boolean;
    onArchivos: (archivos: FileList | null) => void;
}

/** Botón para elegir o tomar fotos. El campo sigue siendo alcanzable con teclado. */
export function BotonSubirFoto({ texto, subiendo, multiple, compacto, discreto, onArchivos }: Props) {
    const forma = compacto
        ? "h-24 w-24 justify-center rounded-xl bg-gray-100 text-gray-600 active:bg-gray-200"
        : discreto
          ? "-my-1 min-h-11 gap-2 rounded-lg text-base font-medium text-gray-700"
          : "min-h-12 justify-center gap-2 rounded-xl bg-pink-50 px-4 py-3 text-base font-semibold text-pink-700 ring-1 ring-pink-600/20 active:bg-pink-100";
    return (
        <label
            className={`flex cursor-pointer items-center ${forma} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pink-600 ${
                subiendo ? "opacity-60" : ""
            }`}
        >
            {subiendo ? <Spinner className="h-5 w-5" /> : <CameraIcon className="h-5 w-5" />}
            <span className={compacto ? "sr-only" : undefined}>{subiendo ? "Subiendo..." : texto}</span>
            <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple={multiple}
                className="sr-only"
                disabled={subiendo}
                onChange={(e) => {
                    onArchivos(e.target.files);
                    // Permite volver a elegir la misma foto si la subida falló.
                    e.target.value = "";
                }}
            />
        </label>
    );
}
