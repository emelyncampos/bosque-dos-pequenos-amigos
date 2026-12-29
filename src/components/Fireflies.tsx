/** Onde cada vaga-lume passeia, em % da tela. */
const SPOTS = [[8, 30], [17, 52], [34, 44], [42, 26], [57, 20], [63, 48], [81, 55], [94, 44]] as const;

export const Fireflies = () => (
  <div className="vaga-lumes" aria-hidden="true">
    {SPOTS.map(([x, y], i) => <i key={x} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 0.7}s` }} />)}
  </div>
);
