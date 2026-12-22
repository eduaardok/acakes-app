// Reduce las fotos en el celular antes de subirlas: las cámaras actuales superan los 5 MB
// que acepta el servidor y con datos móviles tardan mucho. El servidor igual las guarda a
// 1600 px como máximo, así que no se pierde calidad en el sitio.
const LADO_MAXIMO = 1600;
const CALIDAD = 0.85;
const PESO_ACEPTABLE = 700 * 1024;

/** Devuelve la foto reducida, o la original si ya es liviana o el navegador no puede procesarla. */
export async function comprimirFoto(archivo: File): Promise<File> {
    if (archivo.size <= PESO_ACEPTABLE) return archivo;
    try {
        const imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
        const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
        const lienzo = document.createElement("canvas");
        lienzo.width = Math.round(imagen.width * escala);
        lienzo.height = Math.round(imagen.height * escala);

        const ctx = lienzo.getContext("2d");
        if (!ctx) return archivo;
        // JPEG no tiene transparencia: sin esto, el fondo de un PNG quedaría negro.
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, lienzo.width, lienzo.height);
        ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
        imagen.close();

        const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, "image/jpeg", CALIDAD));
        if (!blob || blob.size >= archivo.size) return archivo;
        return new File([blob], archivo.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
    } catch {
        return archivo;
    }
}

/** De una en una: decodificar varias fotos de 12 MP a la vez agota la memoria de un celular básico. */
export async function comprimirFotos(archivos: File[]): Promise<File[]> {
    const listas: File[] = [];
    for (const archivo of archivos) listas.push(await comprimirFoto(archivo));
    return listas;
}
