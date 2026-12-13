import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { cargarCatalogoEstatico } from "./public/lib/catalogoEstatico";

// Empieza a bajar el catálogo estático en paralelo con el código de la página (solo rutas públicas).
if (!/^\/(panel|login)/.test(location.pathname)) void cargarCatalogoEstatico();

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <App />
    </StrictMode>
);
