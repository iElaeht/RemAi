'use client';

import { useState, useEffect } from 'react';
import Navbar from "@/components/layout/Navbar";
import { getSession } from "@/lib/auth/session";

export default function FeedbackPage() {
  const [type, setType] = useState('Reporte');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [user, setUser] = useState<{ id: string; email: string; username: string | null; role: string } | null>(null);

  useEffect(() => {
    document.title = "Centro de Ayuda | MangasRem";
    loadUser();
  }, []);

  async function loadUser() {
    try {
      const res = await fetch("/api/auth/me", {
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated) {
          setUser({
            id: data.id,
            email: data.email,
            username: data.username,
            role: data.role,
          });
        }
      }
    } catch {
      // User not authenticated
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: user.id,
          type,
          subject,
          description,
        }),
      });

      if (!res.ok) throw new Error("Error al enviar");

      setSuccess(true);
      setSubject('');
      setDescription('');
    } catch (err) {
      console.error(err);
      alert("Ocurrió un error al enviar tu mensaje. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0b1120] text-neutral-900">
        <Navbar />
        <main className="w-full max-w-2xl mx-auto py-10 sm:py-16 px-6 sm:px-8 flex justify-center items-center min-h-[50vh]">
          <div className="text-center">
            <p className="text-white">Necesitas iniciar sesión para enviar comentarios.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b1120] text-white animate-in fade-in duration-300">
      <Navbar />

      <main className="w-full max-w-2xl mx-auto py-10 sm:py-16 px-6 sm:px-8">
        <header className="mb-10 text-center">
          <h1 className="text-3xl font-bold">Centro de Ayuda</h1>
          <p className="text-neutral-400 mt-2">Envíanos tus reportes y sugerencias</p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-6 max-w-lg mx-auto">
          <div>
            <label className="block text-sm font-medium text-neutral-300 mb-2">Tipo</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 bg-[#111827] border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none"
            >
              <option value="Reporte">Reporte de error</option>
              <option value="Sugerencia">Sugerencia</option>
              <option value="Consulta">Consulta general</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-300 mb-2">Asunto</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Asunto"
              className="w-full px-3 py-2 bg-[#111827] border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-300 mb-2">Descripción</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              placeholder="Cuéntanos qué ocurre o qué te gustaría mejorar..."
              className="w-full px-3 py-2 bg-[#111827] border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-sky-600 hover:bg-sky-500 disabled:bg-neutral-700 text-white font-bold rounded-lg transition-all"
          >
            {loading ? "Enviando…" : "Enviar mensaje"}
          </button>
        </form>

        {success && (
          <div className="mt-6 p-4 bg-green-900/20 border border-green-500/30 rounded-lg text-green-400 text-sm">
            ¡Mensaje enviado correctamente!
          </div>
        )}
      </main>
    </div>
  );
}
