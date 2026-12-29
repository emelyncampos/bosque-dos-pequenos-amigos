import { useEffect, useRef } from 'react';
import type { GameSession } from '../engine/gameSession';
import { floorPosition, type ZoneCount } from '../motion/zones';
import { LiveChild } from './Stage';

/** A menina em cima das pedras: vai para onde a criança vai e acende a pedra embaixo dela. */
export function FloorChild({ session, count }: { session: GameSession; count: Exclude<ZoneCount, 0> }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => session.onFrame(({ place }) => {
    const d = el.current;
    if (!d) return;
    // Sem leitura, ela fica onde estava: sumir e voltar confundiria mais.
    if (!place) return;
    d.style.left = `${(floorPosition(place, count) * 100).toFixed(1)}%`;
    d.dataset.pedra = String(place.zone);
    d.parentElement?.querySelectorAll<HTMLElement>('.tecla').forEach((t, i) => t.toggleAttribute('data-aqui', i === place.zone));
  }), [session, count]);
  return (
    <div className="menina-nas-pedras" ref={el}>
      <svg viewBox="-0.578 -1.28 1.156 1.3" role="img" aria-label="Você nas pedras"><LiveChild session={session} hold={null} /></svg>
    </div>
  );
}
