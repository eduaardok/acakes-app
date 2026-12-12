import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import PrivateRoute from "./components/PrivateRoute";
import PrivateLayout from "./components/PrivateLayout";
import { ScrollToTop } from "./components/ScrollToTop";
import { Spinner } from "./components/Spinner";
import Catalogo from "./public/pages/Catalogo";
import ProductoDetalle from "./public/pages/ProductoDetalle";
import Landing from "./public/pages/Landing";

// Páginas del panel, del sistema y de cuenta pública: se cargan bajo demanda para
// que el catálogo (lo que ve el cliente) no descargue el código del admin.
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const NuevoPedido = lazy(() => import("./pages/NuevoPedido"));
const DetallePedido = lazy(() => import("./pages/DetallePedido"));
const Clientes = lazy(() => import("./pages/Clientes"));
const NuevoCliente = lazy(() => import("./pages/NuevoCliente"));
const DetalleCliente = lazy(() => import("./pages/DetalleCliente"));
const Ingresos = lazy(() => import("./pages/Ingresos"));
const Cuenta = lazy(() => import("./pages/Cuenta"));
const Productos = lazy(() => import("./pages/Productos"));
const NuevoProducto = lazy(() => import("./pages/NuevoProducto"));
const DetalleProducto = lazy(() => import("./pages/DetalleProducto"));
const Categorias = lazy(() => import("./pages/Categorias"));
const SistemaUsuarios = lazy(() => import("./pages/SistemaUsuarios"));
const SistemaCuentasCliente = lazy(() => import("./pages/SistemaCuentasCliente"));
const SistemaAuditLog = lazy(() => import("./pages/SistemaAuditLog"));
const SistemaMetricas = lazy(() => import("./pages/SistemaMetricas"));
const SistemaSalud = lazy(() => import("./pages/SistemaSalud"));
const LoginCliente = lazy(() => import("./public/pages/LoginCliente"));
const RegistroCliente = lazy(() => import("./public/pages/RegistroCliente"));
const OlvidePassword = lazy(() => import("./public/pages/OlvidePassword"));
const RestablecerPassword = lazy(() => import("./public/pages/RestablecerPassword"));
const MisFavoritos = lazy(() => import("./public/pages/MisFavoritos"));

export default function App() {
    return (
        <BrowserRouter>
            <ScrollToTop />
            <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><Spinner className="h-6 w-6 text-gray-400" /></div>}>
                <Routes>
                    {/* Admin — login */}
                    <Route path="/login" element={<Login />} />
    
                    {/* Admin — con bottom nav */}
                    <Route path="/panel" element={<PrivateLayout><Dashboard /></PrivateLayout>} />
                    <Route path="/panel/clientes" element={<PrivateLayout><Clientes /></PrivateLayout>} />
                    <Route path="/panel/productos" element={<PrivateLayout><Productos /></PrivateLayout>} />
                    <Route path="/panel/ingresos" element={<PrivateLayout><Ingresos /></PrivateLayout>} />
                    <Route path="/panel/cuenta" element={<PrivateLayout><Cuenta /></PrivateLayout>} />
    
                    {/* Admin — sin bottom nav */}
                    <Route path="/panel/pedidos/nuevo" element={<PrivateRoute><NuevoPedido /></PrivateRoute>} />
                    <Route path="/panel/pedidos/:id" element={<PrivateRoute><DetallePedido /></PrivateRoute>} />
                    <Route path="/panel/clientes/nuevo" element={<PrivateRoute><NuevoCliente /></PrivateRoute>} />
                    <Route path="/panel/clientes/:id" element={<PrivateRoute><DetalleCliente /></PrivateRoute>} />
                    <Route path="/panel/productos/nuevo" element={<PrivateRoute><NuevoProducto /></PrivateRoute>} />
                    <Route path="/panel/productos/:id" element={<PrivateRoute><DetalleProducto /></PrivateRoute>} />
                    <Route path="/panel/categorias" element={<PrivateRoute><Categorias /></PrivateRoute>} />
    
                    {/* Administración del sistema — el gate por rol vive en
                        SistemaLayout; la autorización real la aplica el backend. */}
                    <Route path="/panel/sistema" element={<Navigate to="/panel/sistema/usuarios" replace />} />
                    <Route path="/panel/sistema/usuarios" element={<PrivateRoute><SistemaUsuarios /></PrivateRoute>} />
                    <Route path="/panel/sistema/cuentas-cliente" element={<PrivateRoute><SistemaCuentasCliente /></PrivateRoute>} />
                    <Route path="/panel/sistema/audit-log" element={<PrivateRoute><SistemaAuditLog /></PrivateRoute>} />
                    <Route path="/panel/sistema/metricas" element={<PrivateRoute><SistemaMetricas /></PrivateRoute>} />
                    <Route path="/panel/sistema/salud" element={<PrivateRoute><SistemaSalud /></PrivateRoute>} />
    
                    {/* UI pública (catálogo/clientes finales) — sin auth de admin */}
                    <Route path="/" element={<Landing />} />
                    <Route path="/catalogo" element={<Catalogo />} />
                    <Route path="/producto/:id" element={<ProductoDetalle />} />
                    <Route path="/login-cliente" element={<LoginCliente />} />
                    <Route path="/registro-cliente" element={<RegistroCliente />} />
                    <Route path="/olvide-password" element={<OlvidePassword />} />
                    <Route path="/restablecer-password" element={<RestablecerPassword />} />
                    <Route path="/mis-favoritos" element={<MisFavoritos />} />
    
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Suspense>
        </BrowserRouter>
    );
}
