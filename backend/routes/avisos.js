const express = require("express");
const router = express.Router();
const { limitarAvisos } = require("../middlewares/rateLimit");
const { crearAviso } = require("../controllers/avisosController");

// POST /avisos { email } → alguien pide que le avisen de nuevas expediciones
router.post("/", limitarAvisos, crearAviso);

module.exports = router;
