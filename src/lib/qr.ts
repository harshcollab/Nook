const TAG_RE = /(?:NOK|PEG)-[A-Z0-9]{4,8}/i;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function tagUrl(tagId: string): string {
  const id = tagId.toUpperCase();
  if (typeof window === "undefined") return `/p/${id}`;
  return `${window.location.origin}/p/${id}`;
}

export function parseTagPayload(text: string): string | null {
  const raw = text.trim();
  if (!raw) return null;
  const fromUrl = raw.match(/\/p\/((?:NOK|PEG)-[A-Za-z0-9]{4,8})/i);
  if (fromUrl) return fromUrl[1].toUpperCase();
  const path = raw.match(/\/p\/([A-Z0-9-]{3,16})/i);
  if (path) return path[1].toUpperCase();
  const direct = raw.toUpperCase().match(TAG_RE);
  if (direct) return direct[0];
  const short = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^[A-Z0-9]{6}$/.test(short)) return `NOK-${short}`;
  if (/^[A-Z0-9]{4}$/.test(short)) return `NOK-${short}`;
  return null;
}

function randomTail(len: number): string {
  const bytes = new Uint8Array(len);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < len; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let s = "";
  for (let i = 0; i < len; i += 1) {
    s += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return s;
}

export function makeTagId(): string {
  return `NOK-${randomTail(6)}`;
}

export function makeOrderId(): string {
  return `ORD-${randomTail(6)}`;
}

export function makeBatchId(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `B-${y}${m}${day}-${randomTail(3)}`;
}
