// Soukromé statistiky: hra je posílá po každém kole, číst je jde jen s heslem správce.
import { DurableObject } from 'cloudflare:workers';
import { hash } from '../src/game/hash.ts';
import { fileType, IDEA_FILE_MAX, ideaFor, isMail } from '../src/game/idea.ts';
import type { FlagStat, GameStat, RatingStat } from '../src/game/stats.ts';
import { PAGES, SOURCES } from '../src/game/visits.ts';
import type { Env } from './index.ts';

const DAY = 86400_000;
/** Po devadesáti dnech se u hráčů smažou přezdívky, výsledky zůstanou. */
const KEEP_NAMES = 90 * DAY;
const KINDS = new Set(['fast', 'truth', 'buzzer', 'bomb', 'bet', 'guess', 'sabotage', 'steal', 'order', 'race', 'pie', 'boil', 'dare', 'snap', 'slow', 'look']);

const num = (v: unknown, max: number, min = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : 0);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const arr = (v: unknown, max: number): any[] => (Array.isArray(v) ? v.slice(0, max) : []);
async function digest(text: string) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(h.slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}

interface Who { name: string; why: string; at: number }
export interface Ask { action?: unknown; sort?: unknown; kind?: unknown; age?: unknown; cat?: unknown; text?: unknown; note?: unknown; min?: unknown; offset?: unknown }

export class Stats extends DurableObject<Env> {
  private misses: number[] = [];
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, no INTEGER, at INTEGER, ms INTEGER, notv INTEGER, counts TEXT, step TEXT, finished INTEGER, skips INTEGER, bots TEXT, botwin INTEGER, people INTEGER)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS players (game TEXT, who TEXT, name TEXT, score INTEGER, place INTEGER, answered INTEGER, correct INTEGER, ms INTEGER, chief INTEGER, far INTEGER, PRIMARY KEY (game, who)) WITHOUT ROWID`);
    sql.exec(`CREATE TABLE IF NOT EXISTS questions (id TEXT PRIMARY KEY, kind TEXT, cat TEXT, q TEXT, ans TEXT, shown INTEGER, seen INTEGER, answered INTEGER, points REAL, ms INTEGER, picks TEXT) WITHOUT ROWID`);
    // Stejná otázka má zvlášť výsledky dospělých (0) a dětí (13, 9).
    if (!sql.exec<{ name: string }>('PRAGMA table_info(questions)').toArray().some((c) => c.name === 'age')) sql.exec('ALTER TABLE questions ADD COLUMN age INTEGER NOT NULL DEFAULT 0');
    sql.exec(`CREATE TABLE IF NOT EXISTS rounds (kind TEXT PRIMARY KEY, shown INTEGER, seen INTEGER, answered INTEGER, points REAL, ms INTEGER) WITHOUT ROWID`);
    sql.exec(`CREATE TABLE IF NOT EXISTS flags (id TEXT PRIMARY KEY, cat TEXT, q TEXT, ans TEXT, opts TEXT, why TEXT, n INTEGER, at INTEGER) WITHOUT ROWID`);
    // Kdo chybu nahlásil: posledních deset hlášení, přezdívky mizí po stejné době jako u her.
    if (!sql.exec<{ name: string }>('PRAGMA table_info(flags)').toArray().some((c) => c.name === 'who')) sql.exec("ALTER TABLE flags ADD COLUMN who TEXT NOT NULL DEFAULT '[]'");
    sql.exec(`CREATE TABLE IF NOT EXISTS ratings (game TEXT, who TEXT, at INTEGER, stars INTEGER, good TEXT, bad TEXT, best TEXT, worst TEXT, note TEXT, notv INTEGER, people INTEGER, PRIMARY KEY (game, who)) WITHOUT ROWID`);
    sql.exec(`CREATE TABLE IF NOT EXISTS voices (game TEXT, voice TEXT, n INTEGER, say TEXT, PRIMARY KEY (game, voice)) WITHOUT ROWID`);
    sql.exec(`CREATE TABLE IF NOT EXISTS visits (day TEXT, page TEXT, src TEXT, phone INTEGER, n INTEGER, at INTEGER, PRIMARY KEY (day, page, src, phone)) WITHOUT ROWID`);
    sql.exec(`CREATE TABLE IF NOT EXISTS ideas (id TEXT PRIMARY KEY, at INTEGER, q TEXT, ans TEXT, wrong TEXT, who TEXT, note TEXT, contact TEXT, type TEXT, size INTEGER) WITHOUT ROWID`);
    sql.exec(`CREATE TABLE IF NOT EXISTS idea_files (id TEXT, part INTEGER, data BLOB, PRIMARY KEY (id, part))`);
    // Poslední hra v místnosti: podle ní se pozná, která hra právě běží.
    sql.exec(`CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, game TEXT) WITHOUT ROWID`);
    sql.exec(`CREATE TABLE IF NOT EXISTS replies (id TEXT PRIMARY KEY, at INTEGER, yes INTEGER) WITHOUT ROWID`);
    sql.exec(`CREATE TABLE IF NOT EXISTS votes (cat TEXT PRIMARY KEY, offered INTEGER, won INTEGER) WITHOUT ROWID`);
  }

  /** Dnešní počty: návštěvy webu a začaté hry. */
  today(): { navstevy_dnes: number; hry_dnes: number } {
    const sql = this.ctx.storage.sql, day = (t: number) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' }), d = day(Date.now());
    const seen = sql.exec<{ n: number }>("SELECT coalesce(sum(n), 0) AS n FROM visits WHERE day = ? AND page != 'mobil'", d).toArray()[0]!.n;
    return { navstevy_dnes: seen, hry_dnes: sql.exec<{ at: number }>('SELECT at FROM games WHERE at > ?', Date.now() - 26 * 3600_000).toArray().filter((g) => day(g.at) === d).length };
  }
  /** Jen součty po dnech, nic o konkrétním člověku. */
  visit(page: string, src: string, phone: boolean): boolean {
    if (!(PAGES as readonly string[]).includes(page) || !(SOURCES as readonly string[]).includes(src)) return false;
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Prague' });
    this.ctx.storage.sql.exec('INSERT INTO visits VALUES (?,?,?,?,1,?) ON CONFLICT(day, page, src, phone) DO UPDATE SET n = n + 1', day, page, src, phone ? 1 : 0, Date.now());
    return true;
  }

  async rate(r: RatingStat): Promise<boolean> {
    const id = str(r?.id, 40), stars = num(r?.stars, 5);
    if (!/^[\w-]{8,40}$/.test(id) || !Number.isInteger(stars) || stars < 1) return false;
    const who = await digest(`bzum|${str(r.pid, 60)}`), sql = this.ctx.storage.sql;
    if ((sql.exec<{ n: number }>('SELECT count(*) AS n FROM ratings').toArray()[0]?.n ?? 0) >= 20000) return false;
    const list = (v: unknown) => JSON.stringify(arr(v, 20).filter((x) => Number.isInteger(x) && x >= 0 && x < 50)), round = (v: unknown) => (KINDS.has(String(v)) ? String(v) : '');
    // Každý hodnotí jen jednou, další hodnocení ze stejného zařízení se nepočítá.
    if (sql.exec('SELECT 1 FROM ratings WHERE who = ? AND game != ? LIMIT 1', who, id).toArray().length) return true;
    sql.exec('INSERT OR REPLACE INTO ratings VALUES (?,?,?,?,?,?,?,?,?,?,?)', id, who, Date.now(), stars, list(r.good), list(r.bad), round(r.best), round(r.worst), str(r.note, 500).trim(), r.noTv ? 1 : 0, num(r.people, 12));
    return true;
  }

  async flag(f: FlagStat): Promise<boolean> {
    const q = str(f?.q, 300), why = str(f?.why, 60);
    if (!q || !why || !KINDS.has(f.kind)) return false;
    const id = await digest(`${q}|${f.kind === 'order' ? '' : str(f.right, 200)}`), sql = this.ctx.storage.sql;
    const old = sql.exec<{ why: string; who: string }>('SELECT why, who FROM flags WHERE id = ?', id).toArray()[0];
    if (!old && (sql.exec<{ n: number }>('SELECT count(*) AS n FROM flags').toArray()[0]?.n ?? 0) >= 2000) return false;
    const all: Record<string, number> = old ? JSON.parse(old.why) : {};
    if (why in all || Object.keys(all).length < 10) all[why] = (all[why] ?? 0) + 1;
    const name = str(f.name, 20).trim(), who = [...(old ? JSON.parse(old.who) as Who[] : []), ...(name ? [{ name, why, at: Date.now() }] : [])].slice(-10);
    sql.exec('INSERT INTO flags (id, cat, q, ans, opts, why, n, at, who) VALUES (?,?,?,?,?,?,1,?,?) ON CONFLICT(id) DO UPDATE SET why = excluded.why, who = excluded.who, n = n + 1, at = excluded.at', id, str(f.cat, 60), q, str(f.right, 300), JSON.stringify(arr(f.opts, 4).map((o) => str(o, 120))), JSON.stringify(all), Date.now(), JSON.stringify(who));
    return true;
  }

  /** Kdo kolik nápadů poslal za poslední hodinu. Jen v paměti a jen otisk adresy. */
  private senders = new Map<string, number[]>();
  /** Nápad na otázku z hlavní stránky, případně s fotkou nebo ukázkou. */
  async idea(b: Record<string, string>, file: ArrayBuffer | null, claimed: string, ip: string): Promise<{ ok: true; q: string } | { error: string }> {
    const sql = this.ctx.storage.sql, now = Date.now(), t = (k: string, max: number) => str(b[k], max).replace(/[\p{C}\s]+/gu, ' ').trim();
    const q = t('q', 200), ans = t('ans', 80), contact = t('contact', 100), wrong = ['w1', 'w2', 'w3'].map((k) => t(k, 80)).filter(Boolean);
    if (q.length < 8 || !ans) return { error: 'Vyplň otázku a správnou odpověď.' };
    if (!isMail(contact)) return { error: 'Vyplň platný e-mail, ať ti můžeme odpovědět.' };
    const type = file ? fileType(new Uint8Array(file, 0, Math.min(16, file.byteLength)), claimed) : '';
    if (file && (!type || file.byteLength > IDEA_FILE_MAX)) return { error: type ? 'Soubor je moc velký.' : 'Tenhle druh souboru neumíme otevřít. Zkus JPG, MP3 nebo MP4.' };
    const who = await digest(`napad|${ip}`), mine = (this.senders.get(who) ?? []).filter((x) => now - x < 3600_000);
    if (mine.length >= 8) return { error: 'To je hodně nápadů najednou, díky! Další pošli prosím za hodinu.' };
    this.tidy();
    const sum = sql.exec<{ n: number; size: number }>('SELECT count(*) AS n, coalesce(sum(size), 0) AS size FROM ideas').toArray()[0]!;
    if (sum.n >= 1000 || sum.size + (file?.byteLength ?? 0) > 400 * 1024 * 1024) return { error: 'Schránka na nápady je teď plná. Zkus to prosím za pár dní.' };
    if (this.senders.size > 5000) this.senders.clear();
    this.senders.set(who, [...mine, now]);
    const id = crypto.randomUUID();
    this.ctx.storage.transactionSync(() => {
      sql.exec('INSERT INTO ideas VALUES (?,?,?,?,?,?,?,?,?,?)', id, now, q, ans, JSON.stringify(wrong), ideaFor(String(b.who ?? '').slice(0, 9)), t('note', 300), contact, type, file?.byteLength ?? 0);
      // Jeden řádek databáze unese nejvýš 2 MB.
      if (file) for (let i = 0; i * 1048576 < file.byteLength; i++) sql.exec('INSERT INTO idea_files VALUES (?,?,?)', id, i, file.slice(i * 1048576, (i + 1) * 1048576));
    });
    return { ok: true, q };
  }
  /** Po devadesáti dnech zmizí kontakt, i kdyby na nápad nikdo neodpověděl. */
  private tidy() { this.ctx.storage.sql.exec("UPDATE ideas SET contact = '' WHERE contact != '' AND at < ?", Date.now() - KEEP_NAMES); }
  /** Komu odpovědět. Adresa se bere z uloženého nápadu, nikdy z požadavku. */
  ideaMail(id: string): string { const c = this.ctx.storage.sql.exec<{ contact: string }>('SELECT contact FROM ideas WHERE id = ?', id).toArray()[0]?.contact ?? ''; return isMail(c) ? c : ''; }
  replied(id: string, yes: number) { this.ctx.storage.sql.exec('INSERT OR REPLACE INTO replies VALUES (?,?,?)', id, Date.now(), yes); }
  ideaFile(id: string): { type: string; data: ArrayBuffer } | null {
    const sql = this.ctx.storage.sql, row = sql.exec<{ type: string; size: number }>("SELECT type, size FROM ideas WHERE id = ? AND type != ''", id).toArray()[0];
    if (!row) return null;
    const out = new Uint8Array(row.size); let at = 0;
    for (const p of sql.exec<{ data: ArrayBuffer }>('SELECT data FROM idea_files WHERE id = ? ORDER BY part', id)) { out.set(new Uint8Array(p.data), at); at += p.data.byteLength; }
    return { type: row.type, data: out.buffer };
  }

  async add(g: GameStat, code = ''): Promise<boolean> {
    const id = str(g?.id, 40), no = num(g?.no, 1000);
    const list = arr(g?.people, 12);
    if (!/^[\w-]{8,40}$/.test(id) || !list.length) return false;
    const people = await Promise.all(list.map(async (p) => ({ who: await digest(`bzum|${str(p?.pid, 60)}`), p })));
    const age = [13, 9].includes(Number(g.counts?.age)) ? Number(g.counts.age) : 0;
    const questions = await Promise.all(arr(g.questions, 80).filter((q) => KINDS.has(q?.kind) && str(q.q, 300)).map(async (q) => ({ key: await digest(`${str(q.q, 300)}|${q.kind === 'order' ? '' : str(q.right, 200)}${age ? `|${age}` : ''}`), q })));
    const sql = this.ctx.storage.sql;
    return this.ctx.storage.transactionSync(() => {
      const last = sql.exec<{ no: number }>('SELECT no FROM games WHERE id = ?', id).toArray()[0];
      if (code) sql.exec('INSERT OR REPLACE INTO rooms VALUES (?,?)', code, id);
      if (last && last.no >= no) return true; // tahle dávka už dorazila
      const best = Math.min(...list.map((p) => num(p?.place, 12, 1)));
      const counts = Object.fromEntries(Object.entries(g.counts ?? {}).filter(([k]) => KINDS.has(k) || k === 'total' || k === 'age').map(([k, v]) => [k, num(v, 99)]));
      sql.exec('INSERT OR REPLACE INTO games VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', id, no, num(g.started, Date.now()) || Date.now(), Math.round(num(g.ms, DAY)), g.noTv ? 1 : 0, JSON.stringify(counts), str(g.step, 12), g.finished ? 1 : 0, num(g.skips, 9999), JSON.stringify(arr(g.bots, 12).map((b) => str(b, 20))), best > 1 ? 1 : 0, list.length);
      for (const { who, p } of people) sql.exec('INSERT OR REPLACE INTO players VALUES (?,?,?,?,?,?,?,?,?,?)', id, who, str(p?.name, 12), Math.round(num(p?.score, 1e6)), num(p?.place, 12), num(p?.answered, 999), num(p?.correct, 999), Math.round(num(p?.ms, 1e8)), p?.chief ? 1 : 0, p?.far ? 1 : 0);
      for (const { key, q } of questions) {
        const as = arr(q.answers, 12), done = as.filter((a) => typeof a?.pick === 'string');
        const points = done.reduce((s, a) => s + num(a.part, 1), 0), ms = Math.round(done.reduce((s, a) => s + num(a.ms, 60000), 0));
        const old = sql.exec<{ picks: string }>('SELECT picks FROM questions WHERE id = ?', key).toArray()[0];
        const picks: Record<string, number> = old ? JSON.parse(old.picks) : {};
        // U tipů a řazení by různých odpovědí bylo nekonečně, stačí průměr.
        if (q.kind !== 'guess' && q.kind !== 'order') for (const a of done) { const t = str(a.pick, 120); if (t in picks || Object.keys(picks).length < 8) picks[t] = (picks[t] ?? 0) + 1; }
        sql.exec(`INSERT INTO questions (id, kind, cat, q, ans, shown, seen, answered, points, ms, picks, age) VALUES (?,?,?,?,?,1,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET shown = shown + 1, seen = seen + excluded.seen, answered = answered + excluded.answered, points = points + excluded.points, ms = ms + excluded.ms, picks = excluded.picks`,
          key, q.kind === 'truth' || q.kind === 'guess' || q.kind === 'order' ? q.kind : 'quiz', str(q.cat, 60), str(q.q, 300), str(q.right, 300), as.length, done.length, points, ms, JSON.stringify(picks), age);
        sql.exec(`INSERT INTO rounds VALUES (?,1,?,?,?,?) ON CONFLICT(kind) DO UPDATE SET shown = shown + 1, seen = seen + excluded.seen, answered = answered + excluded.answered, points = points + excluded.points, ms = ms + excluded.ms`, q.kind, as.length, done.length, points, ms);
      }
      for (const v of arr(g.votes, 12)) for (const c of arr(v?.offered, 4)) sql.exec('INSERT INTO votes VALUES (?,1,?) ON CONFLICT(cat) DO UPDATE SET offered = offered + 1, won = won + excluded.won', str(c, 60), c === v.won ? 1 : 0);
      for (const v of arr(g.voices, 8)) {
        const voice = str(v?.voice, 60), n = num(v?.n, 999);
        if (!voice || !n) continue;
        const old = sql.exec<{ say: string }>('SELECT say FROM voices WHERE game = ? AND voice = ?', id, voice).toArray()[0];
        const say = [...new Set([...(old ? JSON.parse(old.say) : []), ...arr(v.say, 30).map((t) => str(t, 200))])].filter(Boolean).slice(0, 60);
        sql.exec('INSERT INTO voices VALUES (?,?,?,?) ON CONFLICT(game, voice) DO UPDATE SET n = n + excluded.n, say = excluded.say', id, voice, n, JSON.stringify(say));
      }
      // Ve větách bývají přezdívky, proto mizí spolu s nimi.
      if (!last) sql.exec("UPDATE voices SET say = '[]' WHERE say != '[]' AND game IN (SELECT id FROM games WHERE at < ?)", Date.now() - KEEP_NAMES);
      if (!last) sql.exec("UPDATE players SET name = '' WHERE name != '' AND game IN (SELECT id FROM games WHERE at < ?)", Date.now() - KEEP_NAMES);
      if (!last) for (const f of sql.exec<{ id: string; who: string }>("SELECT id, who FROM flags WHERE who != '[]'").toArray()) {
        const all = JSON.parse(f.who) as Who[], keep = all.filter((w) => w.at > Date.now() - KEEP_NAMES);
        if (keep.length < all.length) sql.exec('UPDATE flags SET who = ? WHERE id = ?', JSON.stringify(keep), f.id);
      }
      return true;
    });
  }

  /** Klíče odehraných otázek ve stejném tvaru, jaký si pamatuje televize; nejčastější na konci. */
  played(): string[] {
    return this.ctx.storage.sql.exec<{ kind: string; q: string; ans: string }>('SELECT kind, q, ans FROM questions ORDER BY shown DESC LIMIT 8000').toArray().reverse()
      .map((r) => hash(r.kind === 'quiz' ? r.q + r.ans : r.kind === 'order' ? r.q + r.ans.split(', ')[0] : r.q));
  }

  /** Heslo se ověřuje tady, aby hádání brzdila jediná společná pojistka. */
  read(ok: boolean, b: Ask, /** Místnosti, kde se právě hraje. */ live: string[] = []): Record<string, unknown> {
    this.misses = this.misses.filter((t) => Date.now() - t < 600_000);
    if (this.misses.length >= 10) return { error: 'Příliš mnoho pokusů. Zkus to za deset minut.' };
    if (!ok) { this.misses.push(Date.now()); return { error: 'Heslo nesedí.' }; }
    const sql = this.ctx.storage.sql, all = (q: string, ...v: (string | number)[]) => sql.exec(q, ...v).toArray();
    if (b.action === 'reset') { for (const t of ['games', 'players', 'questions', 'rounds', 'votes', 'flags', 'ratings', 'voices', 'visits', 'rooms']) sql.exec(`DELETE FROM ${t}`); return { ok: true }; }
    if (['live', 'watch', 'voice', 'eleven', 'sample', 'ideafile', 'reply'].includes(String(b.action))) return { ok: true }; // vyřídí to vývěska a místnost, tady se jen ověřilo heslo
    if (b.action === 'ideaclose') { const id = str(b.text, 40); if (sql.exec('SELECT 1 FROM ideas WHERE id = ?', id).toArray().length) this.replied(id, 3); return { ok: true }; }
    if (b.action === 'ideaopen') { sql.exec('DELETE FROM replies WHERE id = ?', str(b.text, 40)); return { ok: true }; }
    if (b.action === 'ideadone') { const id = str(b.text, 40); sql.exec('DELETE FROM ideas WHERE id = ?', id); sql.exec('DELETE FROM idea_files WHERE id = ?', id); sql.exec('DELETE FROM replies WHERE id = ?', id); return { ok: true }; }
    if (b.action === 'solved') { sql.exec('DELETE FROM flags WHERE id = ?', str(b.text, 40)); return { ok: true }; }
    if (b.action === 'export') return { rows: all('SELECT kind, cat, q, ans, shown, seen, answered, points, ms, picks, age FROM questions ORDER BY cat, q') };
    if (b.action === 'questions') {
      const order = { hard: 'points / answered ASC, answered DESC', easy: 'points / answered DESC, answered DESC', most: 'seen DESC', slow: 'ms / answered DESC', skip: '(seen - answered) * 1.0 / seen DESC, seen DESC' }[String(b.sort)] ?? 'seen DESC';
      const where = ['answered >= ?'], args: (string | number)[] = [Math.max(b.sort === 'skip' || b.sort === 'most' ? 0 : 1, num(b.min, 1e6))];
      if (str(b.kind, 10)) { where.push('kind = ?'); args.push(str(b.kind, 10)); }
      if (str(b.age, 2)) { where.push('age = ?'); args.push(Number(b.age) || 0); }
      if (str(b.cat, 60)) { where.push('cat = ?'); args.push(str(b.cat, 60)); }
      if (str(b.text, 60)) { where.push("instr(q, ?) > 0"); args.push(str(b.text, 60)); }
      const w = where.join(' AND ');
      return { total: all(`SELECT count(*) AS n FROM questions WHERE ${w}`, ...args)[0]!.n, rows: all(`SELECT kind, cat, q, ans, shown, seen, answered, points, ms, picks, age FROM questions WHERE ${w} ORDER BY ${order}, id LIMIT 20 OFFSET ?`, ...args, num(b.offset, 1e6)) };
    }
    this.tidy();
    const games = all('SELECT * FROM games ORDER BY at DESC LIMIT 60') as any[];
    const now = new Set(all('SELECT g.id FROM rooms r JOIN games g ON g.id = r.game WHERE g.finished = 0 AND r.code IN (SELECT value FROM json_each(?))', JSON.stringify(live)).map((r) => String(r.id))), runs = JSON.stringify([...now]), quit = 'finished = 0 AND id NOT IN (SELECT value FROM json_each(?))';
    return {
      total: all('SELECT count(*) AS games, coalesce(sum(finished), 0) AS finished, coalesce(sum(people), 0) AS seats, coalesce(sum(notv), 0) AS notv, coalesce(sum(skips), 0) AS skips, coalesce(avg(CASE WHEN finished THEN ms END), 0) AS ms, coalesce(sum(CASE WHEN finished AND bots != \'[]\' THEN 1 END), 0) AS vsbots, coalesce(sum(CASE WHEN finished THEN botwin END), 0) AS botwins FROM games')[0],
      people: all('SELECT count(*) AS people, coalesce(sum(n > 1), 0) AS back FROM (SELECT count(*) AS n FROM players GROUP BY who)')[0],
      scores: all('SELECT coalesce(avg(p.score), 0) AS avg, coalesce(max(p.score), 0) AS max FROM players p JOIN games g ON g.id = p.game WHERE g.finished = 1')[0],
      ratings: {
        stars: all('SELECT stars, count(*) AS n FROM ratings GROUP BY stars'),
        good: all('SELECT j.value AS i, count(*) AS n FROM ratings, json_each(ratings.good) j GROUP BY j.value'), bad: all('SELECT j.value AS i, count(*) AS n FROM ratings, json_each(ratings.bad) j GROUP BY j.value'),
        best: all("SELECT best AS id, count(*) AS n FROM ratings WHERE best != '' GROUP BY best"), worst: all("SELECT worst AS id, count(*) AS n FROM ratings WHERE worst != '' GROUP BY worst"),
        notes: all("SELECT at, stars, note, notv, people FROM ratings WHERE note != '' ORDER BY at DESC LIMIT 200"),
      },
      flags: all('SELECT f.*, q.answered, q.points FROM flags f LEFT JOIN questions q ON q.id = f.id ORDER BY f.n DESC, f.at DESC LIMIT 200'),
      ideas: all('SELECT i.*, r.at AS sent, r.yes FROM ideas i LEFT JOIN replies r ON r.id = i.id ORDER BY i.at DESC LIMIT 300'),
      visits: all('SELECT day, page, src, phone, n, at FROM visits ORDER BY day DESC LIMIT 5000'),
      starts: all('SELECT at FROM games ORDER BY at DESC LIMIT 5000').map((r) => r.at),
      left: all(`SELECT step, count(*) AS n FROM games WHERE ${quit} GROUP BY step`, runs),
      // Dávka se posílá na začátku každého kola, její číslo je tedy pořadí kola.
      leftAt: all(`SELECT step, no, counts, count(*) AS n FROM games WHERE ${quit} GROUP BY step, no, counts`, runs).map((r) => ({ ...r, counts: JSON.parse(r.counts as string) })),
      settings: all('SELECT counts, count(*) AS n FROM games GROUP BY counts ORDER BY n DESC LIMIT 400'),
      rounds: all('SELECT * FROM rounds'),
      topics: all('SELECT cat, count(*) AS qs, sum(seen) AS seen, sum(answered) AS answered, sum(points) AS points, sum(ms) AS ms FROM questions WHERE cat != \'\' GROUP BY cat ORDER BY seen DESC'),
      votes: all('SELECT * FROM votes ORDER BY won * 1.0 / offered DESC'),
      live: now.size,
      games: games.map((g) => ({ ...g, live: now.has(g.id), counts: JSON.parse(g.counts), bots: JSON.parse(g.bots), voices: all('SELECT voice, n, say FROM voices WHERE game = ? ORDER BY n DESC', g.id).map((v) => ({ ...v, say: JSON.parse(v.say as string) })), players: all('SELECT name, score, place, answered, correct, ms, chief, far FROM players WHERE game = ? ORDER BY place', g.id) })),
    };
  }
}
