"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { searchAppointmentsAction } from "../../actions/appointments";
import { ChannelBadge, StatusBadge } from "@/components/admin/ui";

type Result = Awaited<ReturnType<typeof searchAppointmentsAction>>;

export function SearchBox() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result | null>(null);
  const [pending, start] = useTransition();

  return (
    <div>
      <form
        className="card flex gap-2 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => setResults(await searchAppointmentsAction(q)));
        }}
      >
        <label htmlFor="q" className="sr-only">Nom ou téléphone</label>
        <input id="q" value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder="Ex. KOUASSI ou 0758…" autoComplete="off" autoFocus />
        <button type="submit" className="btn-royal shrink-0" disabled={pending || q.trim().length < 2}>
          {pending ? "Recherche…" : "Rechercher"}
        </button>
      </form>

      {results && (
        <div className="mt-5" aria-live="polite">
          {results.length === 0 ? (
            <p className="card p-6 text-center text-muted">Aucun rendez-vous trouvé pour « {q} ». Vérifiez l&apos;orthographe ou cherchez par téléphone.</p>
          ) : (
            <div className="card overflow-x-auto">
              <table className="admin-table">
                <thead>
                  <tr><th>Date</th><th>Patient</th><th>Téléphone</th><th>Médecin</th><th>Statut</th><th /></tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.id} className={r.past ? "text-muted" : ""}>
                      <td className="whitespace-nowrap first-letter:uppercase">{r.when}</td>
                      <td className="font-semibold text-ink">{r.patient}</td>
                      <td className="whitespace-nowrap">{r.phone}</td>
                      <td>{r.doctor}</td>
                      <td className="space-x-1 whitespace-nowrap"><StatusBadge status={r.status} /><ChannelBadge channel={r.channel} /></td>
                      <td><Link href={`/admin/rendez-vous/${r.id}`} className="font-semibold text-royal-600 hover:underline">Ouvrir</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
