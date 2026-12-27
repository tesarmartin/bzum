// Herní hodiny. Umí pauzu, přeskočení i zrušení rozběhnutého kola a v testech běží libovolně rychle.
export class Cancelled extends Error {}

interface Waiter { cond: () => boolean; at: number; ok: (hit: boolean) => void; fail: (e: Error) => void }

export class Clock {
  now = 0;
  paused = false;
  private waiters: Waiter[] = [];

  tick(dt: number) {
    if (this.paused) return;
    this.now += dt;
    this.poke();
  }

  /** Znovu vyhodnotí čekající podmínky (volá se i po každé zprávě z mobilu). */
  poke() {
    if (this.paused) return;
    for (const w of [...this.waiters]) {
      const hit = w.cond();
      if (hit || this.now >= w.at) {
        this.waiters.splice(this.waiters.indexOf(w), 1);
        w.ok(hit);
      }
    }
  }

  /** Počká, až podmínka platí (true), nebo vyprší čas (false). */
  until(cond: () => boolean, ms: number): Promise<boolean> {
    return new Promise((ok, fail) => {
      this.waiters.push({ cond, at: this.now + ms, ok, fail });
      queueMicrotask(() => this.poke());
    });
  }

  sleep(ms: number) { return this.until(() => false, ms); }

  cancelAll() {
    const all = this.waiters;
    this.waiters = [];
    for (const w of all) w.fail(new Cancelled());
  }
}
