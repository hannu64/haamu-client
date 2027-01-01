// PROTOCOL.md §7.5.4 rules 1 to 6 and 16 to 18: the record that lets this browser open an identity by itself, and its ending.
//
// Three things would be bad enough to lose somebody's chats, and each has its section here: an identity made where one
// may already be, a second one made beside the first, and a record or a chat put back by a tab that slept through the ending.
//
// The record layer is the real one over `storage/db.js`'s Map, as in `locallist.mjs`. What only a real IndexedDB can
// show, that a CryptoKey survives being stored and that two tabs cannot both write, is in `probe-remembered-browser.mjs`.

import { readFileSync } from "node:fs";
import { b64uEncode } from "../src/crypto/b64u.js";
import { randomBytes } from "../src/crypto/random.js";
import { ApiError, NetworkError } from "../src/net/api.js";
import * as dbs from "../src/storage/db.js";
import * as vaults from "../src/storage/vault.js";
import * as passphrase from "../src/protocol/passphrase.js";
import * as rosterFlow from "../src/flow/roster.js";
import * as tabsFlow from "../src/flow/tabs.js";
import * as remembered from "../src/flow/remembered.js";
import { insideAnotherApp } from "../src/ui/inapp.js";
import { check, equal, section, done } from "./harness.mjs";

const PHRASE = "one two three four five six seven eight";
const root = (n) => new Uint8Array(32).fill(n);
const reasonOf = async (work) => {
  try {
    await work();
    return "(it went through)";
  } catch (err) {
    return err.reason ?? `${err.name}: ${err.message}`;
  }
};
const silent = { async signed() { throw new Error("the server was asked"); }, async powChallenge() { throw new Error("the server was asked"); } };

/** One identity, not yet anywhere. `tab(db)` is a client of it in that browser. */
async function identity(api = silent) {
  const master = randomBytes(32);
  const keys = await passphrase.deriveRosterKeys(master.slice());
  const scope = await vaults.identityDigest(keys.rosterId);
  const tab = (db) => {
    let ended = 0;
    const vault = vaults.openVault({ db, localKey: keys.localKey, scope, onEnded: () => ended++ });
    const roster = rosterFlow.openRoster({ api, keys, storage: vault.conversation, durable: vault.durable });
    return { vault, roster, told: () => ended };
  };
  const record = await remembered.make({ scope, master, phrase: PHRASE });
  const start = async (db) => {
    const t = tab(db);
    await t.roster.createLocal({ also: [remembered.first(record)] });
    return t;
  };
  return { master, keys, scope, tab, record, start };
}
const rowsOf = async (db) => (await Promise.all(dbs.STORES.map(async (s) => (await db.list(s, undefined)).map(([k]) => `${s}:${k}`)))).flat();

// ============================================================================

section("§7.5.4 — the record: what it holds, and what it does not open");

{
  const me = await identity();
  const got = await remembered.open(me.record);
  equal("it opens to the identity that made it", `${got.state} ${got.scope === me.scope} ${got.unsaved}`, "opens true true");
  equal("with the same K_master", got.master, me.master);
  equal("and the words, until they are saved", await remembered.words(me.record), PHRASE);
  equal("⛔ a script cannot read the key's bytes", `${me.record.device_key.extractable} ${/not extractable/.test(await reasonOf(() => crypto.subtle.exportKey("raw", me.record.device_key)))}`, "false true");
  check("⛔ neither the words nor the master lie in it as they are", !JSON.stringify(Object.values(me.record).filter((v) => v instanceof Uint8Array).map((v) => [...v])).includes(JSON.stringify([...me.master]).slice(1, -1)));

  const { words, ...saved } = me.record;
  const after = await remembered.open(saved);
  equal("once saved it opens the same, and has no words", `${after.state} ${after.unsaved} ${await remembered.words(saved)}`, "opens false null");

  const other = await identity();
  const state = async (r) => (await remembered.open(r)).state;
  equal("nothing there is the first of the four answers", `${await state(null)} ${await state(undefined)}`, "none none");
  equal("⛔ one identity's record under another's name does not open", await state({ ...me.record, record_scope: other.scope }), "broken");
  // 32 letters, as long as a K_master: otherwise the length alone would refuse it, and the field's own name would be proved by nothing.
  const alike = await remembered.make({ scope: me.scope, master: me.master, phrase: "x".repeat(32) });
  equal("⛔ nor the words where the master belongs", await state({ ...alike, master: alike.words }), "broken");
  equal("nor with another key, a later version, another kind, or damage", (await Promise.all([
    { ...me.record, device_key: other.record.device_key }, { ...me.record, v: 2 }, { ...me.record, kind: "else" }, { ...me.record, master: me.record.master.map((b, i) => (i === 20 ? b ^ 1 : b)) }, {}, "text",
  ].map(state))).join(" "), "broken broken broken broken broken broken");
  equal("a broken one still says that the words were not saved, because the way out depends on it", String((await remembered.open({ ...me.record, v: 2 })).unsaved), "true");
}

section("rule 5 — four answers, and only the first may make an identity");

{
  const me = await identity();
  const db = dbs.memoryDatabase();
  let closed = 0;
  const openDb = async () => ({ ...db, close: () => closed++ });
  const state = async (o) => (await remembered.look({ withinMs: 30, ...o })).state;
  equal("no database at all: a first visit", await state({ openDb: async () => { throw Object.assign(new Error("none"), { reason: dbs.NO_DATABASE }); } }), "none");
  equal("a database without a record: a first visit too", await state({ openDb }), "none");
  await me.start(db);
  const got = await remembered.look({ openDb });
  equal("a record that opens", `${got.state} ${got.scope === me.scope}`, "opens true");
  equal("the database is let go of every time", closed, 2);
  await db.put(dbs.UNLOCK, vaults.REMEMBERED, { v: 9 });
  equal("a record that does not open", await state({ openDb }), "broken");
  equal("⛔ a store that throws is not a first visit", await state({ openDb: async () => { throw new Error("UnknownError"); } }), "silent");
  equal("⛔ nor is one that reads nothing back but an error", await state({ openDb: async () => ({ ...db, get: async () => { throw new Error("no"); }, close() {} }) }), "silent");
  equal("⛔ nor one that never answers, and it does not hold the page up", await state({ openDb: () => new Promise(() => {}) }), "silent");

  await db.put(dbs.UNLOCK, vaults.REMEMBERED, me.record);
  let late = null;
  const slow = { ...db, close() {}, get: async (...a) => { await new Promise((r) => setTimeout(r, 40)); return db.get(...a); } };
  const real = crypto.subtle.decrypt.bind(crypto.subtle);
  crypto.subtle.decrypt = async (...a) => (late = await real(...a));
  equal("an answer after the time is no answer", await state({ openDb: async () => slow, withinMs: 10 }), "silent");
  await new Promise((r) => setTimeout(r, 80));
  crypto.subtle.decrypt = real;
  equal("and the K_master that came with it is not left lying", new Uint8Array(late), new Uint8Array(32));
}

section("rule 6 — a trial before the first identity");

{
  const db = dbs.memoryDatabase();
  equal("a store that keeps what it is given passes", String(await remembered.trial(db)), "true");
  equal("and nothing of the trial stays", (await rowsOf(db)).length, 0);
  const bad = {
    "cannot take a CryptoKey": { ...db, put: async () => { throw new DOMException("could not be cloned", "DataCloneError"); } },
    "keeps nothing": { ...db, put: async () => {} },
    "gives something else back": { ...db, get: async () => ({ v: 1 }) },
    "cannot be read": { ...db, get: async () => { throw new Error("no"); } },
  };
  for (const [what, store] of Object.entries(bad)) equal(`⛔ one that ${what} does not`, String(await remembered.trial(store)), "false");
}

section("rule 4 — one browser, one identity");

{
  const db = dbs.memoryDatabase();
  const [a, b] = [await identity(), await identity()];
  const tabA = await a.start(db);
  await tabA.roster.addChannel({ root: root(1), name: "Anna", role: "I" });
  equal("⛔ a second one is refused by the store itself", await reasonOf(() => b.start(db)), "identity_exists");
  equal("and leaves no list of its own that nothing could open", (await rowsOf(db)).filter((r) => r.includes(b.scope)).length, 0);
  const got = await remembered.look({ openDb: async () => ({ ...db, close() {} }) });
  equal("the first one is still the one", String(got.scope === a.scope), "true");
  const again = a.tab(db);
  await again.roster.load();
  equal("with its chats", again.roster.channels().map((c) => c.name).join(" "), "Anna");

  const both = dbs.memoryDatabase();
  const race = await Promise.allSettled([a.start(both), b.start(both)]);
  equal("two tabs that start at the same moment: one goes through", race.map((r) => r.status).sort().join(" "), "fulfilled rejected");
  equal("and there are exactly its list and its record", (await rowsOf(both)).length, 2);
  equal("where the list cannot be stored there is no record either", await (async () => {
    const full = dbs.memoryDatabase();
    const t = a.tab({ ...full, swap: async () => { throw new DOMException("full", "QuotaExceededError"); } });
    const why = await reasonOf(() => t.roster.createLocal({ also: [remembered.first(a.record)] }));
    return `${why} ${(await rowsOf(full)).length}`;
  })(), "list_not_stored 0");
}

section("rules 17 and 18 — the ending takes everything at once, and nothing comes back");

{
  const db = dbs.memoryDatabase();
  const [me, typed] = [await identity(), await identity()];
  const awake = await me.start(db);
  await awake.roster.addChannel({ root: root(1), name: "Anna", role: "I" });
  await awake.vault.messages.append("hash", { text: "hello", firstSeen: 1 });
  await awake.vault.durable.set("pin", { v: 1 });
  const other = typed.tab(db);
  await other.vault.conversation.set("theirs", { kept: true });
  await other.vault.unlock.write(typed.scope, { v: 1, id: "AQ", blob: "Ag" });

  const asleep = me.tab(db); // a tab the ending could not reach: it wakes up afterwards
  await asleep.roster.load();
  const token = (await asleep.vault.conversation.read("session")).token;

  await awake.vault.endSession(await awake.vault.planEnding({ forGood: true }));
  equal("nothing of the identity is left but the mark", (await rowsOf(db)).filter((r) => !r.includes("theirs") && !r.endsWith(`:${typed.scope}`)).join(" "), `unlock:ended.${me.scope}`);
  equal("⛔ the other identity of this browser is untouched", `${(await other.vault.conversation.get("theirs")).kept} ${(await vaults.unlockRecords(db)).map((r) => r.scope === typed.scope)}`, "true true");
  equal("the next visit is a first visit", (await remembered.look({ openDb: async () => ({ ...db, close() {} }) })).state, "none");

  const writes = {
    "a message": () => asleep.vault.messages.append("hash", { text: "late", firstSeen: 1 }),
    "a session, by compare": () => asleep.vault.conversation.write("session", { s: 1 }, token),
    "a pairing": () => asleep.vault.conversation.set("pairing", { l: 1 }),
    "the PIN": () => asleep.vault.durable.set("pin", { v: 1 }),
    "a passkey's record": () => asleep.vault.unlock.write(me.scope, { v: 1 }),
    "the remembered record": () => me.start(db),
  };
  for (const [what, write] of Object.entries(writes)) check(`⛔ a tab that wakes up cannot write ${what}`, ["identity_ended", "list_not_stored"].includes(await reasonOf(write)), await reasonOf(write));
  equal("and still there is only the mark", (await rowsOf(db)).filter((r) => r.includes(me.scope)).join(" "), `unlock:ended.${me.scope}`);
  equal("a change to its list says that the chats were deleted", await reasonOf(() => asleep.roster.addChannel({ root: root(2), name: "Bo", role: "I" })), "list_gone");
  check("the app is told, so it can stop", asleep.told() > 0, String(asleep.told()));

  const census = { name: tabsFlow.censusName(me.scope) };
  const open = (locks) => tabsFlow.anyClientIsOpen(me.scope, { locks });
  equal("a tab of it counts, whether it delivers or waits, and another identity's does not", (await Promise.all([
    { query: async () => ({ held: [census] }) }, { query: async () => ({ pending: [census] }) }, { query: async () => ({ held: [{ name: tabsFlow.censusName("other") }], pending: [] }) },
  ].map(open))).join(" "), "true true false");
  equal("⛔ a browser that cannot say counts as an open tab, so the mark stays", `${await open(null)} ${await open({})}`, "true true");
  await vaults.sweepEnded(db, async (scope) => scope === me.scope);
  equal("while a tab of it is open, the mark stays", (await rowsOf(db)).filter((r) => r.includes("ended.")).length, 1);
  await vaults.sweepEnded(db, async () => false);
  equal("and goes when none is, so nothing says that anybody was here", (await rowsOf(db)).filter((r) => r.includes(me.scope)).length, 0);
}

{
  const db = dbs.memoryDatabase();
  const me = await identity();
  const t = me.tab(db);
  await t.vault.conversation.set("row", 1);
  await t.vault.durable.set("hwm", 4);
  await t.vault.endSession(await t.vault.planEnding());
  equal("an ordinary ending leaves §7.3.2's mark, as ever", await t.vault.durable.get("hwm"), 4);
  equal("and refuses every write until the KEY is typed again", await reasonOf(() => t.vault.conversation.set("row", 2)), "identity_ended");
  const back = me.tab(db);
  await back.vault.reopen();
  await back.vault.conversation.set("row", 3);
  equal("after which it writes as before", await back.vault.conversation.get("row"), 3);
  await back.vault.clearEverything();
  equal("the thorough ending leaves the mark and nothing else", (await rowsOf(db)).join(" "), `unlock:ended.${me.scope}`);
}

{
  const db = dbs.memoryDatabase();
  const [me, other] = [await identity(), await identity()];
  const t = await me.start(db);
  await other.tab(db).vault.forgetRemembered();
  equal("⛔ another identity cannot make this browser forget it (rule 16)", await remembered.scopeIn(db), me.scope);
  await other.tab(db).vault.endSession();
  equal("⛔ nor by ending itself", await remembered.scopeIn(db), me.scope);
  await t.roster.addChannel({ root: root(1), name: "Anna", role: "I" });
  await t.vault.forgetRemembered();
  equal("it can itself: the record goes and the chats stay", `${await remembered.scopeIn(db)} ${(await (async () => { const n = me.tab(db); await n.roster.load(); return n.roster.channels().length; })())}`, "null 1");
}

section("rule 18 — an ending while a save is under way asks the server to delete the list");

{
  const run = async (answer, begin = true) => {
    const asked = [];
    const api = {
      async signed(method) {
        asked.push(method);
        if (method === "DELETE") return answer();
        throw new NetworkError("nothing answered");
      },
    };
    const me = await identity(api);
    const t = await me.start(dbs.memoryDatabase());
    if (begin) await t.roster.promote().catch(() => {});
    asked.length = 0;
    return `${await reasonOf(() => t.roster.withdraw())} | ${asked.join(" ")}`;
  };
  equal("the server had it", await run(() => ({})), "(it went through) | DELETE");
  equal("it never arrived there", await run(() => { throw new ApiError(404, "not_found"); }), "(it went through) | DELETE");
  equal("⛔ no answer is said, not swallowed", await run(() => { throw new NetworkError("nothing answered"); }), "offline | DELETE");
  equal("⛔ no save had begun: the server is asked nothing (rule 7)", await run(() => ({}), false), "(it went through) | ");

  const asked = [];
  const me = await identity({ signed: async (method) => void asked.push(method) });
  const db = dbs.memoryDatabase();
  const t = await me.start(db);
  for (const [k] of await db.list(dbs.CONVERSATION, undefined)) if (String(k).endsWith(".local")) await db.delete(dbs.CONVERSATION, k);
  await t.roster.withdraw();
  equal("⛔ the local list is gone, so it has just been saved: the server is asked to delete it", asked.join(" "), "DELETE");
}

section("rule 5 — a record that does not open can be deleted, and takes nobody else with it");

{
  const { CONVERSATION, DURABLE, MESSAGES, UNLOCK } = dbs;
  const fill = async (db, who, channel) => {
    const t = await who.start(db);
    await t.vault.durable.set("x." + who.scope, { n: 1 });
    await db.put(MESSAGES, [channel, 1], new Uint8Array([1]));
    return t;
  };
  const alone = dbs.memoryDatabase();
  const me = await identity();
  await fill(alone, me, "mine");
  await vaults.forgetUnreadable(alone, me.scope);
  equal("alone in this browser: everything of it is gone but the ended mark", (await rowsOf(alone)).join(" "), `${UNLOCK}:${vaults.ENDED}${me.scope}`);

  const shared = dbs.memoryDatabase();
  const friend = await identity();
  const ft = friend.tab(shared);
  await fill(shared, me, "mine");
  await shared.put(UNLOCK, friend.scope, { scope: friend.scope });
  await ft.vault.durable.set("x." + friend.scope, { n: 2 });
  await shared.put(MESSAGES, ["theirs", 1], new Uint8Array([2]));
  await vaults.forgetUnreadable(shared, me.scope);
  const left = await rowsOf(shared);
  check("⛔⛔ somebody else's records stay, and all messages with them, because nothing says whose they are", left.includes(`${UNLOCK}:${friend.scope}`) && left.filter((r) => r.startsWith(MESSAGES)).length === 2 && left.some((r) => r.startsWith(DURABLE) && r.includes(friend.scope)), left.join(" "));
  check("and mine are gone", !left.some((r) => r.includes(me.scope) && !r.includes(vaults.ENDED)) && !left.includes(`${UNLOCK}:${vaults.REMEMBERED}`) && !left.some((r) => r.startsWith(CONVERSATION)), left.join(" "));
}

section("the friend's page inside another app — a guess that may miss and may not cry wolf");

{
  const inside = {
    "Instagram, iPhone": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 355.0.0.31.102",
    "Facebook, Android": "Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.63.82;]",
    "an app with no name, iPhone": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
    "an app with no name, Android": "Mozilla/5.0 (Linux; Android 13; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/129.0.0.0 Mobile Safari/537.36",
  };
  const browsers = {
    "Chrome, Android": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    "Samsung Internet": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36",
    "Safari, iPhone": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    "Chrome, iPhone": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
    "Firefox, Android": "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
    "Firefox, computer": "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
    "Safari, Mac": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
    "Edge": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  };
  const said = (list) => Object.entries(list).filter(([, userAgent]) => insideAnotherApp({ userAgent })).map(([name]) => name).join(", ");
  equal("four pages inside an app are seen", said(inside), Object.keys(inside).join(", "));
  equal("⛔⛔ and no ordinary browser is taken for one", said(browsers), "");
  equal("nor haamu on an iPhone's home screen, nor a browser that says nothing", `${insideAnotherApp({ userAgent: inside["an app with no name, iPhone"], standalone: true })} ${insideAnotherApp({})}`, "false false");
}

section("rules 9, 11 and 12 — the words are read from the store, two are asked for, and the save takes them out");

{
  const me = await identity();
  const other = await identity();
  const db = dbs.memoryDatabase();
  equal("a browser that holds nothing has no words to show", `${await remembered.wordsHeld(db, me.scope)} ${(await remembered.withoutWords(db, me.scope)).length}`, "null 0");
  await me.start(db);
  equal("the words of the identity that is open", await remembered.wordsHeld(db, me.scope), PHRASE);
  equal("⛔ and never another identity's", `${await remembered.wordsHeld(db, other.scope)} ${(await remembered.withoutWords(db, other.scope)).length}`, "null 0");

  const [write] = await remembered.withoutWords(db, me.scope);
  const after = await remembered.open(write.value);
  equal("what the save writes opens the chats as before, and has no words in it", `${after.state} ${after.unsaved} ${"words" in write.value} ${await remembered.words(write.value)}`, "opens false false null");
  equal("nothing else in the record has changed", Object.keys(me.record).filter((k) => write.value[k] !== me.record[k]).join(" "), "words");
  equal("⛔ it is written over this identity's record alone, and never where there is none", `${write.only(me.record)} ${write.only(other.record)} ${write.only(null)} ${write.only(undefined)}`, "true false false false");
  await db.put(dbs.UNLOCK, vaults.REMEMBERED, write.value);
  equal("after it there are no words to show", String(await remembered.wordsHeld(db, me.scope)), "null");

  const seen = new Set();
  let wrong = 0;
  for (let a = 0; a < 8; a++) {
    for (let b = 0; b < 7; b++) {
      const picks = [a, b];
      const two = remembered.twoOf(8, (n) => { if (picks[0] >= n) wrong++; return picks.shift(); });
      if (!(two[0] >= 0 && two[0] < two[1] && two[1] < 8)) wrong++;
      seen.add(two.join());
    }
  }
  equal("two different words, in order, whatever the dice say", wrong, 0);
  equal("⭐ and every pair of the eight can come", seen.size, 28);
  check("another pair each time", new Set(Array.from({ length: 60 }, () => remembered.twoOf(8).join())).size > 5);
}

section("rule 2 — what the code may not claim");

{
  const src = readFileSync(new URL("../src/flow/remembered.js", import.meta.url), "utf8");
  check("the module says that the key is no defence", /IS NO DEFENCE AGAINST ANYBODY WHO CAN USE THIS BROWSER/.test(src));
  check("and only one name exists for the record", /key: REMEMBERED/.test(src) && !/key: (?!REMEMBERED)/.test(src) && !b64uEncode(randomBytes(16)).includes("."));
}

done();
