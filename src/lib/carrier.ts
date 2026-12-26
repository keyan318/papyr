/**
 * Carries a shared journal's photos and videos: sends the ones only this device has, and fetches the ones it lacks.
 * It works out what's left each time it runs, so it can be stopped anywhere and started again. It can be tested alone.
 */

/** How a file went up, which says what it is. `big` is one that was too large to send. */
export type Mark = 'jpg' | 'mp4' | 'webm' | '3gp' | 'big';
export type Parcel = { id: string; kind: 'photo' | 'video'; /** On this device. */ here: boolean; /** Came from someone else, so it's never sent. */ theirs: boolean };
export type Way = {
  /** Every picture the journal shows. */
  parcels(): Parcel[];
  /** What the journal says about a file, if it has been sent. */
  mark(id: string): Mark | undefined;
  /** Sends a file, and answers with what to say about it. */
  send(p: Parcel): Promise<Mark>;
  sent(id: string, mark: Mark): void;
  fetch(p: Parcel, mark: Mark): Promise<void>;
};
/** There's no more room for this journal's files. */
export class NoRoom extends Error {}

const SOONEST = 5000;
const LATEST = 10 * 60 * 1000;

export class Carrier {
  working = false;
  full = false;
  /** Settles once it has been stopped. */
  readonly over: Promise<void>;

  private again = false;
  private stopped = false;
  /** Left alone until it's time to try again, so that every word typed doesn't set them off. */
  private failed = new Set<string>();
  private refused = false;
  private wait = SOONEST;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> = Promise.resolve();
  private way: Way;
  private changed: () => void;
  private end!: () => void;

  constructor(way: Way, changed: () => void) {
    this.way = way;
    this.changed = changed;
    this.over = new Promise((resolve) => (this.end = resolve));
  }

  /** `fresh` tries what failed before, too. */
  run(fresh = false): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (fresh) this.forgive();
    this.again = true;
    if (!this.working) {
      this.working = true;
      this.running = this.carry().finally(() => {
        this.working = false;
      });
    }
    return this.running;
  }

  private forgive() {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.failed.clear();
    this.refused = false;
  }

  private next() {
    const left = this.way.parcels().filter((p) => {
      if (this.failed.has(p.id)) return false;
      const mark = this.way.mark(p.id);
      return p.here ? !mark && !p.theirs && !this.refused : !!mark && mark !== 'big';
    });
    // Videos can take minutes, so every photo goes before any of them.
    return left.find((p) => p.kind === 'photo') ?? left[0];
  }

  private async carry() {
    while (this.again && !this.stopped) {
      this.again = false;
      for (let p = this.next(); p && !this.stopped; p = this.next()) {
        try {
          if (p.here) {
            const mark = await this.way.send(p);
            if (this.stopped) return;
            this.way.sent(p.id, mark);
          } else await this.way.fetch(p, this.way.mark(p.id)!);
          // Whatever is still to do was not really done. Without this it would be tried for ever.
          if (this.next()?.id === p.id) throw new Error('A picture went nowhere');
        } catch (e) {
          this.failed.add(p.id);
          if (e instanceof NoRoom) this.refused = true;
          console.warn('Could not carry a picture', e);
        }
      }
    }
    if (this.stopped) return;
    if (this.full !== this.refused) {
      this.full = this.refused;
      this.changed();
    }
    if (!this.failed.size) this.wait = SOONEST;
    else if (!this.timer) {
      this.timer = setTimeout(() => this.run(true), this.wait);
      this.wait = Math.min(this.wait * 2, LATEST);
    }
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.end();
  }
}
