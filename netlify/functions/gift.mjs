import { randomUUID } from "node:crypto";

const STORE_NAME = "christmas-gifts";
const MAX_JSON_BYTES = 5 * 1024 * 1024;
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
const TTL_MS = 365 * 24 * 60 * 60 * 1000;
const AUDIO_WRITE_WINDOW_MS = 60 * 60 * 1000;
const ID_RE = /^[a-zA-Z0-9]{8,20}$/;

const memory = new Map();

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, PUT, OPTIONS",
  "access-control-allow-headers": "content-type",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...CORS_HEADERS,
    },
  });
}

async function blobApi() {
  // Netlify injects a short-lived Blobs token into the function context.
  // Do not cache the store object: a warm function would keep using an expired token.
  try {
    const { getStore } = await import("@netlify/blobs");
    return { kind: "netlify", store: getStore({ name: STORE_NAME, consistency: "strong" }) };
  } catch {
    return { kind: "memory", store: null };
  }
}

const recordKey = (id) => `json/${id}`;
const audioKey = (id) => `audio/${id}`;

async function writeJson(key, value) {
  const api = await blobApi();
  if (api.kind === "netlify") {
    await api.store.setJSON(key, value);
    return;
  }
  memory.set(key, { type: "json", value });
}

async function readJson(key) {
  const api = await blobApi();
  if (api.kind === "netlify") {
    return api.store.get(key, { type: "json" });
  }
  const entry = memory.get(key);
  return entry && entry.type === "json" ? entry.value : null;
}

async function deleteKey(key) {
  const api = await blobApi();
  if (api.kind === "netlify") {
    await api.store.delete(key);
    return;
  }
  memory.delete(key);
}

async function writeAudio(key, buffer) {
  const api = await blobApi();
  if (api.kind === "netlify") {
    await api.store.set(key, buffer);
    return;
  }
  memory.set(key, { type: "audio", value: buffer });
}

async function readAudio(key) {
  const api = await blobApi();
  if (api.kind === "netlify") {
    return api.store.get(key, { type: "arrayBuffer" });
  }
  const entry = memory.get(key);
  return entry && entry.type === "audio" ? entry.value : null;
}

function text(value, max) {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function normalizeRecord(raw) {
  if (!raw || typeof raw !== "object") return null;

  const photos = Array.isArray(raw.photos)
    ? raw.photos
        .slice(0, 20)
        .map((photo) => ({
          name: text(photo?.name, 80),
          data: text(photo?.data, 1100 * 1024),
        }))
        .filter((photo) => photo.data.startsWith("data:image/"))
    : [];

  const removed = Array.isArray(raw.removed)
    ? raw.removed.slice(0, 100).map((id) => text(id, 80))
    : [];

  return {
    name: text(raw.name, 40),
    message: text(raw.message, 400),
    removed,
    photos,
    audioName: text(raw.audioName, 100),
    hasAudio: false,
    audioType: "",
    createdAt: Date.now(),
    expiresAt: Date.now() + TTL_MS,
  };
}

function validId(id) {
  return typeof id === "string" && ID_RE.test(id);
}

async function loadGift(id) {
  if (!validId(id)) return { error: jsonResponse({ error: "not-found" }, 404) };
  const record = await readJson(recordKey(id));
  if (!record) return { error: jsonResponse({ error: "not-found" }, 404) };
  if (Date.now() > Number(record.expiresAt || 0)) {
    await deleteKey(recordKey(id));
    await deleteKey(audioKey(id));
    return { error: jsonResponse({ error: "expired" }, 410) };
  }
  return { id, record };
}

export default async function handler(req) {
  const url = new URL(req.url);

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: { allow: "GET, POST, PUT, OPTIONS", ...CORS_HEADERS },
    });
  }

  if (req.method === "POST") {
    const length = Number(req.headers.get("content-length") || 0);
    if (length > MAX_JSON_BYTES) return jsonResponse({ error: "too-large" }, 413);

    const body = await req.text();
    if (Buffer.byteLength(body, "utf8") > MAX_JSON_BYTES) {
      return jsonResponse({ error: "too-large" }, 413);
    }

    let raw;
    try {
      raw = JSON.parse(body);
    } catch {
      return jsonResponse({ error: "bad-json" }, 400);
    }

    const record = normalizeRecord(raw);
    if (!record) return jsonResponse({ error: "bad-data" }, 400);

    const id = randomUUID().replace(/-/g, "").slice(0, 12);
    await writeJson(recordKey(id), record);
    return jsonResponse({ id }, 201);
  }

  if (req.method === "GET") {
    const id = url.searchParams.get("id");
    const gift = await loadGift(id);
    if (gift.error) return gift.error;

    if (url.searchParams.get("audio") === "1") {
      if (!gift.record.hasAudio) return jsonResponse({ error: "no-audio" }, 404);
      const audio = await readAudio(audioKey(id));
      if (!audio) return jsonResponse({ error: "no-audio" }, 404);
      return new Response(audio, {
        status: 200,
        headers: {
          "content-type": gift.record.audioType || "audio/mpeg",
          "cache-control": "public, max-age=86400",
          ...CORS_HEADERS,
        },
      });
    }

    return jsonResponse(gift.record);
  }

  if (req.method === "PUT") {
    const id = url.searchParams.get("id");
    const gift = await loadGift(id);
    if (gift.error) return gift.error;

    if (Date.now() - Number(gift.record.createdAt || 0) > AUDIO_WRITE_WINDOW_MS) {
      return jsonResponse({ error: "read-only" }, 403);
    }

    const length = Number(req.headers.get("content-length") || 0);
    if (length > MAX_AUDIO_BYTES) return jsonResponse({ error: "too-large" }, 413);

    const audio = await req.arrayBuffer();
    if (!audio.byteLength || audio.byteLength > MAX_AUDIO_BYTES) {
      return jsonResponse({ error: "audio-too-large" }, 413);
    }

    await writeAudio(audioKey(id), audio);
    gift.record.hasAudio = true;
    gift.record.audioType = req.headers.get("content-type") || "audio/mpeg";
    await writeJson(recordKey(id), gift.record);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: "method-not-allowed" }, 405);
}
