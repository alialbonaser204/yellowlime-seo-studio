import { useEffect, useRef, useState } from 'react';
import type { ProgressStep } from './progress-panel';

/**
 * Real progress of an article being written. The server keeps the step the
 * agent is on and a heartbeat; this hook asks for it every few seconds.
 * Within a step the bar creeps on slowly, but it never passes the next step:
 * the steps themselves are real.
 */

const STAGES: { stage: string; label: string; at: number; expectedMs: number }[] = [
  { stage: 'starten', label: 'Starten: gegevens klaarzetten', at: 0, expectedMs: 10_000 },
  { stage: 'serp', label: 'Top 5 in Google bekijken (max. 45 sec)', at: 4, expectedMs: 40_000 },
  { stage: 'opzet', label: 'Opzet bepalen', at: 12, expectedMs: 90_000 },
  { stage: 'search_console', label: 'Search Console-gegevens ophalen', at: 25, expectedMs: 20_000 },
  { stage: 'schrijven', label: 'Artikel schrijven', at: 30, expectedMs: 300_000 },
  { stage: 'eindredactie', label: 'Eindredactie: de AI leest zijn tekst na en verbetert hem', at: 70, expectedMs: 300_000 },
];
const ORDER: Record<string, number> = { starten: 0, serp: 1, opzet: 2, search_console: 3, schrijven: 4, herstel: 4, eindredactie: 5 };

export const WRITING_STEPS: ProgressStep[] = STAGES.map(({ label, at }) => ({ label, at }));

interface ServerProgress { status: string; stage: string | null; runningSeconds: number; silentSeconds: number; stalled: boolean }

/** `genId`: the version being written; null = just started (no id yet); undefined = nothing is being written. */
export function useWritingProgress(genId: number | null | undefined): { pct: number; minutes: number; stalled: boolean; note?: string } {
  const [server, setServer] = useState<ServerProgress | null>(null);
  const [tick, setTick] = useState(0);
  const stageSeen = useRef<{ stage: string; at: number } | null>(null);

  useEffect(() => {
    if (!genId) { setServer(null); stageSeen.current = null; return; }
    let stop = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/article-generations/${genId}/progress`, { credentials: 'include' });
        if (res.ok && !stop) setServer(await res.json());
      } catch { /* try again on the next round */ }
    };
    void load();
    const timer = setInterval(load, 4000);
    return () => { stop = true; clearInterval(timer); };
  }, [genId]);

  useEffect(() => {
    if (genId === undefined) return;
    const timer = setInterval(() => setTick((t) => t + 1), 500);
    return () => clearInterval(timer);
  }, [genId]);
  void tick;

  if (genId === undefined) return { pct: 0, minutes: 0, stalled: false };
  const stage = server?.stage ?? 'starten';
  if (stageSeen.current?.stage !== stage) stageSeen.current = { stage, at: Date.now() };
  const index = ORDER[stage] ?? 0;
  const current = STAGES[index];
  const nextAt = STAGES[index + 1]?.at ?? 96;
  const elapsed = Date.now() - stageSeen.current.at;
  const share = 1 - Math.exp((-1.6 * elapsed) / current.expectedMs);
  const pct = Math.round(current.at + (nextAt - 2 - current.at) * share);
  const minutes = Math.floor((server?.runningSeconds ?? 0) / 60);

  let note: string | undefined;
  if (stage === 'herstel') note = 'Het antwoord van de AI was niet helemaal leesbaar; hij probeert het nog één keer netjes.';
  else if (minutes >= 8 && server && !server.stalled) note = `Dit duurt langer dan normaal, maar de agent werkt nog (laatste teken van leven ${server.silentSeconds < 60 ? 'minder dan een minuut' : `${Math.round(server.silentSeconds / 60)} min`} geleden). Kwaliteit gaat voor snelheid.`;
  return { pct, minutes, stalled: !!server?.stalled, note };
}
