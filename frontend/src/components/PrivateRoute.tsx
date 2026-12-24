// src/components/PrivateRoute.tsx
import { Navigate } from "react-router-dom";
import { BottomNav } from "./BottomNav";

export default function PrivateRoute({ children }: { children: React.ReactNode }) {
    const token = localStorage.getItem("token");

    if (!token) {
        return <Navigate to="/login" replace />;
    }

    // En el celular estas pantallas van sin menú; en computadora queda siempre a la izquierda.
    return (
        <div className="lg:pl-56">
            <div className="hidden lg:block">
                <BottomNav />
            </div>
            {children}
        </div>
    );
}