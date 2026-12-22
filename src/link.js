// A small private channel between the laptop and the phone, with no server of our own.
// The laptop makes a random key and shows it in the QR code, so only a phone that scanned it knows the key.
// Messages are encrypted with that key and passed along by public Nostr relays as "ephemeral" events, which relays
// hand on but are not expected to store. What travels: "she was picked up", "she was thrown from here to there".
// No picture, sound or location ever does.
import { schnorr } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net'], KIND = 24817;
const b64 = u => btoa(String.fromCharCode(...u)), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const newKey = () => b64(crypto.getRandomValues(new Uint8Array(16))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const okKey = k => /^[\w-]{22}$/.test(k || '');

export async function openLink(key, hear, relays = RELAYS) {
  const raw = utf8ToBytes('popthrough:' + key), topic = bytesToHex(sha256(utf8ToBytes('topic:' + key))).slice(0, 32);
  const aes = await crypto.subtle.importKey('raw', sha256(raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const me = b64(crypto.getRandomValues(new Uint8Array(6))), sk = schnorr.utils.randomSecretKey(), pubkey = bytesToHex(schnorr.getPublicKey(sk));
  const seen = new Set(), newest = {}, socks = []; let seq = 0;
  const receive = async ev => {
    if (!ev || ev.kind !== KIND || seen.has(ev.id) || typeof ev.content !== 'string' || ev.content.length > 4000) return;
    seen.add(ev.id); if (seen.size > 500) seen.delete(seen.values().next().value);
    try {
      const u = un64(ev.content), m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, aes, u.slice(12))));
      if (m.from === me || !(m.seq > (newest[m.from] ?? -1))) return;      // our own, or older than what we already have
      newest[m.from] = m.seq; hear(m);
    } catch {}                                     // not ours: someone else's key
  };
  const connect = (url, wait = 1000) => {
    let ws; try { ws = new WebSocket(url); } catch { return; }
    const slot = { ws, waiting: [] }; socks.push(slot);
    ws.onopen = () => { wait = 1000; ws.send(JSON.stringify(['REQ', 'p', { kinds: [KIND], '#t': [topic], since: Math.floor(Date.now() / 1000) - 20 }])); slot.waiting.forEach(d => ws.send(d)); slot.waiting = []; };
    ws.onmessage = e => { try { const d = JSON.parse(e.data); if (d[0] === 'EVENT') receive(d[2]); } catch {} };
    ws.onclose = () => { socks.splice(socks.indexOf(slot), 1); setTimeout(() => connect(url, Math.min(30000, wait * 2)), wait); };
  };
  relays.forEach(u => connect(u));
  return async msg => {
    const iv = crypto.getRandomValues(new Uint8Array(12)), body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, utf8ToBytes(JSON.stringify({ ...msg, from: me, seq: seq++ }))));
    const all = new Uint8Array(12 + body.length); all.set(iv); all.set(body, 12);
    const ev = { pubkey, created_at: Math.floor(Date.now() / 1000), kind: KIND, tags: [['t', topic]], content: b64(all) };
    const id = sha256(utf8ToBytes(JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content])));
    const data = JSON.stringify(['EVENT', { ...ev, id: bytesToHex(id), sig: bytesToHex(schnorr.sign(id, sk)) }]);
    for (const s of socks) if (s.ws.readyState === 1) s.ws.send(data); else if (s.ws.readyState === 0) s.waiting = [data];
  };
}
