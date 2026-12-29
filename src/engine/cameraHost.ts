import type { Channel } from '../link/deviceLink';
import { packPlace, packProgress, packStance, packState, PROTOCOL } from '../link/protocol';
import type { Settings } from '../storage/settings';
import type { GameSession } from './gameSession';

const PROGRESS_EVERY_MS = 60;

/**
 * No aparelho da câmera: obedece à TV e conta a ela só os movimentos.
 * Sem a TV do outro lado, ou com a página escondida, a câmera apaga.
 */
export class CameraHost {
  private vez = 0;
  private active = false;
  private visible = true;
  private lastProgress = -Infinity;
  private readonly undo: (() => void)[];

  constructor(private readonly channel: Channel, private readonly session: GameSession, private readonly settings: () => Settings) {
    this.undo = [
      channel.onPeer((here) => (here ? this.announce() : this.off())),
      channel.onMessage((m) => {
        if (m.t === 'ligar') {
          if (!this.visible) return this.announce();
          this.vez = m.vez;
          this.active = true;
          void session.start(this.settings(), { recalibrate: m.recalibrar });
        } else if (m.t === 'ola') this.announce();
        else if (m.t === 'desligar') this.off();
        else if (m.t === 'esperar') session.expect(m.tipo);
        else if (m.t === 'ajuda') session.setAssist(m.nivel);
        else if (m.t === 'zonas') session.setZones(m.quantas);
      }),
      session.subscribe(() => {
        const s = session.getSnapshot();
        // "Desligada" é passagem: a TV já sabe quando mandou desligar.
        if (this.active && s.phase !== 'desligada') channel.send({ t: 'estado', vez: this.vez, estado: packState(s) });
      }),
      session.onMotion((e) => channel.send({ t: 'movimento', vez: this.vez, tipo: e.type, fase: e.phase, certeza: e.confidence, ajuda: e.assist })),
      session.onZone((zona) => channel.send({ t: 'zona', vez: this.vez, zona })),
      session.onBeat((jeito) => channel.send({ t: 'batida', vez: this.vez, jeito })),
      session.onLean((lado) => channel.send({ t: 'lado', vez: this.vez, lado })),
      session.onFrame((f) => {
        const now = performance.now();
        if (now - this.lastProgress < PROGRESS_EVERY_MS) return;
        this.lastProgress = now;
        channel.send({ t: 'progresso', vez: this.vez, alguem: f.body !== null, p: packProgress(f.progress), lugar: packPlace(f.place), postura: packStance(f.stance) });
      }),
    ];
    if (channel.peer) this.announce();
  }

  setVisible(visible: boolean) {
    this.visible = visible;
    if (!visible) this.off();
    this.announce();
  }

  dispose() {
    this.off();
    this.undo.forEach((fn) => fn());
  }

  private announce() {
    this.channel.send({ t: 'pronta', sim: this.visible, versao: PROTOCOL });
  }

  private off() {
    this.active = false;
    this.session.stop();
  }
}
