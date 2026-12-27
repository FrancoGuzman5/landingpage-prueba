const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { limite } = require("../utils/limite");
const {
  notificarNuevaReserva,
  notificarCambioEstado,
  notificarSolicitudCancelacion,
} = require("../services/email");

// Crear una reserva (híbrida: con sesión o como invitado).
// Pasa por optionalAuth: si hay token, req.user existe.
const createBooking = async (req, res) => {
  const { tourId, quantity, contactName, contactEmail, contactPhone } = req.body;

  // El userId SIEMPRE sale del token (no del body) — así nadie reserva
  // a nombre de otro. Si no hay sesión, es una reserva de invitado.
  const userId = req.user?.userId ?? null;

  // Validaciones mínimas
  if (!tourId || !quantity || quantity < 1) {
    return res.status(400).json({ error: "Faltan datos: tour y cantidad de personas" });
  }

  // Snapshot del contacto: de la cuenta si está logueado, del formulario si es invitado.
  let cName = contactName ?? null;
  let cEmail = contactEmail ?? null;
  let cPhone = contactPhone ?? null;
  if (userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    cName = user?.name ?? null;
    cEmail = user?.email ?? null;
    cPhone = user?.phone ?? null;
  } else if (!cEmail) {
    return res.status(400).json({ error: "Se requiere email de contacto para reservar sin cuenta" });
  }

  try {
    // Verificar que el tour exista
    const tour = await prisma.tour.findUnique({ where: { id: Number(tourId) } });
    if (!tour) return res.status(404).json({ error: "Tour no encontrado" });

    const newBooking = await prisma.booking.create({
      data: {
        tourId: Number(tourId),
        quantity: Number(quantity),
        status: "PENDING",             // siempre PENDING; Kumelen confirma después
        userId,                         // null si es invitado
        contactName: cName,
        contactEmail: cEmail,
        contactPhone: cPhone,
      },
      include: { tour: true },
    });

    // Aviso al negocio. Sin await a propósito: el correo es un aviso interno,
    // no parte de la reserva, y el cliente no tiene por qué esperar a que
    // Resend responda para ver su confirmación. La reserva ya quedó guardada;
    // si el correo falla, queda en el log y la reserva sigue visible en el panel.
    //
    // Esto funciona porque Render ejecuta un proceso Node persistente. En una
    // plataforma serverless habría que esperarlo: la función se congela al
    // responder y el envío quedaría a medias.
    notificarNuevaReserva(newBooking, { esInvitado: !userId }).catch((err) =>
      console.error("[email] Aviso de reserva falló:", err)
    );

    res.status(201).json(newBooking);
  } catch (error) {
    console.error("🔴 Prisma error:", error);
    res.status(500).json({ error: "Error al crear reserva" });
  }
};

//Mostrar todas las reservas
const getAllBookings = async (req, res) => {
  try {
    const bookings = await prisma.booking.findMany({
      include: { tour: true },
      orderBy: { reservedAt: "desc" }, // más recientes primero, orden estable
      // Con el orden descendente, el tope recorta las MÁS ANTIGUAS: el panel
      // siempre muestra la actividad reciente, que es la que se gestiona.
      take: limite(req.query),
    });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ error: "Error al obtener reservas" });
  }
};

// Mis reservas: las del usuario autenticado. El userId sale del token,
// así nadie puede ver las reservas de otro.
const getMyBookings = async (req, res) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { userId: req.user.userId, ocultaParaUsuario: false },
      include: { tour: true },
      orderBy: { reservedAt: "desc" },
      take: limite(req.query),
    });
    res.json(bookings);
  } catch (err) {
    console.error("Error en getMyBookings:", err);
    res.status(500).json({ error: "Error al obtener tus reservas" });
  }
};

//Mostrar todas las reservas de un usuario (solo ADMIN, ver routes/bookings.js)
const getBookingsByUser = async (req, res) => {
  const userId = Number(req.params.userId || req.query.userId);
  try {
    const bookings = await prisma.booking.findMany({
      where: { userId },
      include: { tour: true },
      take: limite(req.query),
    });
    res.json(bookings);
  } catch (err) {
    console.error("Error al obtener reservas por usuario:", err);
    res.status(500).json({ error: "Error al obtener reservas del usuario" });
  }
};

//Buscar reservas
const searchBookings = async (req, res) => {
  const { status, tourTitle } = req.query;
  const where = {};

  // 1) Filtrar por enum status (igualdad, no contains)
  if (status) {
    where.status = status.toUpperCase();  
    // ej. "CONFIRMED" — Prisma lo interpretará como equals
  }

  // 2) Filtrar por tour.title con contains + case-insensitive
  if (tourTitle) {
    where.tour = {
      title: {
        contains: tourTitle,
        mode: "insensitive"
      }
    };
  }

  try {
    const bookings = await prisma.booking.findMany({
      where,
      include: {
        // `user: true` arrastraba también el hash de la contraseña. Se listan
        // los campos a mano para que no pueda volver a colarse al agregar
        // columnas nuevas al modelo.
        user: { select: { id: true, name: true, email: true, phone: true, role: true } },
        tour: true,
      },
      take: limite(req.query),
    });
    res.json(bookings);
  } catch (err) {
    console.error("Error en searchBookings:", err);
    res.status(500).json({ error: "Error al buscar reservas" });
  }
};

const ESTADOS = ["PENDING", "CONFIRMED", "CANCELLED"];
const MAX_MOTIVO = 500;

//Actualiza cantidad o estado de reserva
//Solo ADMIN (ver routes/bookings.js)
const updateBooking = async (req, res) => {
  const bookingId = parseInt(req.params.id, 10);
  const { quantity, status } = req.body;
  const motivo = String(req.body.motivo ?? "").trim();

  if (status !== undefined && !ESTADOS.includes(status)) {
    return res.status(400).json({ error: "Estado de reserva inválido" });
  }
  // El motivo es obligatorio porque se le informa al cliente.
  if (status === "CANCELLED" && !motivo) {
    return res.status(400).json({ error: "Escribe el motivo de la cancelación" });
  }
  if (motivo.length > MAX_MOTIVO) {
    return res.status(400).json({ error: `El motivo no puede superar los ${MAX_MOTIVO} caracteres` });
  }

  try {
    // 1) Buscar la reserva
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
      return res.status(404).json({ error: "Reserva no encontrada" });
    }

    // 2) Actualizar
    const data = { quantity, status };
    const cambiaEstado = status !== undefined && status !== booking.status;
    if (cambiaEstado) {
      data.motivoCancelacion = status === "CANCELLED" ? motivo : null;
      // El equipo ya decidió: la solicitud del usuario queda resuelta.
      data.cancelacionSolicitadaEn = null;
      // Si se reactiva una que el usuario había quitado, tiene que volver a verla.
      data.ocultaParaUsuario = false;
    }
    const updated = await prisma.booking.update({
      where: { id: bookingId },
      data,
      include: { tour: true },
    });

    // 3) Avisar al cliente. Sin await, igual que el aviso de nueva reserva.
    if (cambiaEstado && status !== "PENDING") {
      notificarCambioEstado(updated).catch((err) =>
        console.error("[email] Aviso de cambio de estado falló:", err)
      );
    }

    return res.json(updated);
  } catch (error) {
    console.error("Error al actualizar reserva:", error);
    return res.status(500).json({ error: "Error al actualizar la reserva" });
  }
};

// El usuario pide cancelar su reserva. No la cancela: avisa al equipo, que es
// quien decide. Así nadie desaparece de una salida sin que el equipo se entere.
const solicitarCancelacion = async (req, res) => {
  const bookingId = parseInt(req.params.id, 10);

  try {
    // Todo en el where: valida dueño, estado y que no la haya pedido antes en
    // una sola operación, así dos clics seguidos no mandan dos correos.
    const { count } = await prisma.booking.updateMany({
      where: {
        id: bookingId,
        userId: req.user.userId,
        status: { not: "CANCELLED" },
        cancelacionSolicitadaEn: null,
      },
      data: { cancelacionSolicitadaEn: new Date() },
    });
    if (count === 0) {
      return res.status(409).json({ error: "Esta reserva no admite una solicitud de cancelación" });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { tour: true },
    });
    notificarSolicitudCancelacion(booking).catch((err) =>
      console.error("[email] Aviso de solicitud de cancelación falló:", err)
    );

    return res.json({ message: "Solicitud de cancelación enviada" });
  } catch (error) {
    console.error("Error al solicitar cancelación:", error);
    return res.status(500).json({ error: "Error al solicitar la cancelación" });
  }
};


//Eliminar una reserva: el ADMIN la borra; el dueño solo la quita de su perfil,
//para que el equipo conserve el registro y el motivo.
const deleteBooking = async (req, res) => {
  const bookingId = parseInt(req.params.id, 10);

  try {
    // 1) Buscar la reserva
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
      return res.status(404).json({ error: "Reserva no encontrada" });
    }

    // 2) Solo ADMIN o el dueño de la reserva
    if (req.user.role !== 'ADMIN' && booking.userId !== req.user.userId) {
      return res.status(403).json({ error: "No tienes permiso para eliminar esta reserva" });
    }

    // 3) El dueño solo borra las ya canceladas: si pudiera borrar una vigente,
    //    el equipo seguiría contando con esa persona sin saberlo.
    if (req.user.role !== 'ADMIN' && booking.status !== "CANCELLED") {
      return res.status(409).json({ error: "Solo puedes eliminar reservas canceladas" });
    }

    // 4) Borrar u ocultar
    if (req.user.role === 'ADMIN') {
      await prisma.booking.delete({ where: { id: bookingId } });
    } else {
      await prisma.booking.update({
        where: { id: bookingId },
        data: { ocultaParaUsuario: true },
      });
    }
    return res.json({ message: "Reserva eliminada correctamente" });
  } catch (error) {
    console.error("Error al eliminar reserva:", error);
    return res.status(500).json({ error: "Error al eliminar la reserva" });
  }
};

module.exports = {
  createBooking,
  getAllBookings,
  getMyBookings,
  getBookingsByUser,
  searchBookings,
  updateBooking,
  solicitarCancelacion,
  deleteBooking
};
