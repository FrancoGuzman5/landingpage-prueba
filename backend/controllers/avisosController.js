const { notificarInteresado } = require("../services/email");

// Alguien quiere saber cuándo salen nuevas expediciones. No se guarda en la
// base: el correo al negocio es el único registro. Por eso acá SÍ se espera el
// envío, a diferencia de las reservas: si falla, el dato se pierde y la
// persona tiene que saberlo en vez de leer "¡Anotado!".
const crearAviso = async (req, res) => {
  const email = String(req.body?.email ?? "").trim();
  if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) {
    return res.status(400).json({ error: "Escribe un correo válido." });
  }

  const { ok } = await notificarInteresado(email);
  if (!ok) {
    return res.status(503).json({
      error: "No pudimos anotarte en este momento. Escríbenos por WhatsApp y te avisamos.",
    });
  }
  res.status(201).json({ message: "Anotado" });
};

module.exports = { crearAviso };
