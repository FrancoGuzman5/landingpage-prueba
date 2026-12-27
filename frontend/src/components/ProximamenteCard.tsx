// src/components/ProximamenteCard.tsx
// Tarjeta atenuada al final del grid: comunica que hay más rutas en camino y
// captura interés de quien no encontró fecha que le calce.
//
// El correo se manda al negocio con POST /avisos. Solo se confirma si el envío
// resultó: el dato no se guarda en ningún otro lado.
"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export default function ProximamenteCard() {
  const [email, setEmail] = useState("");
  const [listo, setListo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/avisos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "No pudimos anotarte. Inténtalo de nuevo.");
        return;
      }
      setListo(true);
    } catch {
      setError("No pudimos conectar con el servidor. Inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <article
      className="flex h-full flex-col justify-center rounded-xl border-2 border-dashed
                 border-white/20 bg-white/5 p-6 text-center"
    >
      <Sparkles className="mx-auto text-white/40" size={28} aria-hidden="true" />
      <h3 className="mt-3 font-poppins text-lg font-semibold text-white/80">
        Próximamente
      </h3>
      <p className="mt-2 font-poppins text-sm text-kumelenSand/60">
        Estamos preparando nuevas rutas por Chile. Déjanos tu correo y te
        avisamos apenas abramos cupos.
      </p>

      {listo ? (
        <p className="mt-5 font-poppins text-sm text-white/80" role="status">
          ¡Anotado! Te escribiremos cuando haya novedades.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-2">
          <label className="sr-only" htmlFor="email-proximamente">
            Tu correo electrónico
          </label>
          <input
            id="email-proximamente"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@correo.cl"
            className="w-full rounded-lg border border-white/25 bg-kumelenDark/60 px-3 py-2
                       font-poppins text-sm text-white placeholder:text-white/40
                       focus:border-white/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={enviando}
            className="w-full rounded-full border border-white/55 px-4 py-2 font-poppins
                       text-sm font-semibold text-white transition duration-200
                       hover:bg-white/[.14] disabled:opacity-50"
          >
            {enviando ? "Enviando…" : "Avísame cuando salga"}
          </button>
          {error && (
            <p role="alert" className="font-poppins text-sm text-red-300">
              {error}
            </p>
          )}
        </form>
      )}
    </article>
  );
}
