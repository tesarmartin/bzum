// Spojení TV ↔ mobily. Dvě zaměnitelné varianty: přes internet (WebSocket) a uvnitř jedné stránky (demo).
import type { HostLink } from '../game/engine.ts';
import type { FromPhone, ToPhone } from '../game/types.ts';

export type LinkStatus = 'connecting' | 'online' | 'noroom' | 'nohost' | 'replaced';
export interface PlayerLink { onMsg: (m: ToPhone) => void; onStatus: (s: LinkStatus) => void; send(m: FromPhone): void; close(): void }

// ---------- demo: všechno v jedné stránce ----------
export class LocalHub implements HostLink {
  onMsg: HostLink['onMsg'] = () => {};
  onPresence: HostLink['onPresence'] = () => {};
  private phones = new Map<string, PlayerLink>();
  send(pid: string, msg: ToPhone) {
    const json = JSON.stringify(msg);
    queueMicrotask(() => this.phones.get(pid)?.onMsg(JSON.parse(json)));
  }
  close() { this.phones.clear(); }
  phone(pid: string): PlayerLink {
    const link: PlayerLink = {
      onMsg: () => {}, onStatus: () => {},
      send: (m) => this.onMsg(pid, JSON.parse(JSON.stringify(m))),
      close: () => { this.phones.delete(pid); this.onPresence(pid, false); },
    };
    this.phones.set(pid, link);
    return link;
  }
}

// ---------- hra bez televize: hráč, který hru vede, sedí ve stejné stránce ----------
/** Zavináč server nepustí, takže se za tohoto hráče nikdo z internetu nevydá. */
export const LOCAL = '@host';
export class WithLocal implements HostLink {
  onMsg: HostLink['onMsg'] = () => {};
  onPresence: HostLink['onPresence'] = () => {};
  readonly me: PlayerLink;
  private net: HostLink & { lag?: () => number };
  constructor(net: HostLink & { lag?: () => number }) {
    this.net = net;
    net.onMsg = (pid, m) => this.onMsg(pid, m);
    net.onPresence = (pid, on) => this.onPresence(pid, on);
    this.me = { onMsg: () => {}, onStatus: () => {}, close: () => {}, send: (m) => this.onMsg(LOCAL, JSON.parse(JSON.stringify(m))) };
  }
  send(pid: string, msg: ToPhone) {
    if (pid !== LOCAL) return this.net.send(pid, msg);
    // Ostatním jde obraz přes internet. Pořadatel ho má ve stejném zařízení, proto počká stejně dlouho, jinak by měl u bzučáku náskok.
    const json = JSON.stringify(msg), now = performance.now(), at = (this.next = Math.max(this.next, now + (this.net.lag?.() ?? 0)));
    const go = () => { if (!this.shut) this.me.onMsg(JSON.parse(json)); };
    if (at - now < 2 && !this.line.length) queueMicrotask(go); else { this.line.push(go); setTimeout(() => this.line.shift()!(), at - now); }
  }
  /** Zprávy se nesmějí předběhnout, i když se odhad zpoždění změní. */
  private next = 0;
  private line: (() => void)[] = [];
  private shut = false;
  close() { this.shut = true; this.net.close(); }
}

// ---------- internet ----------
const wsUrl = (path: string) => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`;

/** WebSocket, který se po výpadku sám znovu připojí. */
class Socket {
  private ws: WebSocket | null = null;
  private wait = 500;
  private dead = false;
  private ping: ReturnType<typeof setInterval>;
  private lastPong = 0;
  private asked = 0;
  /** Jak dlouho trvala posledních pár cest na server a zpátky. */
  private trips: number[] = [];
  get trip() { return this.trips.length ? Math.min(...this.trips) : 60; }
  private ask() { this.asked = performance.now(); this.ws?.send('ping'); }
  private url: string;
  private onData: (d: any) => void;
  private onState: (up: boolean, code: number) => void;
  constructor(url: string, onData: (d: any) => void, onState: (up: boolean, code: number) => void) {
    this.url = url; this.onData = onData; this.onState = onState;
    this.ping = setInterval(() => {
      if (this.ws?.readyState !== 1) return;
      if (Date.now() - this.lastPong > 45000) return this.reopen();
      this.ask();
    }, 15000);
    document.addEventListener('visibilitychange', this.wake);
    window.addEventListener('online', this.wake);
    this.open();
  }
  /** Mobil se probral z uspání: ověř spojení hned. */
  private wake = () => { if (document.visibilityState === 'visible' && this.ws?.readyState !== 1) this.reopen(); };
  private reopen() { const old = this.ws; this.ws = null; old?.close(); this.wait = 500; this.open(); }
  private open() {
    if (this.dead || (this.ws && this.ws.readyState < 2)) return;
    const ws = (this.ws = new WebSocket(this.url));
    ws.onopen = () => { this.wait = 500; this.lastPong = Date.now(); this.onState(true, 0); this.ask(); };
    ws.onmessage = (e) => { if (e.data === 'pong') { this.lastPong = Date.now(); if (this.asked) { this.trips = [...this.trips.slice(-4), performance.now() - this.asked]; this.asked = 0; } } else this.onData(JSON.parse(e.data)); };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (e.code >= 4000) this.dead = true;
      this.onState(false, e.code);
      if (!this.dead) { setTimeout(() => this.open(), this.wait); this.wait = Math.min(this.wait * 1.7, 5000); }
    };
  }
  send(d: unknown) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(d)); }
  close() {
    this.dead = true; clearInterval(this.ping); this.ws?.close();
    document.removeEventListener('visibilitychange', this.wake); window.removeEventListener('online', this.wake);
  }
}

export interface Room { code: string; key: string }
export async function createRoom(): Promise<Room> {
  const r = await fetch('/api/rooms', { method: 'POST' });
  if (!r.ok) throw new Error('Místnost se nepodařilo založit.');
  return r.json();
}

export class RemoteHost implements HostLink {
  onMsg: HostLink['onMsg'] = () => {};
  onPresence: HostLink['onPresence'] = () => {};
  private sock: Socket;
  private here = new Set<string>();
  constructor(room: Room, onState: (up: boolean, code: number) => void) {
    this.sock = new Socket(wsUrl(`/api/rooms/${room.code}/ws?role=host&key=${room.key}`), (d) => {
      if (d.sys === 'join') { this.here.add(d.pid); this.onPresence(d.pid, true); }
      else if (d.sys === 'leave') { this.here.delete(d.pid); this.onPresence(d.pid, false); }
      else if (d.sys === 'sync') { // televize se vrátila po výpadku, srovnej, kdo je mezitím pryč
        const now = new Set<string>(d.pids);
        for (const p of this.here) if (!now.has(p)) this.onPresence(p, false);
        this.here = now;
        for (const p of now) this.onPresence(p, true);
      }
      else if (d.from) this.onMsg(d.from, d.d);
    }, onState);
  }
  /** Za jak dlouho zhruba dorazí zpráva k ostatním hráčům. Když nikdo další není, čekat netřeba. */
  lag = () => ([...this.here].some((p) => !p.startsWith('~')) ? Math.min(300, this.sock.trip + 15) : 0);
  /** Kdo se ohlásil dřív, než se hra stihla načíst. */
  replay() { for (const p of this.here) this.onPresence(p, true); }
  private box: { to: string[]; d: ToPhone }[] = [];
  private post: ReturnType<typeof setTimeout> | undefined;
  /** Zprávy ze stejné chvíle odejdou v jednom balíku a místnost je rozdělí. Cloudflare počítá příchozí balík jako jednu zprávu. */
  send(pid: string, msg: ToPhone) {
    const last = this.box[this.box.length - 1];
    // Zvukový povel dostávají všichni stejný, stačí ho poslat jednou.
    if (last && last.d.t === 'cue' && msg.t === 'cue' && last.d.c === msg.c && !last.to.includes(pid)) last.to.push(pid);
    else this.box.push({ to: [pid], d: msg });
    this.post ??= setTimeout(this.flush, 15);
  }
  private flush = () => {
    clearTimeout(this.post); this.post = undefined;
    if (!this.box.length) return;
    const all = this.box; this.box = [];
    this.sock.send({ all });
  };
  close() { this.flush(); this.sock.close(); }
}

export function remotePhone(code: string, pid: string): PlayerLink {
  const link: PlayerLink = { onMsg: () => {}, onStatus: () => {}, send: (m) => sock.send(m), close: () => sock.close() };
  const sock = new Socket(wsUrl(`/api/rooms/${code}/ws?role=phone&pid=${encodeURIComponent(pid)}`), (d) => {
    if (d.sys === 'host') link.onStatus(d.on ? 'online' : 'nohost');
    else link.onMsg(d);
  }, (up, c) => { if (!up) link.onStatus(c === 4004 ? 'noroom' : c === 4001 ? 'replaced' : 'connecting'); });
  return link;
}
