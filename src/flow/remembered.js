// §7.5.4's record: this browser holds the identity, and a person starts with nothing to write down.
//
// ⛔ `device_key` IS NO DEFENCE AGAINST ANYBODY WHO CAN USE THIS BROWSER OR COPY ITS FILES (rule 2). Non-extractable means that
// a script cannot read the key's bytes, and it can still be USED by any script here. Why seal at all, then: the KEY's words
// never lie on the disk as text, where a search of the files or a backup would show them. Nothing in the product may say more.
//
// The record goes into the store as it is, with the CryptoKey in it: IndexedDB keeps one, and nothing else would.

import * as aead from "../crypto/aead.js";
import { b64uEncode } from "../crypto/b64u.js";
import { utf8Bytes, utf8String } from "../crypto/bytes.js";
import { randomBytes, randomIndex } from "../crypto/random.js";
import { NO_DATABASE, UNLOCK } from "../storage/db.js";
import { REMEMBERED, TRIAL } from "../storage/vault.js";

export const RECORD_V = 1;
export const KIND = "remembered";

/** The four answers, kept apart (rule 5). ⚠️ Only `NONE` may make an identity. */
export const NONE = "none"; //      a first visit
export const OPENS = "opens";
export const BROKEN = "broken"; //  there is a record, and it does not open
export const SILENT = "silent"; //  the store does not answer, so nobody knows

/** How long the store has at the start of a visit. A blocked one never answers, and the person would see an empty page. */
export const ANSWER_MS = 5000;

const aad = (scope, what) => utf8Bytes(`lpm-remembered-v1|${scope}|${what}`);

/** The record of a new identity. `phrase` is in it until the person has saved the words. */
export async function make({ scope, master, phrase }) {
  if (typeof scope !== "string" || !scope) throw new RangeError("remembered: scope is required");
  if (!(master instanceof Uint8Array) || master.length !== 32) throw new RangeError("remembered: K_master must be 32 bytes");
  const device_key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  return {
    v: RECORD_V,
    kind: KIND,
    record_scope: scope,
    device_key,
    master: await aead.seal(device_key, master, aad(scope, "master")),
    words: await aead.seal(device_key, utf8Bytes(phrase), aad(scope, "words")),
  };
}

/**
 * What a record says: `{ state, scope, unsaved, master }`. `unsaved`: the words are still in it, so this browser is the only
 * place that has the identity. ⚠️ The caller zeroes `master`, and checks that the identity it opens is `scope` (rule 3).
 */
export async function open(record) {
  if (record === null || record === undefined) return { state: NONE, scope: null, unsaved: false, master: null };
  const scope = typeof record.record_scope === "string" ? record.record_scope : null;
  const unsaved = Boolean(record.words);
  try {
    if (record.v !== RECORD_V || record.kind !== KIND || !scope) throw new RangeError("not a record this version knows");
    const master = await aead.open(record.device_key, record.master, aad(scope, "master"));
    if (master.length !== 32) throw new RangeError("not a K_master");
    return { state: OPENS, scope, unsaved, master };
  } catch {
    return { state: BROKEN, scope, unsaved, master: null };
  }
}

/** The eight words, or null once they are saved. */
export async function words(record) {
  if (!record?.words) return null;
  return utf8String(await aead.open(record.device_key, record.words, aad(record.record_scope, "words")));
}

/**
 * The write that makes this browser remember an identity, for the transaction that makes its list (`createLocal`): both or
 * neither. ⚠️ It holds only where nothing is remembered yet, so of two tabs that start at the same moment one is refused (rule 4).
 */
export const first = (record) => ({ store: UNLOCK, key: REMEMBERED, value: record, only: (held) => held === null });

/** The eight words this browser still holds for `scope`, or null: they are saved, or the record is another identity's. */
export async function wordsHeld(db, scope) {
  const record = await db.get(UNLOCK, REMEMBERED);
  return record?.record_scope === scope ? words(record) : null;
}

/**
 * The write that takes the words out, for the transaction in which the list becomes the server's (rule 9.5). The browser goes on
 * opening the chats by itself (rule 12). Nothing to write where the record is not this identity's.
 */
export async function withoutWords(db, scope) {
  const record = await db.get(UNLOCK, REMEMBERED);
  if (record?.record_scope !== scope) return [];
  const { words: _, ...value } = record;
  return [{ store: UNLOCK, key: REMEMBERED, value, only: (held) => held?.record_scope === scope }];
}

/** Which two words to ask for, by position, in order, and another pair each time (rule 11). */
export function twoOf(count, pick = randomIndex) {
  const a = pick(count);
  const b = pick(count - 1);
  return [a, b >= a ? b + 1 : b].sort((x, y) => x - y);
}

/** What the browser remembers, asked of an open database. */
export const read = async (db) => open(await db.get(UNLOCK, REMEMBERED));

/** Whose record there is, without opening it. */
export const scopeIn = async (db) => (await db.get(UNLOCK, REMEMBERED))?.record_scope ?? null;

/**
 * The question every visit begins with, and Start and Join ask again before they make anything.
 *
 * `openDb` must not create a database, or a visit alone would leave one behind. ⚠️ A store that throws and one that never
 * answers are the same answer: nobody knows, and so nothing may be made.
 */
export async function look({ openDb, withinMs = ANSWER_MS }) {
  let given = false; // the answer has been used, or it is too late for it
  const asked = (async () => {
    let db;
    try {
      db = await openDb();
    } catch (err) {
      if (err?.reason === NO_DATABASE) return open(null);
      throw err;
    }
    try {
      const got = await read(db);
      if (given) got.master?.fill(0);
      return got;
    } finally {
      db.close();
    }
  })();
  let timer;
  const silence = new Promise((resolve) => (timer = setTimeout(() => resolve({ state: SILENT, scope: null, unsaved: false, master: null }), withinMs)));
  try {
    return await Promise.race([asked.catch((err) => ({ state: SILENT, scope: null, unsaved: false, master: null, error: err })), silence]);
  } finally {
    given = true;
    clearTimeout(timer);
  }
}

/**
 * Rule 6: before the first identity is made, one that means nothing is written, read back and used. False where any of it
 * fails: a browser that keeps nothing, or one that cannot keep a CryptoKey.
 */
export async function trial(db) {
  const name = TRIAL + b64uEncode(randomBytes(9));
  try {
    await db.put(UNLOCK, name, await make({ scope: name, master: randomBytes(32), phrase: name }));
    const back = await open(await db.get(UNLOCK, name));
    return back.state === OPENS && back.scope === name;
  } catch {
    return false;
  } finally {
    await db.delete(UNLOCK, name).catch(() => {});
  }
}
