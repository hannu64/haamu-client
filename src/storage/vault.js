// What may be written to disk, and under what key — PROTOCOL.md §7.2, §7.6, §7.8
// and the storage table in ARCHITECTURE.md §4.1.
//
// ⚠️⚠️ THE KEY IS `local_key`, AND IT DID NOT EXIST UNTIL THIS STEP. §4.1 requires
// the Olm session state, the messages and the outbound delivery state to be
// "IndexedDB, encrypted"; §7.2 derived three values and none of them was for this.
// The two answers an implementer reaches for when a key is not named are reusing
// `roster_key` — the key that protects a different plaintext held by someone else
// — or generating a random key and storing it beside the ciphertext, which is not
// encryption at all and is the one that looks most like it works.
//
// `local_key = HKDF(K_master, "lpm-local-key-v1", 32)` is what makes the threat
// model's "device theft, locked" row true of stored data: `K_master` is memory-only
// (§4.1), so a device that is not unlocked cannot read its own session pickles, and
// a pickle IS the conversation — §6.2 is explicit that Olm state decrypts on its
// own, without `R`.
//
// ⚠️ WHAT THIS DOES NOT DO, stated because encryption at rest invites the belief
// that it does everything:
//
//   • It does not hide SIZE. The cached roster blob is 16412 bytes or 65564 (§7.3),
//     so an examiner still learns which side of §7.3's one-way growth this user is
//     on. AES-GCM hides content, not length, and no amount of it hides that one.
//   • It does not stop ROLLBACK. The AAD below binds a record to its own slot, so
//     ciphertext cannot be moved from one key to another — but replacing a record
//     with an EARLIER version of itself authenticates perfectly. §7.3.2 solves this
//     for the roster with a high-water mark; there is no equivalent for a session
//     pickle, and an Olm ratchet driven backwards re-uses message keys. What stops
//     it is that reaching IndexedDB at all means holding the device.
//   • It does not survive the passphrase. Every holder of the phrase holds
//     `local_key`, exactly as they hold everything else (§7.3.1, §11).

import * as aead from "../crypto/aead.js";
import { b64uEncode } from "../crypto/b64u.js";
import { utf8Bytes, utf8String } from "../crypto/bytes.js";
import { sha256 } from "../crypto/hash.js";
import {
  CONVERSATION, DURABLE, ENDING_CLEARS, Ended, MESSAGES, STORES, UNLOCK, WriteConflict, prefixRange,
} from "./db.js";

/** §6.6: a client deletes a message 24 hours after it FIRST RECEIVED it. */
export const MESSAGE_TTL_S = 24 * 60 * 60;

/**
 * How many times a message append will pick a new sequence number before giving up.
 * Each collision means another client appended in the same instant; more than a
 * handful in a row is a bug rather than contention.
 */
export const MAX_APPEND_ATTEMPTS = 8;

/**
 * The part of a record's key that says WHOSE it is.
 *
 * ⚠️⚠️ ENCRYPTING PER IDENTITY IS NOT ISOLATING PER IDENTITY, AND THIS FILE READ AS
 * THOUGH IT WERE UNTIL D-170. One browser holds ONE database, and `openVault` hands
 * out a `conversation` and a `durable` that are this identity's only in the sense
 * that they are sealed under its `local_key`. **The address space is shared by every
 * identity in the browser.** Two records were named without this digest in them —
 * `lpm.quarantine` and the in-flight pairing record — so a second KEY in the same
 * browser addressed the first one's row, and:
 *
 *   • the quarantine read THREW, on the unlock path, so the second identity could
 *     not open at all — a hard lockout with a sentence that named nothing; and
 *   • the pairing record was OVERWRITTEN, destroying the private key of a pairing
 *     in flight on the other identity, silently.
 *
 * Both reproduced against this code before either was fixed —
 * `~/lpm-probes/probe-two-identities-one-browser.mjs`.
 *
 * ➡️ **A KEY THAT DOES NOT NAME THE IDENTITY IS A KEY EVERY IDENTITY OWNS.** The
 * AAD below binds the store and the record's name, which makes "it opened" a
 * statement about this row — it was never a statement about whose row it is, and
 * nothing else was doing that job.
 *
 * ⚠️ It is a PREFIX OF A HASH of `roster_id`, which is already public to the server
 * (§7.3.3), so it discloses nothing to an examiner that the database's mere
 * existence does not. It is deliberately the same digest `flow/roster.js` has always
 * used, so that its keys do not move and §7.3.2's high-water mark survives this
 * change — a mark that moved would be a mark that vanished, which is the one thing
 * §7.3.2 may not do.
 */
export async function identityDigest(rosterId) {
  return b64uEncode((await sha256(rosterId)).slice(0, 16));
}

/**
 * The names in `UNLOCK` that are not an identity's. ⚠️ Every one of them has a dot, and a digest is base64url and has
 * none, so no identity can be called one of these and `unlockRecords` can tell them apart.
 *
 * `REMEMBERED` is ONE name for the whole browser on purpose (PROTOCOL.md §7.5.4 rule 4): one browser remembers one
 * identity, and with one name it is the store that refuses a second, not the code around it. The record says whose it is
 * (`record_scope`), and everything that deletes or replaces it asks that first.
 */
export const REMEMBERED = "browser.remembered";
export const ENDED = "ended.";
export const TRIAL = "trial.";

/**
 * §0.2's AEAD rule reaches here: the IV is inside `seal()` and no caller can pick
 * one. What this adds is the slot.
 *
 * A record encrypted under `local_key` alone is valid in every slot in the
 * database, so an attacker with write access could put channel A's session state
 * where channel B's belongs and watch the ratchet fail — or worse, succeed. The
 * store name and key cost nothing to authenticate and remove the question.
 */
function slot(store, key) {
  return utf8Bytes(`lpm-record-v1|${store}|${JSON.stringify(key)}`);
}

/**
 * Whether this record is THIS identity's, answered the only way it can be: by
 * opening it.
 *
 * ⚠️ THE AAD IS PART OF THE ANSWER AND NOT AN EXTRA. `slot()` binds the store and
 * the key into the tag, so a record moved to another key does not open here either
 * — which is what makes "it opened" a statement about this row rather than about
 * these bytes.
 */
async function opens(localKey, store, key, blob) {
  if (!blob) return false;
  try {
    await aead.open(localKey, blob, slot(store, key));
    return true;
  } catch {
    return false;
  }
}

/**
 * The interface every persistent store in this client speaks: `get`, `set`,
 * `delete`, values JSON-able, everything async.
 *
 * It is deliberately the interface `storage/sessions.js` already defined for its
 * backend, so that the session store did not have to learn about encryption and
 * this file did not have to learn what a session is.
 */
function records(db, store, localKey, unless) {
  return {
    async get(key) {
      const blob = await db.get(store, key);
      if (!blob) return null;
      return JSON.parse(utf8String(await aead.open(localKey, blob, slot(store, key))));
    },

    /**
     * `get`, for a caller that has decided what an UNREADABLE record means.
     *
     * ⚠️⚠️ `get` THROWS, AND THAT IS RIGHT FOR EVERY CALLER THAT HAS NOT DECIDED.
     * A record that does not open is not an empty record — reading it as one is how
     * a rollback guard becomes no guard — so the default has to be the loud one and
     * this has to be the exception a caller asks for by name (D-170).
     *
     * Three answers, not two: `{ found: false }` is nothing there, `{ ours: true }`
     * is a record this identity can read, and `{ found: true, ours: false }` is a
     * record that exists and is not this identity's — another KEY's, or damaged.
     * The middle case is the one a two-state answer loses.
     *
     * `token` is `read`'s: which version of the record this answer is about, for a
     * caller that goes on to `write`. One read gives both, so nothing can change between
     * "it opens" and "this is the one I read".
     *
     * ⚠️ A STORE THAT IS NOT ANSWERING STILL THROWS. `db.get` is outside the `try`
     * on purpose: ARCHITECTURE §4.2.3's blocked store is a level the app raises, not
     * a record it may treat as foreign, and swallowing it here would report an
     * unreachable database as somebody else's data.
     */
    async attempt(key) {
      const blob = await db.get(store, key);
      if (!blob) return { found: false, ours: false, value: null, token: null };
      try {
        const value = JSON.parse(utf8String(await aead.open(localKey, blob, slot(store, key))));
        return { found: true, ours: true, value, token: blob };
      } catch {
        return { found: true, ours: false, value: null, token: blob };
      }
    },
    async set(key, value) {
      await db.put(store, key, await aead.seal(localKey, utf8Bytes(JSON.stringify(value)), slot(store, key)), { unless });
    },
    async delete(key) {
      await db.delete(store, key);
    },

    /**
     * `get`, plus the token that says which version of the record this was.
     *
     * The token is the stored ciphertext itself — see `db.js`. It is opaque to
     * everybody above this line, and it is deliberately NOT a version number: a
     * counter has to be stored, and a stored counter can be rolled back to make a
     * stale write look current. This one is the thing being replaced.
     */
    async read(key) {
      const blob = await db.get(store, key);
      if (!blob) return { value: null, token: null };
      return { value: JSON.parse(utf8String(await aead.open(localKey, blob, slot(store, key)))), token: blob };
    },

    /**
     * `set`, but only if the record is still the one `token` came from.
     *
     * ⚠️ THE SEALING HAPPENS BEFORE THE TRANSACTION OPENS, and it has to: an
     * IndexedDB transaction commits the moment its queue drains, so awaiting
     * `crypto.subtle` inside one closes it. The compare and the write are what go
     * in the transaction, and they are both synchronous once the bytes exist.
     *
     * `also`: records from `sealed()`, written in the same transaction or not at all.
     */
    async write(key, value, token, also = []) {
      const blob = value === null ? null : await aead.seal(localKey, utf8Bytes(JSON.stringify(value)), slot(store, key));
      await db.swap(store, key, { expect: token, value: blob, also, unless });
      return blob;
    },

    /** A record of THIS store, sealed and not yet written, for another record's `write` to take along. */
    async sealed(key, value) {
      return { store, key, value: await aead.seal(localKey, utf8Bytes(JSON.stringify(value)), slot(store, key)) };
    },
  };
}

/**
 * The message log — §6.6's TTL and the history a chat view shows.
 *
 * Keyed `[channelHash, seq]`, where `channelHash` is §7.3's 128-bit commitment to
 * the channel root (`rootHash`) and never the root itself, and `seq` is arrival
 * order on THIS device. ⚠️ §6.7 rule 2: `sent_at` is the peer's clock and MUST NOT
 * order a history. Arrival order is the only order this device can vouch for, and
 * it is the key rather than a sorted field for the same reason.
 */
function messageLog(db, localKey, unless) {
  const key = (channelHash, seq) => [channelHash, seq];

  async function nextSeq(channelHash) {
    const rows = await db.list(MESSAGES, prefixRange([channelHash]));
    if (rows.length === 0) return 0;
    return rows[rows.length - 1][0][1] + 1;
  }

  return {
    /**
     * Append a message. `firstSeen` is §6.6's timer input and is set here.
     *
     * ⚠️⚠️ IT PICKS ITS OWN KEY, WHICH IS WHY IT USES `add` AND RETRIES. `seq` is
     * "one past the last row on disk", so two clients appending in the same instant
     * choose the same number — and `put` would let the second silently REPLACE the
     * first. That is a received message disappearing with nothing anywhere to
     * notice it: the sender was told it was delivered, the mailbox row is deleted,
     * and the only copy was overwritten by a later arrival.
     *
     * `add` refuses instead, and refusing is a complete answer here because the
     * only thing that was wrong is the number. Recomputing it and trying again
     * cannot lose anything — unlike the session record next door, where the retry
     * has to re-derive what it was about to write (see `flow/message.js`).
     */
    async append(channelHash, message) {
      for (let attempt = 0; attempt < MAX_APPEND_ATTEMPTS; attempt++) {
        const seq = await nextSeq(channelHash);
        const k = key(channelHash, seq);
        const stored = { ...message, seq };
        try {
          await db.add(MESSAGES, k, await aead.seal(localKey, utf8Bytes(JSON.stringify(stored)), slot(MESSAGES, k)), { unless });
          return stored;
        } catch (err) {
          if (!(err instanceof WriteConflict)) throw err;
        }
      }
      throw new Error(`vault: ${MAX_APPEND_ATTEMPTS} message slots in a row were taken while appending`);
    },

    /**
     * Everything held for one channel, in arrival order.
     *
     * ⚠️⚠️ IT SKIPS WHAT IT CANNOT OPEN, AND `sweep()` FOUR METHODS DOWN HAS SAID SO
     * SINCE THE FILE WAS WRITTEN (D-171). The key here is `[channelHash, seq]` and
     * `channelHash` is §7.3's commitment to the channel ROOT — which §3 gives to BOTH
     * ends of the channel. So a browser holding both ends of one pairing has two
     * identities appending into one keyspace, and this method used to open every row
     * in it under one `local_key` and throw on the first that was not ours.
     *
     * ⛔ THE HARM RAN BOTH WAYS, WHICH IS WHY IT IS NOT MERELY UNTIDY: it is `renderLog`
     * that calls this, so **neither** identity could draw the conversation — not just
     * the newcomer, but the one whose history it was.
     *
     * ⭐ A RANGE CAN HOLD BOTH, SO SKIPPING IS THE WHOLE FIX AND NOTHING MOVES. Where
     * one NAME holds one row — the session record, the closed marker — skipping cannot
     * work and the name has to carry the identity instead; see `storage/sessions.js`.
     * `append` already coped: it uses `add`, so a taken `seq` is refused and retried.
     */
    async list(channelHash) {
      const rows = await db.list(MESSAGES, prefixRange([channelHash]));
      const out = [];
      for (const [k, blob] of rows) {
        try {
          out.push(JSON.parse(utf8String(await aead.open(localKey, blob, slot(MESSAGES, k)))));
        } catch {
          // Not ours — another identity in this browser holding the other end of this
          // same channel, or a corrupted record. Showing the messages we can read is
          // the honest answer; showing none of them was not.
        }
      }
      return out;
    },

    /**
     * ⚠️⚠️ IT DELETES WHAT OPENS, NOT WHAT MATCHES THE NAME (D-171). `deleteRange`
     * removes every row under the channel prefix, and the prefix is the channel's and
     * not this identity's — so removing a conversation on one KEY silently deleted the
     * OTHER end's whole history when both ends lived in this browser. That is the same
     * fault as the ordinary ending's `db.clear` (2026-08-24), in a different method,
     * against the same rule `sweep()` states out loud.
     *
     * ⚠️ A row it cannot open is left exactly where it is. Deleting on any weaker test
     * than "it opened" is how one identity wipes another's.
     */
    async forget(channelHash) {
      for (const [k, blob] of await db.list(MESSAGES, prefixRange([channelHash]))) {
        if (await opens(localKey, MESSAGES, k, blob)) await db.delete(MESSAGES, k);
      }
    },

    /**
     * §6.6, and it is the only enforcement there is.
     *
     * ⚠️ IT RUNS WHEN THE APP RUNS. `first_seen` is inside the ciphertext, so
     * expiry needs `local_key`, so a message whose 24 hours pass while the app is
     * closed is deleted at the next unlock and not before. That is a residual to
     * state in the product's own words — "24 hours after you receive it, the next
     * time you open this" — rather than a bug to fix by putting the timestamp in
     * the clear, which would hand a locked device the shape of every conversation.
     * §6.6 already says deletion is client-enforced and best-effort.
     */
    async sweep(nowSeconds) {
      const rows = await db.list(MESSAGES, undefined);
      let deleted = 0;
      for (const [k, blob] of rows) {
        let record;
        try {
          record = JSON.parse(utf8String(await aead.open(localKey, blob, slot(MESSAGES, k))));
        } catch {
          // Not ours — another identity in this browser, or a corrupted record.
          // Both are left alone: deleting what we cannot read would let any
          // identity wipe another's history.
          continue;
        }
        if (record.firstSeen + MESSAGE_TTL_S <= nowSeconds) {
          await db.delete(MESSAGES, k);
          deleted++;
        }
      }
      return deleted;
    },
  };
}

/**
 * Everything this identity may write, over one database.
 *
 * ⚠️ `durable` and `conversation` are separate because §7.8 says so: the ordinary
 * ending clears conversation state and MUST leave §7.3.2's high-water mark, and a
 * client with no high-water mark is precisely what the roster rollback needs. The
 * split is in `db.js`; this is where a caller gets one or the other, and it is why
 * `flow/roster.js` takes two storages rather than one and refuses to invent a
 * default for the second.
 */
/**
 * Every §7.5 unlock record in this browser, read with no key at all.
 *
 * ⚠️⚠️ THIS IS THE ONE READ THAT HAPPENS BEFORE AN IDENTITY EXISTS, and it is a
 * module function rather than a vault method for exactly that reason: a launch that
 * had to open a vault first would have to know a `local_key`, which is the thing the
 * record is there to produce. The key of each row is the identity digest, so the
 * launch learns **which** identity a record belongs to without being able to read
 * anything that identity owns.
 *
 * ⚠️ It discloses nothing new to somebody holding the device. The digest is a prefix
 * of a hash of `roster_id`, which §7.3.3 already makes public to the server, and the
 * wrapped payload is useless without the authenticator.
 */
export async function unlockRecords(db) {
  return (await db.list(UNLOCK, undefined))
    .filter(([name]) => typeof name === "string" && !name.includes("."))
    .map(([scope, record]) => ({ scope, record }));
}

/**
 * Take away the "ended" marks that have done their work (PROTOCOL.md §7.5.4 rule 17). A mark is there for the tabs that
 * were open when an identity was ended. Once no tab of it is left, it would only go on saying that somebody was here.
 */
export async function sweepEnded(db, isOpenSomewhere) {
  for (const [name] of await db.list(UNLOCK, undefined)) {
    if (typeof name !== "string" || !name.startsWith(ENDED)) continue;
    if (!(await isOpenSomewhere(name.slice(ENDED.length)))) await db.delete(UNLOCK, name);
  }
}

/**
 * Remove a remembered identity whose record or list does not open (§7.5.4 rule 5). Its rows are found by the name they carry,
 * because nothing here can open them.
 *
 * ⚠️ A message is not named for its identity, only for its channel. So the messages go when nobody else has anything in this browser;
 * otherwise they stay as bytes that no key opens any more, since the only one went with the record.
 */
export async function forgetUnreadable(db, scope) {
  const plan = [];
  let others = false;
  for (const store of [CONVERSATION, DURABLE]) {
    const names = (await db.list(store, undefined)).map(([name]) => name);
    const mine = names.filter((name) => scope && String(name).includes(scope));
    others ||= mine.length < names.length;
    plan.push([store, mine]);
  }
  others ||= (await unlockRecords(db)).some((row) => row.scope !== scope);
  if (!others) plan.push([MESSAGES, (await db.list(MESSAGES, undefined)).map(([key]) => key)]);
  if (scope) plan.push([UNLOCK, [scope]]);
  // ⛔ Only the record that was asked about. Another tab may have deleted it and begun anew meanwhile, and the record there now is the only
  // thing that opens those chats (01.01.2027).
  const same = (held) => (typeof held?.record_scope === "string" ? held.record_scope : null) === scope;
  const gone = { store: UNLOCK, key: REMEMBERED, value: null, only: same };
  await db.deleteAll(plan, scope ? [gone, { store: UNLOCK, key: ENDED + scope, value: 1 }] : [gone]);
}

/**
 * `scope` is the identity's digest. With it, every write asks for the identity's "ended" mark in its own transaction and
 * is refused where there is one, and `onEnded` is told (PROTOCOL.md §7.5.4 rule 17).
 */
export function openVault({ db: plain, localKey, scope = null, onEnded = () => {} }) {
  if (!(localKey instanceof Uint8Array) || localKey.length !== 32) {
    throw new RangeError("vault: local_key must be 32 bytes — see PROTOCOL.md §7.2");
  }
  const mark = scope ? { store: UNLOCK, key: ENDED + scope } : null;
  const unless = mark;
  const telling = (write) => async (...args) => {
    try {
      return await write(...args);
    } catch (err) {
      if (err instanceof Ended) onEnded();
      throw err;
    }
  };
  const db = { ...plain, put: telling(plain.put), add: telling(plain.add), swap: telling(plain.swap) };
  /**
   * §7.8 step 3's deletion plan: which rows in `ENDING_CLEARS` open under THIS
   * `local_key`. ⚠️ A plain closure and not a method, so that neither caller
   * depends on `this` — a destructured `endSession` would otherwise throw at the
   * exact moment §7.8 has already stopped every writer.
   */
  const planEnding = async ({ forGood = false } = {}) => {
    const plan = [];
    let left = 0;
    // `forGood`: nothing can open this identity again (§7.5.4 rule 18), so what an ordinary ending leaves for the next
    // opening (§7.3.2's mark, the PIN) goes too.
    for (const store of forGood ? [...ENDING_CLEARS, DURABLE] : ENDING_CLEARS) {
      const mine = [];
      for (const [key, blob] of await db.list(store, undefined)) {
        if (await opens(localKey, store, key, blob)) mine.push(key);
        else left++;
      }
      plan.push([store, mine]);
    }
    return { plan, left };
  };

  return {
    db,
    conversation: records(db, CONVERSATION, localKey, unless),
    durable: records(db, DURABLE, localKey, unless),
    messages: messageLog(db, localKey, unless),

    /**
     * §7.5's unlock record — the one store this file does not encrypt.
     *
     * ⚠️ IT TAKES THE SCOPE RATHER THAN CLOSING OVER IT, BECAUSE THIS VAULT DOES NOT
     * KNOW ONE. `openVault` is handed `local_key` and nothing else; the identity digest
     * is computed by the caller from `roster_id`. Passing it at every call is what keeps
     * the key of the row and the identity it belongs to the same fact (D-170).
     *
     * ⚠️⚠️ NOTHING HERE VALIDATES THE RECORD. It is read on the launch path, before
     * there is any key to check it against and before there is a screen to catch a
     * throw; `flow/passkey.js`'s `decodeRecord` answers `null` for everything this
     * cannot, and that is where the judgement belongs.
     */
    unlock: {
      async read(scope) {
        return (await db.get(UNLOCK, scope)) ?? null;
      },
      async write(scope, record) {
        await db.put(UNLOCK, scope, record, { unless });
      },
      async forget(scope) {
        await db.delete(UNLOCK, scope);
      },
    },

    /** Somebody opened this identity again with its KEY or its passkey: it is not ended any more. */
    async reopen() {
      if (mark) await db.delete(mark.store, mark.key);
    },

    /** §7.5.4 rule 16: this browser stops remembering this identity. Its messages and sessions stay. */
    async forgetRemembered() {
      await db.deleteAll([], [{ store: UNLOCK, key: REMEMBERED, value: null, only: (r) => r?.record_scope === scope }]);
    },

    /**
     * §7.8 step 2, and it does NOT reach `DURABLE`.
     *
     * ⚠️⚠️ IT DELETES WHAT OPENS UNDER **THIS** `local_key`, NOT EVERYTHING IN THE
     * STORES. Until 2026-08-24 this was `db.clear(ENDING_CLEARS)`, which empties
     * whole object stores — so a browser holding two identities lost BOTH when
     * either one ended ordinarily. What the other identity loses is not
     * recoverable: its messages were acknowledged and deleted from the server the
     * moment they arrived (§5.4.1), and its cached roster and Olm pickles go with
     * them. §7.8 reserves that reach for the THOROUGH ending, which is a different
     * control with a different warning, and `clearEverything` below still has it.
     *
     * ⭐⭐ THE RULE WAS ALREADY WRITTEN DOWN IN THIS FILE, IN THE METHOD NEXT DOOR.
     * `sweep()` skips a record it cannot open and says why: *"Not ours — another
     * identity in this browser... deleting what we cannot read would let any
     * identity wipe another's history."* Exactly the rule, applied by the method
     * that runs every few minutes and not by the one that runs once and is
     * irreversible. ➡️ **A RULE STATED AT ONE CALL SITE IS NOT A RULE.** Found by
     * an outside review that had not read `sweep`.
     *
     * ⚠️ WHAT IT LEAVES BEHIND, STATED RATHER THAN HIDDEN. A record of this
     * identity's that will not decrypt — corrupted, or written under a key that is
     * gone — survives the ending. It is a row nothing can read, including this
     * client, and deleting rows on any weaker test than "it opened" is how one
     * identity wipes another's. The thorough ending removes it.
     *
     * ⚠️ AND ONE RACE, WHICH §7.8 STEP 1 IS WHAT BOUNDS. The listing and the
     * decryption happen outside the transaction, because a `crypto.subtle` call
     * inside an IndexedDB transaction closes it. A message another tab appends in
     * that window survives. Step 1 stops the things that write BEFORE this runs,
     * which is what makes the window empty rather than merely small.
     */
    planEnding,

    /**
     * ⛔⛔ THE HALF THAT NEEDS THE KEY IS `planEnding()`, AND IT MUST RUN BEFORE §7.8
     * STEP 2 ZEROES IT (D-162). Deciding which rows are ours means OPENING them, so a
     * plan built after the wipe is empty and this deletes nothing while returning a
     * shape that reads like success. `flow/ending.js` therefore prepares the plan at
     * its step 2a and hands it here.
     *
     * ⚠️ The argument is optional so that a caller with a live key can still say
     * `endSession()` and mean both halves — `test/storage.mjs` does, and so does any
     * path that is not §7.8's ordered ending. It is NOT a fallback for the ordered
     * one: called there without a plan it would build an empty one and say nothing
     * was wrong. `deleted: 0` with `left` counting every row is what that looks like.
     *
     * ⚠️ WHAT OPENS THE IDENTITY GOES IN THE SAME TRANSACTION (§7.5.4 rule 17): the passkey's row BY NAME, because
     * nothing in `UNLOCK` opens under `local_key`, and the remembered record where it is this identity's. The passkey
     * itself stays in the person's account, where no page can remove it (`copy.quick.offKeeps`). The mark is written with
     * them, so a tab that wakes up late can put none of it back.
     */
    async endSession(prepared) {
      const { plan, left } = prepared ?? (await planEnding());
      if (scope) {
        await db.deleteAll([...plan, [UNLOCK, [scope]]], [
          { store: UNLOCK, key: REMEMBERED, value: null, only: (r) => r?.record_scope === scope },
          { ...mark, value: 1 },
        ]);
      } else await db.deleteAll(plan);
      return { deleted: plan.reduce((n, [, keys]) => n + keys.length, 0), left };
    },

    /**
     * §7.8 step 5's reach, as a method rather than as a header, for the ending
     * page that has no server. It takes the high-water mark with it, which the
     * control MUST warn about — see §7.3.2 rule 4.
     */
    async clearEverything() {
      await db.clear(STORES, mark ? [{ ...mark, value: 1 }] : []);
    },
  };
}

/**
 * `records`' interface over nothing: for a flow that must leave no trace in this browser (§7.3.1a, typed at the front page).
 *
 * ⛔ IT STANDS HERE AND NOT WHERE IT IS USED. The app had its own copy with `get`, `set` and `delete`; when D-170 gave `records` its
 * `attempt` on 27.08.2026 the copy did not follow, and "Delete all my chats" stopped at an error for four months without deleting
 * anything. `test/elsewhere.mjs` runs that deletion over THIS object.
 */
export function throwawayRecords() {
  const m = new Map();
  return {
    async get(key) {
      return m.has(key) ? m.get(key) : null;
    },
    async attempt(key) {
      const found = m.has(key);
      return { found, ours: found, value: found ? m.get(key) : null, token: null };
    },
    async set(key, value) {
      m.set(key, value);
    },
    async delete(key) {
      m.delete(key);
    },
  };
}

/**
 * Ghost mode's store — §7.6, and the rule is the whole of it: the root, the role,
 * the generation and ALL Olm session state live in `sessionStorage` and NOWHERE
 * ELSE. No IndexedDB, no `localStorage`, no Cache Storage, no cookie.
 *
 * ⚠️ IT IS NOT ENCRYPTED AND MUST NOT PRETEND TO BE. There is no `K_master` in
 * Ghost mode and therefore no `local_key`; a key generated here would live in the
 * same `sessionStorage` as the thing it protects. What protects Ghost state is
 * that it is measured not to survive process death on either platform tested
 * (§7.6), not that it is unreadable while it is there.
 *
 * ⚠️ §7.7 says avoid `String` on secret paths and `sessionStorage` stores only
 * strings. §7.6 records that tension rather than resolving it, and so does this.
 */
export const GHOST_PREFIX = "lpm.ghost.";

export function ghostStore(sessionStorage, prefix = GHOST_PREFIX) {
  const raw = (key) => {
    const v = sessionStorage.getItem(prefix + key);
    return v === undefined ? null : v;
  };
  return {
    async get(key) {
      const v = raw(key);
      return v === null ? null : JSON.parse(v);
    },
    async set(key, value) {
      sessionStorage.setItem(prefix + key, JSON.stringify(value));
    },
    async delete(key) {
      sessionStorage.removeItem(prefix + key);
    },

    /**
     * ⚠️⚠️ THE COMPARE-AND-SWAP IS HONEST HERE AND CANNOT HELP HERE, and the
     * difference is the one thing worth knowing about Ghost mode and tabs.
     * `sessionStorage` is per-tab, so two Ghost tabs never contend — but a
     * DUPLICATED tab is handed a COPY of it, and a copy is not a conflict: both
     * documents then hold the same Olm session, advance it independently, and
     * neither write ever meets the other's. That is key reuse with no shared record
     * anywhere to detect it, and nothing in this file can see it.
     *
     * What can see it is `flow/tabs.js`: the two documents are same-origin, so the
     * second one finds the first holding the writer claim and stands down. That is
     * the only defence, it needs Web Locks, and where Web Locks is absent this case
     * is undetectable — stated in PROTOCOL.md §7.6 rather than hidden here.
     */
    async read(key) {
      const v = raw(key);
      return { value: v === null ? null : JSON.parse(v), token: v };
    },
    async write(key, value, token) {
      const held = raw(key);
      if (held !== (token ?? null)) throw new WriteConflict("ghost: the record changed under this write");
      const next = JSON.stringify(value);
      sessionStorage.setItem(prefix + key, next);
      return next;
    },
  };
}
