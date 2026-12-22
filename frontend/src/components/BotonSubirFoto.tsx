import { CameraIcon } from "./icons";
import { Spinner } from "./Spinner";

interface Props {
    texto: string;
    subiendo?: boolean;
    multiple?: boolean;
    onArchivos: (archivos: FileList | null) => void;
}

/** Botón para elegir o tomar fotos. El campo sigue siendo alcanzable con teclado. */
export function BotonSubirFoto({ texto, subiendo, multiple, onArchivos }: Props) {
    return (
        <label
            className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-pink-50 px-4 py-3 text-base font-semibold text-pink-700 ring-1 ring-pink-600/20 active:bg-pink-100 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-pink-600 ${
                subiendo ? "opacity-60" : ""
            }`}
        >
            {subiendo ? <Spinner className="h-5 w-5" /> : <CameraIcon className="h-5 w-5" />}
            {subiendo ? "Subiendo..." : texto}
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
