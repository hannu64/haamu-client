// PROTOCOL.md §7.5.4 rules 9 and 10 — saving: the list of chats goes from one browser to the server.
//
// ⭐⭐ THE MOMENTS ARE COUNTED AND NOT CHOSEN. A save is a row of steps (a read or a write in this browser, a request). One
// save is run undisturbed to count them, and then it is run once for EVERY step with something going wrong exactly
// there: the tab dies before it or after it, the answer is lost, another tab changes the list, saves, or ends the
// identity, another device writes. A list of moments that somebody thought of is a list of the ones that were thought of.
//
// THE PROOF IS ALWAYS THE SAME AND ALWAYS FROM OUTSIDE: a device with an empty store and the same words opens the list from
// the server, and every chat is in it.
//
// The record layer is the real one over `storage/db.js`'s Map, as in `locallist.mjs`. The server is a fake with the real
// one's rules, and it opens every list it is given, which the real one cannot, to see that no wrong one ever arrives.

import { b64uDecode } from "../src/crypto/b64u.js";
import { randomBytes } from "../src/crypto/random.js";
import { utf8String } from "../src/crypto/bytes.js";
import { ApiError, NetworkError } from "../src/net/api.js";
import * as dbs from "../src/storage/db.js";
import * as vaults from "../src/storage/vault.js";
import * as passphrase from "../src/protocol/passphrase.js";
import * as rosters from "../src/protocol/roster.js";
import * as rosterFlow from "../src/flow/roster.js";
import { check, equal, section, done } from "./harness.mjs";

const root = (n) => new Uint8Array(32).fill(n);
const listOf = (r) => r.channels.map((c) => c.name).sort().join(" ");
const add = (tab, n, name) => tab.roster.addChannel({ root: root(n), name, role: "I" });
const reasonOf = async (work) => {
  try {
    await work();
    return "(it went through)";
  } catch (err) {
    return err.reason ?? `${err.name}: ${err.message}`;
  }
};
const never = new Promise(() => {});

/** The server's half of §7.3 and §7.3.1, and a note of everything about it that must never happen. */
function server(keys) {
  const s = { blob: null, version: 0, created: 0, asked: [], wrong: [], refuse: null };
  const take = async (blob) => {
    const { roster } = await rosters.openRoster(keys.rosterKey, b64uDecode(blob, "blob"));
    s.version += 1;
    s.blob = blob;
    if (roster.version !== s.version) s.wrong.push(`inside ${roster.version}, outside ${s.version}`);
    if (roster.channels.length + roster.tombstones.length === 0) s.wrong.push("an empty list");
  };
  s.signed = async (method, _path, { bodyBytes } = {}) => {
    s.asked.push(method);
    if (s.refuse) throw s.refuse;
    const body = bodyBytes && JSON.parse(utf8String(bodyBytes));
    if (method === "POST") {
      if (s.blob) throw new ApiError(409, "already_exists");
      s.created += 1;
      await take(body.blob);
      return { version: 1 };
    }
    if (!s.blob) throw new ApiError(404, "not_found");
    if (method === "PUT") {
      if (body.if_match !== s.version) throw new ApiError(409, "wrong_state");
      await take(body.blob);
    }
    return { version: s.version, ...(method === "GET" ? { blob: s.blob } : {}) };
  };
  return s;
}

/**
 * One browser and its tabs. `tab(step)`: `step(n, go)` stands around every step of that tab; `go()` does the step.
 */
async function world() {
  const keys = await passphrase.deriveRosterKeys(randomBytes(32));
  const srv = server(keys);
  const db = dbs.memoryDatabase();
  const client = (database, step = (_n, go) => go()) => {
    let n = 0;
    const vault = vaults.openVault({ db: database, localKey: keys.localKey });
    const around = (store) => ({
      ...store,
      attempt: (...a) => step(++n, () => store.attempt(...a)),
      write: (...a) => step(++n, () => store.write(...a)),
      set: (...a) => step(++n, () => store.set(...a)),
    });
    const gone = [];
    const roster = rosterFlow.openRoster({
      api: { signed: (...a) => step(++n, () => srv.signed(...a)), powChallenge: async () => ({ challenge: "", bits: 0 }) },
      keys, storage: around(vault.conversation), durable: around(vault.durable),
      onDisappeared: async (c) => void gone.push(...c.removed.map((r) => r.name)),
    });
    return { roster, vault, gone, steps: () => n, reset: () => (n = 0) };
  };
  const tab = (step) => client(db, step);
  /** Another device: an empty store, and the same words. */
  const device = async () => {
    const t = client(dbs.memoryDatabase());
    await t.roster.load({ network: true, reason: rosterFlow.SETUP });
    return t;
  };
  const fresh = async () => {
    const t = await device();
    return { list: listOf(t.roster.roster), said: t.roster.takeWarnings().map((w) => w.kind).join() };
  };
  const rows = async () => (await db.list(dbs.CONVERSATION, undefined)).map(([k]) => String(k).split(".").pop()).sort().join(" ");
  // Two chats, and one that was deleted: a save that forgot a tombstone would bring it back somewhere.
  const first = tab();
  await first.roster.createLocal();
  await add(first, 1, "anna");
  await add(first, 2, "bert");
  await add(first, 3, "gone");
  await first.roster.removeChannel(root(3));
  return { srv, db, tab, first, device, fresh, rows };
}

// ============================================================================

section("§7.5.4 rule 9 — a save that nothing disturbs");

let STEPS = 0;
{
  const w = await world();
  const t = w.tab();
  await t.roster.load();
  t.reset();
  await w.db.put(dbs.UNLOCK, "remembered", { words: "here" });
  await t.roster.promote({ also: [{ store: dbs.UNLOCK, key: "remembered", value: { words: null } }] });
  STEPS = t.steps();
  equal("the server has the list, and a new device opens it with the words", (await w.fresh()).list, "anna bert");
  equal("and that device is told nothing strange", (await w.fresh()).said, "");
  equal("two requests, and no more", w.srv.asked.slice(0, 2).join(" "), "POST GET");
  equal("this browser goes on with the server's list", `${t.roster.authority} ${t.roster.saving} ${t.roster.outerVersion} ${t.roster.roster.version}`, "server false 1 1");
  equal("the only copy here is a copy now", await w.rows(), "blob");
  equal("⭐ the words went in the same moment", (await w.db.get(dbs.UNLOCK, "remembered")).words, null);
  equal("the deleted chat stays deleted", t.roster.roster.tombstones.length, 1);

  await add(t, 4, "carl");
  equal("the next change goes to the server like any other", (await w.fresh()).list, "anna bert carl");
  await w.first.roster.renameChannel(root(1), "anne");
  equal("⭐ so does one from a tab that did not know of the save", (await w.fresh()).list, "anne bert carl");
  equal("which has not heard of any other device", w.first.roster.takeWarnings().length + t.roster.takeWarnings().length, 0);
  const again = w.tab();
  await again.roster.load();
  equal("and haamu opened again starts from the copy, without a request", `${listOf(again.roster.roster)} ${w.srv.asked.at(-1)}`, "anne bert carl GET");
  equal("nothing wrong ever reached the server", w.srv.wrong.join("; "), "");
  const before = w.srv.asked.length;
  await again.roster.promote();
  equal("saving what is saved already does nothing", w.srv.asked.length - before, 0);
}

// ============================================================================

section(`§7.5.4 rules 9 and 10 — the same save, disturbed at each of its ${STEPS} steps`);

/**
 * Run the save once per step, with `disturb` at that step, and look at the end from outside. `finish` is what a person does
 * afterwards. Every run reports in one word, so that a failure names the step it belongs to.
 */
async function atEveryStep(name, { disturb, finish, expect = "anna bert", also = async () => "" }) {
  const wrong = [];
  let met = 0;
  for (let at = 1; at <= STEPS; at++) {
    const w = await world();
    let armed = false;
    let dead = false;
    let stop;
    const stopped = new Promise((r) => (stop = r));
    const t = w.tab(async (n, go) => {
      if (dead) return never;
      if (!armed || n !== at) return go();
      armed = false;
      met++;
      return disturb({ w, go, die: () => ((dead = true), stop("the tab died"), never) });
    });
    await t.roster.load();
    t.reset();
    armed = true;
    const how = await Promise.race([reasonOf(() => t.roster.promote()), stopped]);
    armed = false;
    // ⛔ Whatever happened: before anything is repaired, every chat is here or there.
    const look = w.tab();
    const held = (await look.roster.load()) ? listOf(look.roster.roster) : "none";
    if (finish !== null && !held.startsWith("anna bert") && held !== w.expect) wrong.push(`step ${at}: right after it, the list is "${held}"`);
    if (finish) await finish({ w, t, how });
    const end = w.srv.blob ? await w.fresh() : { list: "nothing on the server", said: "" };
    const extra = await also({ w, t, how, end, at });
    if (finish !== null && end.list !== (w.expect ?? expect)) wrong.push(`step ${at}: "${end.list}" (${how})`);
    if (extra) wrong.push(`step ${at}: ${extra} (${how})`);
    if (w.srv.created > 1) wrong.push(`step ${at}: created ${w.srv.created} times`);
    if (w.srv.wrong.length) wrong.push(`step ${at}: ${w.srv.wrong.join()}`);
  }
  equal(`${name}`, wrong.slice(0, 4).join(" | "), "");
  equal("   ⚠️ and it did happen, at every step", met, STEPS);
}

const saved = async ({ w }) => {
  if ((await w.rows()) !== "blob") return `this browser holds "${await w.rows()}"`;
  return "";
};
const reopen = async ({ w }) => {
  const t = w.tab();
  await t.roster.load();
  if (t.roster.saving || t.roster.authority === rosterFlow.LOCAL) await t.roster.promote();
  return t.roster.takeWarnings().map((x) => x.kind).join();
};

await atEveryStep("⛔⛔ the tab dies just before the step, and haamu is opened again", { disturb: ({ die }) => die(), finish: reopen, also: saved });
await atEveryStep("⛔⛔ the tab dies just after the step", { disturb: async ({ go, die }) => (await go().catch(() => {}), die()), finish: reopen, also: saved });

await atEveryStep("a request that never arrives, or a store that refuses once: the person presses Save again", {
  disturb: () => { throw new NetworkError("nothing answered"); },
  finish: async ({ t }) => void (await t.roster.promote()),
  also: saved,
});
await atEveryStep("⛔⛔ an answer that is lost after the thing was done", {
  disturb: async ({ go }) => { await go(); throw new NetworkError("the answer was lost"); },
  finish: async ({ w, t }) => { await reasonOf(() => t.roster.load()); await reopen({ w }); },
  also: saved,
});

await atEveryStep("⭐⭐ another tab adds a chat at that moment", {
  disturb: async ({ w, go }) => { await add(w.first, 7, "late"); return go(); },
  expect: "anna bert late",
  also: async (x) => (await saved(x)) || (x.end.said || x.t.roster.takeWarnings().length ? "somebody was told of another device" : ""),
  finish: reopen,
});
await atEveryStep("⛔⛔ another tab deletes a chat, and it does not come back", {
  disturb: async ({ w, go }) => { await add(w.first, 7, "late"); await w.first.roster.removeChannel(root(7)); return go(); },
  also: saved,
  finish: reopen,
});
await atEveryStep("another tab saves at the same moment", {
  disturb: async ({ w, go }) => { await w.first.roster.promote(); return go(); },
  also: async (x) => (await saved(x)) || (x.how === "(it went through)" ? "" : "one of the two said that it failed") || (x.t.roster.takeWarnings().length ? "an alarm" : ""),
  finish: reopen,
});
await atEveryStep("both at once, neither waiting for the other", {
  disturb: async ({ w, go }) => { w.both = w.first.roster.promote(); return go(); },
  also: saved,
  finish: async ({ w }) => { await w.both; await reopen({ w }); },
});

await atEveryStep("⛔⛔ the identity is ended in another tab: nothing is written back", {
  disturb: async ({ w, go }) => { await w.first.vault.endSession(); return go(); },
  finish: null,
  also: async ({ w, how }) => ((await w.rows()) !== "" ? `left behind: ${await w.rows()}` : how === "list_gone" || how === "(it went through)" ? "" : "another reason"),
});

{
  // The answer was lost, so this browser says that the save did not finish. The person goes to another device, where the words work,
  // writes to somebody and deletes a chat. Only possible once the server has the list, so not at the first steps.
  let there = 0;
  await atEveryStep("⭐⭐ another device with the same words has written meanwhile, and both keep everything", {
    disturb: async ({ w, go }) => {
      if (w.srv.blob) {
        there++;
        const other = await w.device();
        await add(other, 9, "laptop");
        await other.roster.removeChannel(root(2));
        w.expect = "anna laptop";
      }
      return go();
    },
    finish: async ({ w }) => { await reopen({ w }); const t = w.tab(); await t.roster.load(); await t.roster.check(); await t.roster.renameChannel(root(1), "anna"); },
  });
  check("   ⚠️ and some of those runs had another device in them", there > 0, `${there} runs`);
}

/** Two accidents in one save, in every combination: `change` happens at one step, and the tab dies at that step or a later one. */
async function everyPair(name, { change, expect, said = "" }) {
  const wrong = [];
  let runs = 0;
  const one = async (changeAt, dieAt, after) => {
    const w = await world();
    let armed = false, dead = false, stop;
    const stopped = new Promise((r) => (stop = r));
    const t = w.tab(async (n, go) => {
      if (dead) return never;
      if (armed && n === changeAt) await change(w);
      if (!armed || n !== dieAt) return go();
      if (after) await go().catch(() => {});
      dead = true;
      stop();
      return never;
    });
    await t.roster.load();
    t.reset();
    armed = true;
    await Promise.race([reasonOf(() => t.roster.promote()), stopped]);
    armed = false;
    const again = await reopen({ w });
    runs++;
    const end = await w.fresh();
    const bad = [end.list === (w.expect ?? expect) ? "" : `"${end.list}"`, end.said, w.srv.wrong.join(), w.srv.created === 1 ? "" : "created twice",
      (await w.rows()) === "blob" ? "" : "not finished", again === (w.expect ? said : "") || again === "" ? "" : `alarm: ${again}`].filter(Boolean);
    if (bad.length) wrong.push(`change ${changeAt}, death ${dieAt}${after ? " after" : ""}: ${bad.join(", ")}`);
    return dead;
  };
  await Promise.all(Array.from({ length: STEPS }, async (_, i) => {
    for (let dieAt = i + 1, died = true; died; dieAt++) died = (await one(i + 1, dieAt, false)) && (await one(i + 1, dieAt, true));
  }));
  equal(name, wrong.slice(0, 4).join(" | "), "");
  check("   ⚠️ which were many more than the steps", runs > 4 * STEPS, `${runs} runs`);
}

await everyPair("⛔⛔ another tab adds a chat at one step, and the tab dies at a later one", { change: (w) => add(w.first, 7, "late"), expect: "anna bert late" });
await everyPair("⛔⛔ this browser adds one, another device adds one and deletes one, and the tab dies", {
  change: async (w) => {
    await add(w.first, 7, "late");
    if (!w.srv.blob) return;
    const other = await w.device();
    await add(other, 9, "laptop");
    await other.roster.removeChannel(root(2));
    w.expect = "anna laptop late";
  },
  expect: "anna bert late",
  said: "elsewhere",
});

{
  // The same person, both places, after a lost answer: nothing from either is dropped, and it is said once that there were two.
  const w = await world();
  let cut = true;
  const t = w.tab(async (_n, go) => { const out = await go(); if (cut && w.srv.blob) { cut = false; throw new NetworkError("lost"); } return out; });
  await t.roster.load();
  await reasonOf(() => t.roster.promote());
  await add(t, 5, "dora");
  const laptop = await w.device();
  await add(laptop, 9, "laptop");
  await laptop.roster.removeChannel(root(2));
  equal("⛔⛔ a chat added here and one added there: the save says that there was another place", await reopen({ w }), "elsewhere");
  equal("   and has both", (await w.fresh()).list, "anna dora laptop");
  await t.roster.load();
  equal("   the tab that was open here is told which chat went", t.gone.join(), "bert");
}

// ============================================================================

section("§7.5.4 rule 9 — the tabs that did not press Save");

{
  // The two lists count differently: here every change was a number, there it begins at 1 again.
  const { tab } = await world();
  const asleep = tab();
  await asleep.roster.load(); // version 5 here
  const busy = tab();
  await busy.roster.load();
  await busy.roster.promote();
  for (let n = 0; n < 6; n++) await busy.roster.renameChannel(root(1), `anna-${n}`); // version 7 there
  await asleep.roster.load();
  equal("⛔ a tab that slept through a save is not told of another device", asleep.roster.takeWarnings().map((x) => x.kind).join(), "");
  equal("   and has the newest list", listOf(asleep.roster.roster), "anna-5 bert");
}

{
  // The same, and the copy that the save left behind cannot be read. The server has the list, so it is asked, once.
  const w = await world();
  const asleep = w.tab();
  await asleep.roster.load();
  await w.first.roster.promote();
  for (let n = 0; n < 9; n++) await w.first.roster.renameChannel(root(1), `anna-${n}`);
  const [[key]] = (await w.db.list(dbs.CONVERSATION, undefined)).filter(([k]) => String(k).endsWith(".blob"));
  await w.db.put(dbs.CONVERSATION, key, randomBytes(64));
  const before = w.srv.asked.length;
  await asleep.roster.load();
  equal("⛔ a damaged copy is not an ended identity: the list comes from the server", `${listOf(asleep.roster.roster)} ${asleep.roster.authority}`, "anna-8 bert server");
  equal("   with one request", w.srv.asked.slice(before).join(" "), "GET");
  equal("   and nobody is told of another device", asleep.roster.takeWarnings().map((x) => x.kind).join(), "");
}

{
  // And when there WAS another device. The number of the local list is the higher one here (5 against 2), and says nothing about it.
  const w = await world();
  const asleep = w.tab();
  await asleep.roster.load();
  await w.first.roster.promote();
  await add(await w.device(), 9, "laptop");
  const [[key]] = (await w.db.list(dbs.CONVERSATION, undefined)).filter(([k]) => String(k).endsWith(".blob"));
  await w.db.put(dbs.CONVERSATION, key, randomBytes(64));
  await asleep.roster.load();
  equal("⛔⛔ the number of a local list is never held against the server's: another device is noticed", asleep.roster.takeWarnings().map((x) => `${x.kind} ${x.version}`).join(), "elsewhere 2");
  equal("   and its chat is here", listOf(asleep.roster.roster), "anna bert laptop");
}

{
  const w = await world();
  // A read of the disk that began before the save and is ready after it, in the tab that saves.
  let hold = false, release;
  const late = new Promise((r) => (release = r));
  const t = w.tab(async (_n, go) => { const out = await go(); if (hold) { hold = false; await late; } return out; });
  await t.roster.load();
  hold = true;
  const reading = t.roster.load();
  await t.roster.promote();
  release();
  await reading;
  equal("⚠️ a late read does not make this browser the authority again", t.roster.authority, "server");

  const again = await world();
  let last = false;
  const own = again.tab(async (_n, go) => { const out = await go(); if (last && (await again.rows()) === "blob") { last = false; await add(own, 8, "own"); } return out; });
  await own.roster.load();
  last = true;
  await own.roster.promote();
  equal("⚠️ nor does the end of the save put back the list from before this tab's own change", listOf(own.roster.roster), "anna bert own");

  // §4.2.2: a tab that was resting has no numbers to compare with, until it has seen the list itself. The save is that.
  const rest = await world();
  const r = rest.tab();
  await r.roster.load();
  r.roster.forgetBaseline();
  await r.roster.promote();
  await add(await rest.device(), 9, "laptop");
  await r.roster.check();
  equal("⭐ and after its own save a tab does notice another device", r.roster.takeWarnings().map((x) => `${x.kind} ${x.span}`).join(), "elsewhere watched");
}

// ============================================================================

section("§7.5.4 rule 10 — a save that cannot finish today");

for (const [what, refusal, reason] of [
  ["no connection", new NetworkError("nothing answered"), "offline"],
  ["a server that is full", new ApiError(507, "storage_full"), "storage_full"],
  ["too many tries from this address", new ApiError(429, "rate_limited"), "rate_limited"],
]) {
  const w = await world();
  const t = w.tab();
  await t.roster.load();
  w.srv.refuse = refusal;
  equal(`${what}: it says why`, await reasonOf(() => t.roster.promote()), reason);
  equal("   and remembers that it is not finished, also after a restart", await (async () => { const x = w.tab(); await x.roster.load(); return `${t.roster.saving} ${x.roster.saving} ${x.roster.authority}`; })(), "true true local");
  // ⭐ Rule 10: the chats work as before, for as long as it takes.
  await add(t, 5, "dora");
  await t.roster.setGeneration(root(1), 3);
  await t.roster.removeChannel(root(2));
  equal("   the chats go on as before", listOf(t.roster.roster), "anna dora");
  equal("   and a second try, still refused, loses nothing", await reasonOf(() => t.roster.promote()), reason);
  w.srv.refuse = null;
  await reopen({ w });
  equal("⭐⭐ the next opening saves all of it", (await w.fresh()).list, "anna dora");
  equal("   with every number right", w.srv.wrong.join(), "");
}

{
  // The connection was lost after the first list arrived. Everything that was done since must follow it.
  const w = await world();
  let cut = false;
  const t = w.tab(async (_n, go) => { const out = await go(); if (cut && w.srv.blob) { cut = false; throw new NetworkError("lost"); } return out; });
  await t.roster.load();
  cut = true;
  equal("the answer to the first list was lost", await reasonOf(() => t.roster.promote()), "offline");
  await add(t, 5, "dora");
  equal("⛔ its own earlier list is recognised, and is not called another device", await reopen({ w }), "");
  equal("⭐ the list that arrived unheard is found, and the new chat follows it", `${(await w.fresh()).list}, created ${w.srv.created}`, "anna bert dora, created 1");
}

{
  // A server that answers wrongly on purpose. It cannot make a list, so this is what is left to it.
  const w = await world();
  const t = w.tab();
  await t.roster.load();
  const honest = w.srv.signed;
  w.srv.signed = async (m, p, o) => (m === "GET" ? { blob: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", version: 1 } : honest(m, p, o));
  equal("⛔ a server that says yes and returns something else is not believed", await reasonOf(() => t.roster.promote()), "server_state");
  w.srv.signed = async (m, p, o) => { if (m === "GET") throw new ApiError(404, "not_found"); return honest(m, p, o); };
  equal("⛔ nor one that says yes and has nothing (and that is not called a wrong KEY)", await reasonOf(() => t.roster.promote()), "server_state");
  equal("   and the list is still here", `${await w.rows()} ${t.roster.authority}`, "local local");

  w.srv.signed = honest;
  const old = { blob: w.srv.blob, version: 1 };
  await add(t, 5, "dora");
  w.srv.signed = async (m, p, o) => (m === "GET" && w.srv.version === 2 ? old : honest(m, p, o));
  equal("⛔ nor one that takes the new list and shows the old one", await reasonOf(() => t.roster.promote()), "stale");
  equal("   and the list is still here, with the chat that the server left out", `${await w.rows()} ${listOf(t.roster.roster)}`, "local anna bert dora");
}

{
  const w = await world();
  const t = w.tab();
  await t.roster.load();
  let n = 10;
  const honest = w.srv.signed;
  w.srv.signed = async (m, p, o) => { if (m === "GET") await add(w.first, n++, `c${n}`); return honest(m, p, o); };
  equal("a list that never stands still ends the try, with a reason", await reasonOf(() => t.roster.promote()), "conflict");
  w.srv.signed = honest;
  await reopen({ w });
  equal("   and the next one has everything", (await w.fresh()).list.split(" ").length, 2 + rosterFlow.MAX_SAVE_ROUNDS);
}

{
  // `also` belongs to the switch and to nothing before it.
  const w = await world();
  const t = w.tab();
  await t.roster.load();
  await w.db.put(dbs.UNLOCK, "remembered", { words: "here" });
  w.srv.refuse = new NetworkError("nothing answered");
  await reasonOf(() => t.roster.promote({ also: [{ store: dbs.UNLOCK, key: "remembered", value: { words: null } }] }));
  equal("⛔⛔ the words stay for as long as the list is not saved", (await w.db.get(dbs.UNLOCK, "remembered")).words, "here");
}

section("rule 10 — a refusal that comes before the server has looked at what it holds");

{
  // The list arrived, its answer did not, and the next try meets "too many today". Until 01.01.2027 that was the end of it for the day, with the
  // whole list on the server.
  const w = await world();
  let lost = false;
  const t = w.tab((_n, go) => go());
  const real = w.srv.signed;
  w.srv.signed = async (method, ...rest) => {
    if (method !== "POST") return real(method, ...rest);
    if (lost) throw new ApiError(429, "rate_limited");
    lost = true;
    await real(method, ...rest);
    throw new NetworkError("the answer was lost");
  };
  await t.roster.load();
  equal("the answer is lost: the save did not finish", await reasonOf(() => t.roster.promote()), "offline");
  equal("⛔ the next try is refused, and finds that the list is there", await reasonOf(() => t.roster.promote()), "(it went through)");
  equal("with every chat in it", (await w.fresh()).list, "anna bert");
}

{
  const w = await world();
  const t = w.tab((_n, go) => go());
  const real = w.srv.signed;
  w.srv.signed = async (method, ...rest) => (method === "POST" ? Promise.reject(new ApiError(429, "rate_limited")) : real(method, ...rest));
  await t.roster.load();
  const why = await reasonOf(() => t.roster.promote());
  check("where nothing is there, the reason is the refusal and not \"not there\"", why === "rate_limited", why);
}

done();
