import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { login, getMe, updateMe } from "../controllers/auth.controller";
import { authenticateToken } from "../middleware/auth.middleware";

const router = Router();

// Máximo 5 intentos por IP cada 15 minutos — mitiga fuerza bruta sobre
// credenciales de admin. Depende de app.set('trust proxy', 1) en index.ts
// para contar por IP real del cliente detrás del proxy de Render.
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    // Solo cuentan los fallidos: entrar bien varias veces no debe bloquear a la dueña.
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Demasiados intentos, intenta de nuevo en unos minutos" },
});

const cambioLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Demasiados intentos, intenta de nuevo en unos minutos" },
});

router.post("/login", loginLimiter, login);
router.get("/me", authenticateToken, getMe);
// Mismo tope para la contraseña actual: con una sesión abierta ajena no se debe poder adivinar.
router.patch("/me", authenticateToken, cambioLimiter, updateMe);

export default router;
