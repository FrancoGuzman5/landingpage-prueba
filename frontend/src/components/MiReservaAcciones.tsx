// src/components/MiReservaAcciones.tsx
// Acciones del usuario sobre su propia reserva, en el perfil:
// - Pendiente o confirmada: puede PEDIR la cancelación. Le llega un correo al
//   equipo, que es quien cancela. El basurero se ve, pero inhabilitado.
// - Cancelada: puede quitarla de su perfil. El equipo la conserva en el panel.
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

type Props = {
  bookingId: number;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
  solicitada: boolean;
  token: string;
};

export default function MiReservaAcciones({ bookingId, status, solicitada, token }: Props) {
  const router = useRouter();
  // Ambas acciones piden un segundo clic: ninguna se puede deshacer desde acá.
  const [confirmando, setConfirmando] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const cancelada = status === "CANCELLED";

  async function ejecutar() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `${API_URL}/bookings/${bookingId}${cancelada ? "" : "/solicitar-cancelacion"}`,
        {
          method: cancelada ? "DELETE" : "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "No se pudo completar. Inténtalo de nuevo.");
        return;
      }
      setConfirmando(false);
      router.refresh(); // recarga la lista (server component)
    } catch {
      setError("Sin conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex w-full flex-wrap items-center justify-end gap-3 border-t border-kumelenGold/10 pt-3 text-sm">
      {confirmando ? (
        <>
          <span className="text-kumelenSand/80">
            {cancelada ? "¿Quitar esta reserva de tu perfil?" : "¿Pedir al equipo que la cancele?"}
          </span>
          <button
            onClick={ejecutar}
            disabled={loading}
            className="font-semibold text-red-400 hover:text-red-300 disabled:opacity-40"
          >
            {loading ? "Enviando…" : cancelada ? "Sí, quitar" : "Sí, solicitar"}
          </button>
          <button
            onClick={() => setConfirmando(false)}
            disabled={loading}
            className="text-kumelenSand/70 hover:text-white"
          >
            Volver
          </button>
        </>
      ) : (
        <>
          {!cancelada &&
            (solicitada ? (
              <span className="text-kumelenSand/70">Cancelación solicitada</span>
            ) : (
              <button
                onClick={() => setConfirmando(true)}
                className="text-kumelenSand/80 underline hover:text-white"
              >
                Solicitar cancelación
              </button>
            ))}
          <button
            onClick={() => setConfirmando(true)}
            disabled={!cancelada}
            aria-label="Eliminar reserva"
            title={cancelada ? "Eliminar" : "Solo se pueden eliminar las reservas canceladas"}
            className="rounded-md bg-red-500/15 p-1.5 text-red-400 hover:bg-red-500/30
                       disabled:cursor-not-allowed disabled:bg-white/5 disabled:text-white/30"
          >
            <Trash2 size={16} />
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="w-full text-right text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
