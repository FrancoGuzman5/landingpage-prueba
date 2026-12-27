// src/components/BookingActions.tsx
// Botones para que el admin cambie el estado de una reserva (confirmar/cancelar).
// Llama a PUT /bookings/:id y refresca la tabla. Cancelar pide un motivo, que
// se le informa al cliente por correo.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

type Status = "PENDING" | "CONFIRMED" | "CANCELLED";

export default function BookingActions({
  bookingId,
  status,
  token,
}: {
  bookingId: number;
  status: Status;
  token: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState("");

  async function cambiar(nuevo: Status) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/bookings/${bookingId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nuevo, motivo }),
      });
      if (!res.ok) {
        setError("No se guardó el cambio.");
        return;
      }
      router.refresh(); // recarga la tabla (server component)
    } catch {
      setError("Sin conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  if (cancelando) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          cambiar("CANCELLED");
        }}
        className="mx-auto w-56 space-y-2"
      >
        <label className="block text-xs text-kumelenSand/80">
          Motivo (se le enviará al cliente)
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            required
            maxLength={500}
            rows={3}
            autoFocus
            className="mt-1 w-full rounded-md border border-kumelenGold/30 bg-kumelenDark px-2 py-1.5
                       text-sm text-white focus:border-kumelenGold focus:outline-none"
          />
        </label>
        <div className="flex justify-end gap-3 text-xs">
          <button
            type="button"
            onClick={() => setCancelando(false)}
            disabled={loading}
            className="text-kumelenSand/70 hover:text-white"
          >
            Volver
          </button>
          <button
            type="submit"
            disabled={loading || !motivo.trim()}
            className="rounded-md bg-red-500/15 px-2.5 py-1.5 font-semibold text-red-400
                       hover:bg-red-500/30 disabled:opacity-40"
          >
            {loading ? "Enviando…" : "Cancelar reserva"}
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-red-400">
            {error}
          </p>
        )}
      </form>
    );
  }

  return (
    <div className="flex flex-wrap justify-center gap-1.5">
      {status !== "CONFIRMED" && (
        <button
          onClick={() => cambiar("CONFIRMED")}
          disabled={loading}
          aria-label="Confirmar reserva"
          title="Confirmar"
          className="rounded-md bg-green-500/15 p-1.5 text-green-400 hover:bg-green-500/30 disabled:opacity-40"
        >
          <Check size={16} />
        </button>
      )}
      {status !== "CANCELLED" && (
        <button
          onClick={() => setCancelando(true)}
          disabled={loading}
          aria-label="Cancelar reserva"
          title="Cancelar"
          className="rounded-md bg-red-500/15 p-1.5 text-red-400 hover:bg-red-500/30 disabled:opacity-40"
        >
          <X size={16} />
        </button>
      )}
      {error && (
        <p role="alert" className="w-full text-center text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
