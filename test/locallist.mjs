// PROTOCOL.md §7.5.4 rules 7 and 8 — the list of chats before the person saves the eight words.
//
// Until then this browser holds the only copy, the server is neither given the list nor asked for it, and every
// tab of the browser may change it. So two questions matter, and both are about what is NOT there afterwards: was the
// server ever spoken to, and did any change get lost.
//
// ⚠️ THE RECORD LAYER IS THE REAL ONE (`storage/vault.js`, with its encryption and its compare-and-swap) over the
// Map that `storage/db.js` ships. A fake of the store would agree with the code about the one thing under test.

import { b64uDecode, b64uEncode } from "../src/crypto/b64u.js";
import { randomBytes } from "../src/crypto/random.js";
import { utf8String } from "../src/crypto/bytes.js";
import { ApiError } from "../src/net/api.js";
import * as dbs from "../src/storage/db.js";
import * as vaults from "../src/storage/vault.js";
import * as passphrase from "../src/protocol/passphrase.js";
import * as rosters from "../src/protocol/roster.js";
import * as rosterFlow from "../src/flow/roster.js";
import { check, equal, section, done } from "./harness.mjs";

const root = (n) => new Uint8Array(32).fill(n);
const names = (roster) => roster.channels().map((c) => c.name).sort().join(" ");
const reasonOf = async (work) => {
  try {
    await work();
    return "(it went through)";
  } catch (err) {
    return `${err.name}:${err.reason}`;
  }
};

/** A server that counts every request, and answers as one that has never heard of this identity. */
function silentServer() {
  const asked = [];
  return {
    asked,
    api: {
      async signed(method) {
        asked.push(method);
        throw new ApiError(404, "not_found");
      },
      async powChallenge() {
        asked.push("POW");
        return { challenge: "", bits: 0 };
      },
    },
  };
}

/** One browser: one database, one identity, one server that must stay silent. Each `tab()` is a client of its own. */
async function browser() {
  const keys = await passphrase.deriveRosterKeys(randomBytes(32));
  const db = dbs.memoryDatabase();
  const server = silentServer();
  const name = `lpm.roster.${await vaults.identityDigest(keys.rosterId)}`;
  const tab = ({ before = null, now } = {}) => {
    const vault = vaults.openVault({ db, localKey: keys.localKey });
    const gone = [];
    const storage = { ...vault.conversation };
    // `before` runs between the read and the write, which is where tabs meet.
    if (before) storage.write = async (...a) => (await before(), vault.conversation.write(...a));
    const roster = rosterFlow.openRoster({
      api: server.api, keys, storage, durable: vault.durable,
      ...(now ? { unixSeconds: now } : {}),
      onDisappeared: async (change) => void gone.push(change),
    });
    return { roster, vault, gone };
  };
  const rows = async (store) => (await db.list(store, undefined)).map(([k]) => String(k).replace(name, "«this identity»")).sort().join(" ");
  return { keys, db, server, tab, rows, name };
}

// ============================================================================

section("§7.5.4 rule 7 — the list is in this browser and nowhere else");

{
  const b = await browser();
  const a = b.tab();
  await a.roster.createLocal();
  equal("a new list answers for itself", a.roster.authority, rosterFlow.LOCAL);

  // Everything the app can ask of a list, one after the other.
  const r = root(1);
  await a.roster.addChannel({ root: r, name: "one", role: "I", linkMemo: root(9).slice(0, 16) });
  await a.roster.renameChannel(r, "uno");
  await a.roster.setVerified(r);
  await a.roster.setTripwire(r);
  await a.roster.setGeneration(r, 4);
  await a.roster.rememberInvite(root(8).slice(0, 16));
  const known = await a.roster.recogniseLink(root(9).slice(0, 16));
  const invite = await a.roster.recogniseLink(root(8).slice(0, 16));
  const unknown = await a.roster.recogniseLink(root(7).slice(0, 16));
  await a.roster.check();
  await a.roster.check(); // once an hour is a rule about the server, and the server is not asked
  const held = a.roster.channels()[0];
  equal("every change is in the list", `${held.name} ${held.verified} ${held.tripwire} ${held.generation}`, "uno true true 4");
  equal("a link of its own is recognised, and a strange one is not", `${known?.kind} ${invite?.kind} ${unknown}`, "channel invite null");

  // A new document in the same browser: the app was closed and opened again.
  const again = b.tab();
  await again.roster.load({ network: true, reason: rosterFlow.SETUP });
  equal("it is still there after a restart, and `network: true` does not reach past it", names(again.roster), "uno");
  equal("and the restarted client knows who answers for it", again.roster.authority, rosterFlow.LOCAL);

  await again.roster.removeChannel(r);
  await again.roster.addChannel({ root: root(2), name: "two", role: "J" });
  await again.roster.purgeEverything();
  equal("removing one and removing all leave their tombstones", `${again.roster.channels().length} ${again.roster.roster.tombstones.length}`, "0 2");

  equal("⛔⛔ and in all of that the server was not spoken to once", b.server.asked.join(" "), "");
  equal("⚠️ which this counter would have seen", await (async () => {
    const other = await browser();
    await reasonOf(() => other.tab().roster.load({ network: true }));
    return other.server.asked.join(" ");
  })(), "GET");

  // §7.3.2's marks are about a server's list. One written here would be compared with the server's numbers after the save.
  equal("one record, and no mark of the server's kind beside it", `[${await b.rows(dbs.CONVERSATION)}] [${await b.rows(dbs.DURABLE)}]`,
    "[«this identity».local] []");
}

{
  // The record is no more telling than the cached copy of a server's list, which is padded.
  const b = await browser();
  const a = b.tab();
  await a.roster.createLocal();
  const empty = (await b.db.get(dbs.CONVERSATION, `${b.name}.local`)).length;
  for (let n = 1; n <= 5; n++) await a.roster.addChannel({ root: root(n), name: `friend-${n}`, role: "I" });
  const raw = await b.db.get(dbs.CONVERSATION, `${b.name}.local`);
  equal("its size on disk does not say how many chats there are", raw.length, empty);
  check("and nothing of it can be read there", !Buffer.from(raw).includes("friend-1") && !Buffer.from(raw).includes(b64uEncode(root(1))), `${raw.length} bytes`);
}

{
  const b = await browser();
  const a = b.tab();
  await a.roster.createLocal();
  await a.roster.addChannel({ root: root(1), name: "one", role: "I" });
  equal("⛔ starting again does not replace the list that is here", await reasonOf(() => b.tab().roster.createLocal()), "RosterFailure:identity_exists");
  const look = b.tab();
  await look.roster.load();
  equal("and it is untouched", names(look.roster), "one");

  equal("⛔⛔ an EMPTY list is never sent to the server in its place, not by this tab", await reasonOf(() => a.roster.create()), "RosterFailure:identity_exists");
  equal("nor by one that has not opened it yet", await reasonOf(() => b.tab().roster.create()), "RosterFailure:identity_exists");
  await b.db.delete(dbs.CONVERSATION, `${b.name}.local`); // the record is gone, and this tab does not know it
  equal("⚠️ and a tab with a local list has no way to the server at all", await reasonOf(() => a.roster.create()), "RosterFailure:access_rule");
  equal("none of the three was heard there", b.server.asked.length, 0);

  const c = await browser();
  await c.tab().vault.conversation.set(`${c.name}.blob`, { blob: "AAAA", outer: 3 });
  equal("⛔ nor the copy of a list that the server holds", await reasonOf(() => c.tab().roster.createLocal()), "RosterFailure:identity_exists");
}

{
  const b = await browser();
  const a = b.tab();
  await a.roster.createLocal();
  // §7.3's ceiling holds here too, or the save would find a list that the server cannot take.
  const full = await reasonOf(async () => {
    for (let n = 0; n < 6; n++) await a.roster.addChannel({ root: root(n + 1), name: "x".repeat(15000), role: "I" });
  });
  equal("a list that the server could not take is refused here already", full, "RosterFailure:roster_full");
  equal("and the refused chat is not in it", a.roster.channels().length, 4);
}

// ============================================================================

section("§7.5.4 rule 8 — two tabs, and no change is lost");

{
  // The other tab writes in the exact moment between this tab's read and its write.
  const b = await browser();
  const first = b.tab();
  await first.roster.createLocal();
  const other = b.tab();
  await other.roster.load();
  let meet = 1;
  const slow = b.tab({ before: async () => { if (meet-- > 0) await other.roster.addChannel({ root: root(2), name: "theirs", role: "J" }); } });
  await slow.roster.load();
  await slow.roster.addChannel({ root: root(1), name: "mine", role: "I" });
  equal("⭐⭐ the change that came second is made to the newer list", names(slow.roster), "mine theirs");
  await other.roster.load();
  equal("and the other tab reads the same list", names(other.roster), "mine theirs");
  equal("with one number for each change", other.roster.roster.version, 3);
  equal("and nothing is announced about another device or a server", other.roster.takeWarnings().length + slow.roster.takeWarnings().length, 0);
}

{
  // A tab that has not looked for a while. Its own copy is old; the change must land in the list on disk.
  const b = await browser();
  const awake = b.tab();
  await awake.roster.createLocal();
  await awake.roster.addChannel({ root: root(1), name: "one", role: "I" });
  const asleep = b.tab();
  await asleep.roster.load();
  await awake.roster.addChannel({ root: root(2), name: "two", role: "I" });
  await awake.roster.removeChannel(root(1));
  await asleep.roster.addChannel({ root: root(3), name: "three", role: "J" });
  equal("⛔⛔ a tab that wakes up late does not bring back a deleted chat", names(asleep.roster), "three two");
  equal("and it is told which one went, before it takes the list", asleep.gone.map((g) => `${g.kind}:${g.removed.map((c) => c.name)}`).join(), "deletion:one");
  equal("the tab that deleted it is not told about its own act", awake.gone.length, 0);
}

{
  // Twelve changes at once, from three tabs, in whatever order they come.
  const b = await browser();
  await b.tab().roster.createLocal();
  const tabs = [b.tab(), b.tab(), b.tab()];
  for (const t of tabs) await t.roster.load();
  await Promise.all(Array.from({ length: 12 }, (_, n) => tabs[n % 3].roster.addChannel({ root: root(n + 1), name: `c${n}`, role: "I" })));
  const look = b.tab();
  await look.roster.load();
  equal("⭐⭐ twelve changes at once from three tabs: twelve chats", look.roster.channels().length, 12);
  equal("and thirteen versions, one after the other", look.roster.roster.version, 13);
  for (const t of tabs) await t.roster.load();
  equal("each tab ends with the same list", new Set(tabs.map((t) => names(t.roster))).size, 1);
  equal("and none of them thinks that a chat disappeared", tabs.map((t) => t.gone.length + t.roster.takeWarnings().length).join(), "0,0,0");
}

{
  const b = await browser();
  const a = b.tab();
  await a.roster.createLocal();
  await a.roster.addChannel({ root: root(1), name: "one", role: "I" });
  // Two answers in the wrong order: the read began first and is ready last.
  let release;
  const late = new Promise((r) => (release = r));
  const open = a.vault.conversation.attempt;
  const slowTab = b.tab();
  await slowTab.roster.load();
  const storage = { ...b.tab().vault.conversation };
  let hold = false;
  storage.attempt = async (k) => { const got = await open(k); if (hold && k.endsWith(".local")) { hold = false; await late; } return got; };
  const c = rosterFlow.openRoster({ api: b.server.api, keys: b.keys, storage, durable: a.vault.durable, onDisappeared: async (x) => void slowTab.gone.push(x) });
  await c.load();
  hold = true;
  const reading = c.load();
  await new Promise((r) => setTimeout(r, 5));
  await c.addChannel({ root: root(2), name: "two", role: "I" });
  release();
  await reading;
  equal("⚠️ a read that was overtaken by this tab's own change does not undo it", names(c), "one two");
  equal("and does not report the new chat as gone", slowTab.gone.length + c.takeWarnings().length, 0);
}

// ============================================================================

section("§7.5.4 rule 17 — what was ended stays ended, and what is damaged is not called empty");

{
  const b = await browser();
  const a = b.tab();
  await a.roster.createLocal();
  await a.roster.addChannel({ root: root(1), name: "one", role: "I" });
  const asleep = b.tab();
  await asleep.roster.load();
  await a.vault.endSession();
  equal("§7.8's ordinary ending takes the list", await b.rows(dbs.CONVERSATION), "");
  equal("⛔⛔ and a tab that wakes up afterwards cannot write it back", await reasonOf(() => asleep.roster.addChannel({ root: root(2), name: "two", role: "I" })), "RosterFailure:list_gone");
  equal("nor read it as a new beginning", await reasonOf(() => asleep.roster.load()), "RosterFailure:list_gone");
  equal("the store is still empty", await b.rows(dbs.CONVERSATION), "");
}

{
  // The ending lands between the read and the write.
  const b = await browser();
  const a = b.tab();
  await a.roster.createLocal();
  const slow = b.tab({ before: async () => void (await a.vault.endSession()) });
  await slow.roster.load();
  equal("⛔⛔ also when the ending comes in the middle of its change", await reasonOf(() => slow.roster.addChannel({ root: root(2), name: "two", role: "I" })), "RosterFailure:list_gone");
  equal("and nothing is left behind", await b.rows(dbs.CONVERSATION), "");
}

{
  const b = await browser();
  const a = b.tab();
  await a.roster.createLocal();
  const raw = (await b.db.get(dbs.CONVERSATION, `${b.name}.local`)).slice();
  raw[40] ^= 1;
  await b.db.put(dbs.CONVERSATION, `${b.name}.local`, raw);
  equal("⛔⛔ a list that does not open is a loss, and not 'no list yet'", await reasonOf(() => b.tab().roster.load({ network: true })), "RosterFailure:list_unreadable");
  equal("the server is not asked instead", b.server.asked.length, 0);
  equal("a change to it is refused", await reasonOf(() => a.roster.addChannel({ root: root(2), name: "two", role: "I" })), "RosterFailure:list_unreadable");
  check("and the damaged record is left as it is", dbs.sameBytes(await b.db.get(dbs.CONVERSATION, `${b.name}.local`), raw));

  await b.tab().vault.conversation.set(`${b.name}.local`, { v: 1, authority: "saving", blob: "AAAA" });
  equal("⚠️ a state this version does not know is not guessed at", await reasonOf(() => b.tab().roster.load()), "RosterFailure:list_unreadable");
}

{
  const b = await browser();
  const a = b.tab();
  await a.roster.createLocal();
  await a.roster.addChannel({ root: root(1), name: "one", role: "I" });
  const full = b.tab({ before: async () => { throw Object.assign(new Error("full"), { name: "QuotaExceededError" }); } });
  await full.roster.load();
  equal("a browser that is out of room says that it did not store", await reasonOf(() => full.roster.addChannel({ root: root(2), name: "two", role: "I" })), "RosterFailure:list_not_stored");
  equal("and does not show a chat that is not stored", names(full.roster), "one");
  let tries = 0;
  const unlucky = b.tab({ before: async () => { tries++; await a.roster.renameChannel(root(1), `one-${tries}`); } });
  await unlucky.roster.load();
  equal("and so does a tab that is never first", await reasonOf(() => unlucky.roster.addChannel({ root: root(2), name: "two", role: "I" })), "RosterFailure:list_not_stored");
  equal("after as many tries as it says", tries, rosterFlow.MAX_LOCAL_ATTEMPTS);
}

// ============================================================================

section("§7.3.1 — the server's list: two changes of ONE tab at the same moment");

{
  // Found while the local list was built (31.12.2026). The second change was accepted with the first one's number, although it
  // was made from the list before it, and the first change was gone from the server without a conflict.
  const keys = await passphrase.deriveRosterKeys(randomBytes(32));
  const state = { blob: null, version: 0, answer: null, conflicts: 0 };
  const api = {
    async signed(method, _path, { bodyBytes } = {}) {
      const body = bodyBytes && JSON.parse(utf8String(bodyBytes));
      if (method === "GET") return { blob: state.blob, version: state.version };
      if (method === "PUT" && body.if_match !== state.version) {
        state.conflicts++;
        throw new ApiError(409, "version_conflict");
      }
      state.blob = body.blob;
      const version = ++state.version;
      if (state.answer) await state.answer;
      return { version };
    },
  };
  const vault = vaults.openVault({ db: dbs.memoryDatabase(), localKey: keys.localKey });
  let atNote = null;
  const durable = { ...vault.durable, set: async (k, v) => { await vault.durable.set(k, v); if (k.endsWith(".sent") && atNote) { const run = atNote; atNote = null; await run(); } } };
  const roster = rosterFlow.openRoster({ api, keys, storage: vault.conversation, durable });
  await roster.create();

  let release;
  state.answer = new Promise((r) => (release = r));
  const first = roster.addChannel({ root: root(1), name: "first", role: "I" }); // accepted; its answer is on the way
  while (state.version < 2) await new Promise((r) => setTimeout(r, 1));
  state.answer = null;
  atNote = async () => { release(); await first; }; // and arrives while the second one is being written down
  await roster.addChannel({ root: root(2), name: "second", role: "I" });
  const { roster: onServer } = await rosters.openRoster(keys.rosterKey, b64uDecode(state.blob, "blob"));
  equal("⛔⛔ both changes are on the server", onServer.channels.map((c) => c.name).sort().join(" "), "first second");
  equal("because the second one met a conflict and was made again", state.conflicts, 1);
  equal("and the number inside agrees with the server's", `${onServer.version}`, `${state.version}`);
}

done();
