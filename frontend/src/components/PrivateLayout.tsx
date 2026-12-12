import { Navigate } from "react-router-dom";
import { Layout } from "./Layout";

// Rutas del panel con bottom nav
export default function PrivateLayout({ children }: { children: React.ReactNode }) {
    const token = localStorage.getItem("token");
    if (!token) return <Navigate to="/login" replace />;
    return <Layout>{children}</Layout>;
}
