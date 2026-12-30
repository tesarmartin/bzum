// Vývěska na úvodní stránce: kolik her právě běží a do kterých se může přidat kdokoli.
// Každá hra se ohlašuje sama. Když se odmlčí, za dvě a půl minuty z vývěsky zmizí.
import { rude } from '../src/game/rude.ts';
import { DurableObject } from 'cloudflare:workers';
import type { GameCard, LiveGame } from '../src/game/live.ts';
import type { Env } from './index.ts';

/** Stránka se hlásí každou minutu, dokud je vidět. */
const HERE = 95_000;
const ALIVE = 150_000, MAX = 24;
const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) ? Math.min(max, Math.max(0, v)) : 0);

export class Board extends DurableObject<Env> {
  /** Kdo má zrovna otevřený web: náhodné číslo otevřené stránky a kdy se naposledy ozvala. Musí být v úložišti, paměť objekt po pár vteřinách klidu ztrácí. */
  present(id: string, gone: boolean) {
    void this.soon();
    const sql = this.ctx.storage.sql, now = Date.now();
    if (gone) { sql.exec('DELETE FROM here WHERE id = ?', id); return; }
    if (!sql.exec('SELECT 1 FROM here WHERE id = ?', id).toArray().length) {
      sql.exec('DELETE FROM here WHERE at < ?', now - HERE);
      if (sql.exec<{ n: number }>('SELECT count(*) AS n FROM here').toArray()[0]!.n >= 5000) return;
    }
    sql.exec('INSERT OR REPLACE INTO here VALUES (?,?)', id, now);
  }
  online(): number { return this.ctx.storage.sql.exec<{ n: number }>('SELECT count(*) AS n FROM here WHERE at >= ?', Date.now() - HERE).toArray()[0]!.n; }
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS live (code TEXT PRIMARY KEY, at INTEGER, running INTEGER, open INTEGER, name TEXT, people INTEGER, room INTEGER, notv INTEGER, round INTEGER, rounds INTEGER) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS here (id TEXT PRIMARY KEY, at INTEGER) WITHOUT ROWID');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS told (code TEXT PRIMARY KEY, at INTEGER) WITHOUT ROWID');
  }
  put(code: string, b: Record<string, unknown>) {
    void this.soon();
    const sql = this.ctx.storage.sql, people = int(b.people, 12), running = b.running === true && people > 0;
    // Lobby, které není zveřejněné, nikoho nezajímá.
    if (b.gone === true || (!running && b.open !== true)) { sql.exec('DELETE FROM live WHERE code = ?', code); return; }
    const asked = typeof b.name === 'string' ? b.name.replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 12) : '', name = rude(asked) ? 'Hráč' : asked;
    const fresh = running && int(b.round, 30) <= 1 && !sql.exec('SELECT 1 FROM live WHERE code = ? AND running = 1', code).toArray().length;
    sql.exec('INSERT OR REPLACE INTO live VALUES (?,?,?,?,?,?,?,?,?,?)', code, Date.now(), running ? 1 : 0, b.open === true && name && people > 0 ? 1 : 0, b.open === true ? name : '', people, int(b.room, 12), b.noTv === true ? 1 : 0, int(b.round, 30), int(b.rounds, 30));
    sql.exec('DELETE FROM live WHERE at < ?', Date.now() - ALIVE);
    if (fresh) this.tell(code, people, b.noTv === true);
  }
  /** Změny se posílají hromadně, nejvýš jednou za čtvrt minuty. */
  private async soon() {
    if (!this.env.UPOZORNENI_URL) return;
    const at = await this.ctx.storage.getAlarm(), next = Date.now() + 15_000;
    if (!at || at > next) await this.ctx.storage.setAlarm(next);
  }
  /** Aktuální počty na tajnou adresu (Home Assistant). Posílá se jen změna; když nikdo není, nic neběží. */
  async alarm() {
    const url = this.env.UPOZORNENI_URL?.trim(), store = this.ctx.storage;
    if (!url) return;
    const live = this.all(), run = live.filter((g) => g.running), web = this.online(), sum = (l: LiveGame[]) => l.reduce((s, g) => s + g.people, 0);
    const now = { online: sum(live) + web, hraci: sum(run), hry: run.length, web, ...(await this.env.STATS.getByName('all').today()) };
    const json = JSON.stringify(now), last = (await store.get<{ json: string; miss: number }>('sent')) ?? { json: '', miss: 0 };
    let miss = 0;
    if (json !== last.json) {
      const ok = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ typ: 'stav', ...now }), signal: AbortSignal.timeout(8000) }).then((r) => r.ok, () => false);
      miss = ok ? 0 : last.miss + 1;
      await store.put('sent', { json: ok ? json : last.json, miss });
    }
    // Dokud tu někdo je, za minutu znovu. Jinak stačí občas zkontrolovat, jestli nezačal nový den a dnešní počty nemají být nula.
    const wait = miss > 5 ? 1800_000 : live.length || web || miss ? 60_000 : now.navstevy_dnes || now.hry_dnes ? 1800_000 : 0;
    if (wait && !(await store.getAlarm())) await store.setAlarm(Date.now() + wait);
  }
  /** Upozornění provozovateli, že začala hra. Přezdívky se neposílají a na výsledek hra nečeká. */
  private tell(code: string, people: number, noTv: boolean) {
    const url = this.env.UPOZORNENI_URL?.trim(), sql = this.ctx.storage.sql, now = Date.now();
    if (!url) return;
    // Obnovení stránky hned po začátku není nová hra.
    sql.exec('DELETE FROM told WHERE at < ?', now - 180_000);
    if (sql.exec('SELECT 1 FROM told WHERE code = ?', code).toArray().length) return;
    sql.exec('INSERT INTO told VALUES (?,?)', code, now);
    const running = sql.exec<{ n: number }>('SELECT count(*) AS n FROM live WHERE running = 1').toArray()[0]!.n;
    const who = people === 1 ? 'Jeden hráč' : people < 5 ? `${people} hráči` : `${people} hráčů`;
    const message = `${who} ${noTv ? 'bez televize' : 'u televize'}. ${running === 1 ? 'Jiná hra teď neběží.' : `Právě ${running < 5 ? 'běží' : 'běží už'} ${running} ${running < 5 ? 'hry' : 'her'}.`}`;
    this.ctx.waitUntil(fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Bzum! Začala nová hra', message, people, noTv, running }), signal: AbortSignal.timeout(8000) }).then((r) => { if (!r.ok) console.warn('Upozornění neprošlo', r.status); }, () => console.warn('Upozornění neprošlo')));
  }
  /** Všechny živé hry pro provozovatele. Přezdívka je tu jen u zveřejněných. */
  all(): LiveGame[] {
    return this.ctx.storage.sql.exec<{ code: string; at: number; running: number; name: string; people: number; room: number; notv: number; round: number; rounds: number }>('SELECT * FROM live WHERE at >= ? ORDER BY running DESC, people DESC LIMIT 200', Date.now() - ALIVE).toArray()
      .map((g) => ({ code: g.code, at: g.at, running: !!g.running, name: g.name, people: g.people, room: g.room, noTv: !!g.notv, round: g.round, rounds: g.rounds }));
  }
  list(): { running: number; open: GameCard[] } {
    const sql = this.ctx.storage.sql, since = Date.now() - ALIVE;
    const running = sql.exec<{ n: number }>('SELECT count(*) AS n FROM live WHERE running = 1 AND at >= ?', since).toArray()[0]!.n;
    const open = sql.exec<{ code: string; running: number; name: string; people: number; room: number; notv: number; round: number; rounds: number }>('SELECT * FROM live WHERE open = 1 AND running = 0 AND room > 0 AND at >= ? ORDER BY people DESC LIMIT ?', since, MAX).toArray();
    return { running, open: open.map((g) => ({ code: g.code, running: !!g.running, name: g.name, people: g.people, room: g.room, noTv: !!g.notv, round: g.round, rounds: g.rounds })) };
  }
}
