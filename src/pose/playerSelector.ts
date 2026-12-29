import { LM, type BodyPose } from './types';

interface Track {
  x: number;
  y: number;
  torso: number;
  at: number;
}

function locate(pose: BodyPose, aspect: number) {
  const p = pose.image;
  const mid = (a: number, b: number) => ({ x: ((p[a]!.x + p[b]!.x) / 2) * aspect, y: (p[a]!.y + p[b]!.y) / 2 });
  const s = mid(LM.leftShoulder, LM.rightShoulder);
  const h = mid(LM.leftHip, LM.rightHip);
  return { x: (s.x + h.x) / 2, y: (s.y + h.y) / 2, torso: Math.max(0.01, Math.hypot(s.x - h.x, s.y - h.y)) };
}

/** Com um adulto ou irmão na sala, continua seguindo a mesma criança pela posição. Não reconhece rostos. */
export class PlayerSelector {
  private track: Track | null = null;

  /** Depois deste tempo sem ver a criança, aceita quem estiver em cena. */
  constructor(private readonly forgetMs = 3000, private readonly maxJump = 2.5) {}

  reset() {
    this.track = null;
  }

  pick(bodies: BodyPose[], aspect: number, at: number): BodyPose | null {
    if (bodies.length === 0) return null;
    const located = bodies.map((pose) => ({ pose, ...locate(pose, aspect) }));
    const track = this.track && at - this.track.at < this.forgetMs ? this.track : null;
    const cost = (c: (typeof located)[number]) => track
      ? Math.hypot(c.x - track.x, c.y - track.y) / track.torso + Math.abs(Math.log(c.torso / track.torso)) * 2
      : Math.abs(c.x - aspect / 2);
    const best = located.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    if (track && cost(best) > this.maxJump) return null;
    this.track = { x: best.x, y: best.y, torso: best.torso, at };
    return best.pose;
  }
}
