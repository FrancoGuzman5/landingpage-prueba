const express = require("express");
const router = express.Router();
const authenticate = require("../middlewares/authMiddleware");
const optionalAuth = require("../middlewares/optionalAuth");
const authorize = require("../middlewares/authorize");
const { limitarReservas } = require("../middlewares/rateLimit");
const {
  createBooking,
  getAllBookings,
  getMyBookings,
  getBookingsByUser,
  searchBookings,
  updateBooking,
  solicitarCancelacion,
  deleteBooking
} = require("../controllers/bookingsController");

// Crear reserva: público con sesión opcional (invitado o usuario logueado).
// El límite va primero: rechazar el abuso antes de validar tokens o tocar la
// base de datos es lo más barato.
router.post("/", limitarReservas, optionalAuth, createBooking);

// Mis reservas: el usuario autenticado ve las suyas (userId del token)
router.get("/mine", authenticate, getMyBookings);

// Listado de todas (solo ADMIN)
router.get("/", authenticate, authorize("ADMIN"), getAllBookings);

// Búsqueda y reservas de un usuario puntual (solo ADMIN): devuelven datos de
// contacto de otras personas. Cada usuario ve las suyas en /mine.
router.get("/search", authenticate, authorize("ADMIN"), searchBookings);
router.get("/user/:userId", authenticate, authorize("ADMIN"), getBookingsByUser);

// Editar (solo ADMIN): cambia el estado, y confirmar es decisión del negocio.
router.put("/:id", authenticate, authorize("ADMIN"), updateBooking);

// Pedir la cancelación (solo el dueño, validado dentro del controlador)
router.post("/:id/solicitar-cancelacion", authenticate, solicitarCancelacion);

// Eliminar (ADMIN la borra; el USER dueño solo quita de su perfil las canceladas)
router.delete("/:id", authenticate, authorize("USER", "ADMIN"), deleteBooking);

module.exports = router;
