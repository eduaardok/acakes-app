const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

function getToken(): string | null {
    return localStorage.getItem("token");
}

// El servidor entrega un token nuevo cuando el actual tiene más de un día, para que la sesión
// no venza mientras se use. Solo reemplaza al que hizo la petición: si entretanto se cerró la
// sesión o entró otra persona, no debe revivir la anterior.
function renovarToken(res: Response, usado: string | null): void {
    const nuevo = res.headers.get("X-Token-Nuevo");
    if (nuevo && usado && getToken() === usado) localStorage.setItem("token", nuevo);
}

interface OpcionesRequest {
    /**
     * Por defecto un 401 cierra la sesión (token vencido o inválido). Para
     * endpoints donde 401 significa "la contraseña que escribiste no es la
     * correcta" (POST /auth/login, PATCH /auth/me), pasar false: se muestra el error y la sesión
     * sigue abierta.
     */
    cerrarSesionEn401?: boolean;
}

async function request<T>(
    path: string,
    options: RequestInit = {},
    { cerrarSesionEn401 = true }: OpcionesRequest = {}
): Promise<T> {
    const token = getToken();

    const res = await fetch(`${API_URL}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            // El backend usa este offset para interpretar "YYYY-MM-DD" según el calendario local del dispositivo.
            // new Date().getTimezoneOffset(): minutos a sumar a la hora local para obtener UTC (ej. Ecuador = 300).
            "X-TZ-Offset-Minutes": String(new Date().getTimezoneOffset()),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...options.headers,
        },
    });

    renovarToken(res, token);

    if (res.status === 401 && cerrarSesionEn401) {
        localStorage.removeItem("token");
        window.location.href = "/login";
        throw new Error("No autorizado");
    }

    if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(
            (error as { error?: string; message?: string }).error ||
                (error as { message?: string }).message ||
                "Error del servidor"
        );
    }

    if (res.status === 204) return undefined as T;
    return res.json();
}

async function requestFormData<T>(
    path: string,
    method: "POST" | "PATCH",
    formData: FormData
): Promise<T> {
    const token = getToken();

    const res = await fetch(`${API_URL}${path}`, {
        method,
        headers: {
            // Sin Content-Type: el navegador lo arma con el boundary correcto para FormData.
            "X-TZ-Offset-Minutes": String(new Date().getTimezoneOffset()),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
    });

    renovarToken(res, token);

    if (res.status === 401) {
        localStorage.removeItem("token");
        window.location.href = "/login";
        throw new Error("No autorizado");
    }

    if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(
            (error as { error?: string; message?: string }).error ||
                (error as { message?: string }).message ||
                "Error del servidor"
        );
    }

    if (res.status === 204) return undefined as T;
    return res.json();
}

/** Un archivo privado, como una foto, que necesita la sesión para descargarse. */
async function requestBlob(path: string): Promise<Blob> {
    const token = getToken();
    const res = await fetch(`${API_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new Error("No se pudo cargar el archivo");
    return res.blob();
}

export const api = {
    blob: requestBlob,
    get: <T>(path: string) => request<T>(path),
    post: <T>(path: string, body: unknown, opciones?: OpcionesRequest) =>
        request<T>(path, { method: "POST", body: JSON.stringify(body) }, opciones),
    patch: <T>(path: string, body: unknown, opciones?: OpcionesRequest) =>
        request<T>(path, { method: "PATCH", body: JSON.stringify(body) }, opciones),
    put: <T>(path: string, body: unknown) => request<T>(path, { method: "PUT", body: JSON.stringify(body) }),
    del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
    postForm: <T>(path: string, formData: FormData) => requestFormData<T>(path, "POST", formData),
};