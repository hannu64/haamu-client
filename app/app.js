// The interface — ROADMAP step 8. Chat list, chat view, pairing flow, lock screen.
//
// ⚠️ WHAT CHANGED UNDER IT, because it is more than a coat of paint on the demo.
// Step 7 left three things here deliberately and all three are load-bearing:
//
//   • IndexedDB (§4.1's storage table). Until now the Olm session state died with
//     the tab, so a reload cost a session GENERATION — which worked, because §6.3
//     was written for exactly that, and spent something every time. The pickles
//     now live in `storage/vault.js` under `local_key`, so a reload is free and a
//     conversation comes back with its history.
//   • §7.3.1a's 7-day quarantine, which turned out to have a hole in it — see
//     `flow/quarantine.js`. The undo can only ever be local to this device, and
//     this file is where that has to be said out loud to a person.
//   • §7.4's setup flow as a product rather than as a harness: six candidates, a
//     cap that survives a reload, a retype, and a paste that changes what happens
//     next without blocking anything.
//
// Every sentence this file shows a person is in `src/ui/copy.js`, and every number
// in those sentences is interpolated from the constant it describes. That is not
// tidiness: a number typed into prose is a copy of a decision, and nothing in a
// build notices when the decision moves and the prose does not.
//
// Imports are absolute (`/src/...`) because one HTML file answers at both `/` and
// `/c` — §2.1's link is `https://<host>/c#<b64u(L)>` and the fragment never
// reaches the server, so the joiner's page cannot be a different document.

import { createApi } from "/src/net/api.js";
import * as flow from "/src/flow/pair.js";
import * as ghostFlow from "/src/flow/ghost.js";
import * as messageFlow from "/src/flow/message.js";
import * as liveFlow from "/src/flow/live.js";
import * as rosterFlow from "/src/flow/roster.js";
import * as quarantineFlow from "/src/flow/quarantine.js";
import * as olm from "/src/crypto/olm.js";
// ⚠️ A NAMED IMPORT, NOT `* as crypto`. That namespace would shadow the GLOBAL
// `crypto` for this whole module, and `TAB_ID` below is `crypto.randomUUID()`.
// It would have thrown at load rather than gone quiet — but the next name to
// collide might not, and the habit is what matters: before binding a name at
// module scope, ask what else in the file reads it.
import { ensurePrimitives } from "/src/crypto/index.js";
import * as argon2 from "/src/crypto/argon2.js";
import * as passphrase from "/src/protocol/passphrase.js";
import * as rosters from "/src/protocol/roster.js";
import * as pairings from "/src/protocol/pairing.js";
import * as codes from "/src/protocol/code.js";
import * as payloads from "/src/protocol/payload.js";
import * as epochs from "/src/protocol/epoch.js";
import * as store from "/src/storage/sessions.js";
import { b64uDecode } from "/src/crypto/b64u.js";
import { timingSafeEqual } from "/src/crypto/bytes.js";
import * as dbs from "/src/storage/db.js";
import * as vaults from "/src/storage/vault.js";
import * as tabsFlow from "/src/flow/tabs.js";
import * as endings from "/src/flow/ending.js";
import * as lockFlow from "/src/flow/lock.js";
import * as pinFlow from "/src/flow/pin.js";
import * as passkeyFlow from "/src/flow/passkey.js";
import * as remembered from "/src/flow/remembered.js";
import { BUILD } from "/app/build.js";
import * as copy from "/src/ui/copy.js";
import * as themes from "/src/ui/theme.js";
import * as langs from "/src/ui/lang.js";
// ⚠️ TWO MODULES, AND THE SPLIT IS THE DESIGN. `ui/lang.js` decides WHICH language
// this document is in — the address, a stored choice, the browser's list. This one
// carries the Finnish and swaps it into `ui/copy.js` in place, which is why 282 call
// sites below never mention a language. Neither knows about the other.
import { setLanguage } from "/src/ui/copy-language.js";
import * as qrs from "/src/ui/qr.js";
import { segments } from "/src/ui/emphasis.js";
import { insideAnotherApp } from "/src/ui/inapp.js";

const $ = (id) => document.getElementById(id);
const show = (id, on = true) => $(id).classList.toggle("hidden", !on);
/**
 * ⚠️⚠️ IT CLEARS `refused`, AND THAT IS WHY THE PAIR BELOW IS SAFE (D-179).
 *
 * `#enter-note` carries BOTH a refusal (`describeIdentity`, §7.2's wrong KEY) and
 * ordinary prompts on the same screen (`copy.unlock.ask`, `lockSaid`) — so the paint
 * has to come off again, and putting the removal in the ORDINARY setter means a
 * neutral sentence cannot inherit the previous refusal's alarm by anybody forgetting
 * to take it off at a call site. That is D-104's collision in its state-machine form:
 * two correct writes to one element, and the second one silently wearing the first
 * one's meaning.
 */
const text = (id, s) => {
  const el = $(id);
  el.classList.remove("refused");
  return (el.textContent = s);
};

/**
 * ⛔⛔ A REFUSAL MAY NOT WEAR THE DE-EMPHASIS CLASS, AND FOR ITS WHOLE LIFE IT DID.
 *
 * `.note` is `--muted` at 0.875rem — the class this stylesheet uses for footnotes and
 * asides — and until 2026-08-30 it painted the one sentence telling a person that the
 * eight words standing between them and every message they have do not match. Hannu
 * mistyped his own KEY at §7.4's confirmation, was refused, and walked straight past
 * it: *"it is so the same font, colour etc that it does not look like an error
 * message. If the user is in a hurry the user needs a clear stand out red notice or
 * won't react. That happened to me."*
 *
 * ⚠️ §7.4's OWN REASONING IS WHAT MAKES IT SERIOUS. The whole point of retyping all
 * eight words rather than spot-checking two is that this is THE moment a transcription
 * error is caught; a refusal the person can walk past converts the strongest check in
 * the setup flow into a formality.
 *
 * ⚠️ THE STRENGTH IS D-104's "important", NOT ITS "one action". A soft fill with a
 * coloured border, in the alarm hue. The filled treatment is reserved for the single
 * ACTION on a screen and a refusal is not an action — the action is the button
 * underneath, which must stay the loudest thing here.
 */
const refused = (id, s) => {
  text(id, s);
  $(id).classList.add("refused");
};

// ⚠️ `emphasised()` STOOD HERE AND IS GONE, ABSORBED INTO `prose()` BELOW. It
// rendered `**marked**` runs as `<strong>` nodes and had exactly one caller, which
// now needs term buttons as well. Leaving it would have left **two renderers for
// one markup language**, of which one was correct and one was silently a subset —
// and a second source of truth for the same rule is precisely how the first one
// rotted (`README.md`'s claim that Caddy applied §6's headers, D-103's note above
// the `haamu.app` site block). Round 4's measurement is unchanged and lives on in
// `prose`: NOT `innerHTML`, because it is a Trusted Types sink and this site
// enforces the policy.

/**
 * ⭐⭐ D-110's SECOND LAYER, AND THE WHOLE OF IT IS THIS FUNCTION.
 *
 * The tester round split exactly in half — too much to read, against keep every
 * word — and those are two audiences rather than a disagreement. `prose` renders a
 * surface sentence and hangs the technical answer off the word it belongs to, so
 * each audience reads the page it asked for and neither one is served an average.
 *
 * ⚠️⚠️ IT IS A BUTTON AND A PANEL, NEVER A HOVER TOOLTIP, AND THAT IS MECHANICAL.
 * This is a messenger; the majority device has no pointer at all, so a panel
 * revealed by hovering is a panel most users can never open. The disclosure expands
 * **in the flow, directly under the paragraph it came from**, which also means no
 * positioning arithmetic, no overlay to dismiss, and no lost place on a small screen.
 *
 * ⚠️ EVERY NODE IS BUILT WITH `createElement`. D-103 measured what the obvious
 * alternative does here: `innerHTML` under this site's Trusted Types does not
 * degrade, it throws, and the block that renders the gate dies with it — no gate at
 * all, on the first screen. That applies to the empty string too, which is how the
 * deployed site broke on 2026-08-12, so clearing is `replaceChildren()`.
 *
 * ⚠️ THE HOST IS EMPTIED FIRST because several of these screens are rendered more
 * than once in a session — the SAS panel is reached twice by design (§3.6.2). A
 * panel appended beside its previous copy is how a screen slowly fills with
 * duplicates that only a long session ever sees.
 *
 * @param {string} hostId  an element that may contain block children — never a <p>
 * @param {string|string[]} sentences
 */
let termPanelSeq = 0;
function prose(hostId, sentences) {
  const host = $(hostId);
  host.replaceChildren();

  for (const sentence of [].concat(sentences)) {
    const p = document.createElement("p");
    const panels = [];

    for (const run of segments(sentence)) {
      if (!run.term) {
        if (run.strong) {
          const strong = document.createElement("strong");
          strong.textContent = run.text;
          p.append(strong);
        } else {
          p.append(document.createTextNode(run.text));
        }
        continue;
      }

      const entry = copy.terms[run.term];
      // ⚠️ A marked term with no entry is a copy defect, and `test/copy.mjs` fails
      // on it. At runtime the word still has to reach the reader: showing the text
      // without its button loses an explanation, and showing nothing loses a word
      // out of the middle of a sentence.
      if (!entry) {
        p.append(document.createTextNode(run.text));
        continue;
      }

      const panelId = `term-panel-${++termPanelSeq}`;

      const button = document.createElement("button");
      button.type = "button";
      button.className = run.strong ? "term strong" : "term";
      button.textContent = run.text;
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-controls", panelId);

      const panel = document.createElement("div");
      panel.className = "term-panel hidden";
      panel.id = panelId;

      const heading = document.createElement("h4");
      heading.textContent = entry.title;
      panel.append(heading);
      for (const line of entry.body) {
        const bp = document.createElement("p");
        bp.textContent = line;
        panel.append(bp);
      }

      button.addEventListener("click", () => {
        const opening = panel.classList.contains("hidden");
        panel.classList.toggle("hidden", !opening);
        button.setAttribute("aria-expanded", opening ? "true" : "false");
      });

      p.append(button);
      panels.push(panel);
    }

    host.append(p, ...panels);
  }
}

const SCREENS = [
  "gate", "inapp", "how", "enter", "working",
  "home", "progress", "verify", "chat", "failure", "panic",
  "ghost", "duplicate", "covered", "paste",
  "words", "two", "savefail", // PROTOCOL §7.5.4 rules 9 to 12 — the person saves the words, and the list goes to the server
  "dormant", // ARCHITECTURE §4.2.2 — this identity is already open in another tab
  "pin-set", // ARCHITECTURE §4.3 — the cover PIN, chosen once per KEY per browser
  // PROTOCOL §7.5 — the offer to stop typing the KEY on this device, and the undo.
  // ⚠️ TWO SCREENS AND NOT ONE WITH A FLAG. They ask opposite questions and D-163's
  // rule reaches screens as well as sentences: one panel that read its own state would
  // put the disclosure and the undo behind the same title.
  "quick-offer",
  "quick-off",
  // D-200 — removing §4.3's PIN, which §7.5's record is now an answer to.
  "pin-off",
];
/**
 * The screen on show, so that a re-render of the SAME one leaves the page alone.
 *
 * ⚠️ Named `shownScreen` rather than `screen` because `screen` is a global this module
 * would then shadow, and a reader would have to know that to be sure which was meant.
 */
let shownScreen = null;

/**
 * Show one panel, hide the rest, and put the page where the new screen starts.
 *
 * ⚠️ A PANEL SWAP IS A NAVIGATION, AND A SCROLL POSITION IS NOT INHERITED ACROSS ONE.
 * Every screen here lives in one document, so without this the conversation list
 * opens wherever the previous screen was left — and on a phone that is far enough
 * down that the list is above the top of the window. A person arriving at that
 * screen sees the notes under it and none of the thing they came for.
 *
 * ⭐ THE CHAT IS THE EXCEPTION, AND NOT AS A SPECIAL CASE FOR ITS OWN SAKE: the
 * newest message is at the BOTTOM, so the bottom IS that screen's beginning. Two
 * scrolls are involved and they are different — `line()` scrolls the log box, this
 * scrolls the page the box sits in — and both have to be at the end for the newest
 * message and the thing you type into to be on screen together.
 *
 * ⚠️ ONLY ON A CHANGE. `only()` runs again on every re-render — a message arriving,
 * a rename, a peer leaving — and yanking the page to the top each time one lands
 * would be a worse fault than the one this fixes.
 */
/**
 * ⚠️⚠️ A NOTICE OUTLIVES THE SCREEN IT WAS RAISED ON, AND FEEDBACK 16 IS WHAT THAT
 * LOOKS LIKE FROM THE OUTSIDE. `notice()` appends a panel outside `SCREENS`, so
 * switching screens does not touch it: *"The other person has been told that you
 * ended the conversation."* — raised correctly on the list after a deletion — was
 * still on screen when Hannu started a pairing, where it reads as a statement about
 * the invite link he was making. **He had not been in a conversation at all.**
 *
 * ➡️ **A NOTICE THAT REPORTS SOMETHING ALREADY FINISHED BELONGS TO THE SCREEN IT WAS
 * RAISED ON.** The others here are different in kind and must NOT be cleared: the
 * roster warnings are re-raised on every render, `resume`/`inflight` are offers being
 * made, and `dbblocked`/`ghostbusy`/`linkbusy` describe a condition that is still
 * true. Only reports of a completed act go stale by being carried.
 *
 * ⚠️ This list is deliberately short rather than clever. Widening it is a change to
 * live behaviour on panels nobody has re-tested, and `purged` is the obvious next
 * candidate — left out on purpose until somebody looks at it.
 */
const REPORT_NOTICES = ["closing"];

/**
 * D-139 — which of the app bar's two blocks is on show.
 *
 * ⚠️ THE CONVERSATION IS THE ONLY SCREEN THAT TAKES THE BAR, and that is a claim
 * about this product rather than a shortcut. WhatsApp gives a chat its own bar
 * because a chat has a subject — the person you are talking to — that the app's own
 * name would displace. Every other screen here is the app talking about itself: the
 * gate, the wizards, the list. So the bar carries the wordmark, and the wordmark is
 * static markup so that it survives a module that failed to load (D-083).
 *
 * ⚠️ THE MENU IS CLOSED ON EVERY SCREEN CHANGE, and that is the same finding as
 * D-138's, one layer out. A notice that reports a finished act belongs to the screen
 * it was raised on; an OPEN MENU belongs to the screen it was opened on even more
 * plainly, because it is anchored to a bar whose contents just changed underneath it.
 */
/**
 * ⛔⛔ SCREENS THAT STAND IN FRONT OF SOMETHING, SO NOTHING IN THE BAR MAY WALK AROUND
 * THEM.
 *
 * ⚠️⚠️ THIS WAS A REAL HOLE AND IT WAS FOUND BY LOOKING AT THE SCREEN RATHER THAN BY
 * ANY TEST. `#menu-create` is shown on every screen that is not the conversation, and it
 * runs `runInitiate()` — so on the cover, one tap on the menu started a pairing and put
 * the app back on screen without the PIN. The same tap on `#pin-set` skipped a step the
 * product now requires of everybody.
 *
 * ⭐ THE CLASS IS NOT "THE MENU IS DANGEROUS". It is that `barMode` decided what to show
 * from ONE question — *is this the conversation?* — which was an exhaustive question
 * while every other screen was somewhere a person could freely leave. A screen whose
 * whole job is to stand in the way is the first one that is not.
 */
const GATED = new Set(["covered", "pin-set"]);

/**
 * ⭐ WHERE A COVER CAN BE RAISED BY HAND, AND IT IS A SET FOR THE SAME REASON `GATED`
 * IS. Hannu asked for the cover on demand after testing the timed one — *"so that the
 * user does not have to wait"* — and the honest answer to *where* is: the two screens
 * that are showing something worth covering and that a cover can put back.
 *
 * ⛔ IT IS DISJOINT FROM `GATED` AND `test/app-document.mjs` ASSERTS THAT. Covering a
 * cover would make the way back the way here — `coverNow` guards it a second time — and
 * offering the control on `#pin-set` would let somebody skip the step the product now
 * requires of everybody, which is exactly the hole the ⋮ menu already had once.
 */
const COVERABLE = new Set(["home", "chat"]);

/** Where the menu has "How haamu works": the screens that `leaveHow` can put back as they were. */
const HELPED = new Set(["home", "chat", "progress", "verify"]);

const barMode = (id) => {
  const chat = id === "chat";
  const gated = GATED.has(id);
  show("bar-chat", chat);
  // ⚠️ THE ARROW OBEYS THE SAME RULE AS `#back-home`, AND IT HAS TO BE THE SAME
  // RULE RATHER THAN THE SAME VALUE. §7.6's Ghost mode has no conversation list, so
  // there is nowhere for "back" to go; `openHome()` in that mode lands on an offer
  // to start one, which is not what an arrow beside a name promises. `session` may
  // be null here — `only()` runs during boot — and `isGhost()` answers false then,
  // which is right: a document with no session is not in Ghost mode.
  show("bar-back", chat && !isGhost());
  show("bar-brand", !chat);
  if (brandLeads(id)) $("bar-home").href = document.documentElement.lang === "fi" ? "/fi" : "/";
  else $("bar-home").removeAttribute("href");
  // ⚠️ THE CONVERSATION'S CONTROLS ARE IN THE MENU AND BELONG TO THE CONVERSATION.
  // Leaving them on show elsewhere would offer "Delete this conversation" from the
  // conversation list, where there is no conversation open for it to mean.
  show("menu-chat", chat);
  // ⚠️ AND ITS OPPOSITE. "Start a new conversation" means nothing while a conversation
  // is open, and the ＋ button it doubles is not on that screen either.
  // ⛔ AND IT IS WITHHELD ON THE GATED SCREENS, where it would not be meaningless but
  // effective — it navigates, and both of those screens exist to stop navigation.
  show("menu-home", !chat && !gated);
  show("menu-keep", (chat || id === "home") && isUnsaved() && session.roster.channels().length > 0);
  // In the same place once the words are saved, until there is a PIN. From then on the cover stands there.
  show("menu-pin", (chat || id === "home") && Boolean(session?.remembered) && !isUnsaved() && !session.pinRecord);
  /**
   * ⚠️⚠️ THE COVER-ON-DEMAND IS OFFERED ONLY WHERE IT WOULD WORK, AND ALL THREE
   * CONDITIONS ARE LOAD-BEARING. The screen has to be one a cover can restore; **a
   * secret that lifts it has to exist**, or the cover would be a screen with no way off
   * it; and the watcher has to be armed and running, because it is the thing that holds
   * the covered flag. ⭐ The third is not defensive padding — §7.6's Ghost mode arms the
   * watcher in `openConversation` and nowhere else, so on the Ghost list screen there is
   * genuinely no cover to raise, and a button that quietly did nothing there would be
   * worse than no button on the one screen where a person is most likely to try it.
   *
   * ⛔⛔ THE SECOND CONDITION SAID `pinRecord` AND A BROWSER PROBE CAUGHT IT ON THE FIRST
   * WALK OF D-200's OWN PATH. Removing the PIN removed the button that raises a cover —
   * so the feature that was built to replace the PIN took the manual cover with it. ➡️
   * **THE CONDITION WAS NEVER "IS THERE A PIN"; IT WAS "IS THERE A WAY BACK", AND THOSE
   * WERE THE SAME SENTENCE FOR AS LONG AS THERE WAS ONE ANSWER.** It is the same
   * question `coverDue` asks, and the two must agree or one of them offers a cover the
   * other will not raise.
   */
  show("menu-help", HELPED.has(id));
  show("menu-cover", COVERABLE.has(id) && coverCanBeLifted() && Boolean(lockWatch) && !lockWatch.stopped);
  // ⚠️ See the comment on `#diagfoot` in `index.html`: it is the last child of the
  // scroller, so on the conversation — the one screen that is a full-height pane —
  // it wedges sixty-one pixels between the composer and the floor of the window.
  // D-203: nor on the screens a newcomer meets first, where the page ends with its own
  // links. `#how`, `#enter` and `#failure` all carry it, so it is never far away.
  show("diagfoot", !chat && !["gate", "inapp", "progress"].includes(id));
  closeMenu();
};

/**
 * Is this a machine somebody types on, rather than one they tap?
 *
 * ⚠️⚠️ IT DECIDES TWO SEPARATE THINGS AND BOTH ARE WHATSAPP'S OWN ANSWER: whether
 * opening a conversation puts the cursor in the composer, and whether Enter sends or
 * makes a new line. On a desktop both are a convenience; on a phone both are a
 * nuisance — an autofocus throws the keyboard over the conversation you just opened,
 * and an Enter that sends makes a paragraph impossible, because a phone keyboard has
 * no Shift+Enter to escape to.
 *
 * ⚠️ IT IS A PROXY AND IT IS THE STANDARD ONE. A touchscreen laptop matches, and that
 * is the right answer for it — it has a keyboard. What it cannot detect is a phone with
 * a keyboard attached, which is a residual this product can live with.
 */
const TYPED_ON = globalThis.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches ?? false;

/**
 * ⛔⛔ WHILE THE COVER IS UP, NOTHING ELSE COMES ON THE SCREEN (§7.5.4 rule 15). What wanted to is remembered in `behind` and is shown
 * when the cover is lifted. It stands here, in the one function every screen goes through, because it is not a rule that each caller
 * can be trusted with: a pairing that finished under the cover drew its six digits over it, and so did a failure.
 */
let covering = false;
let behind = null;
let howFrom = null; // the screen that "How haamu works" was opened from in the menu; null on the front page

const only = (id) => {
  if (covering && id !== "covered") {
    behind = id;
    return;
  }
  SCREENS.forEach((s) => show(s, s === id));
  if (id !== "words") $("words-list").replaceChildren(); // the KEY is in the page only while it is on the screen
  if (id !== "two") for (const field of ["two-a", "two-b"]) $(field).value = "";
  if (id === shownScreen) return;
  if (id !== "home") REPORT_NOTICES.forEach(clearNotice);
  shownScreen = id;
  // D-203: the long title is for whoever is deciding whether to come in. Once inside, the
  // tab says only the name, as it always has: a tab strip is read over a shoulder.
  document.title = ["gate", "inapp", "how"].includes(id) && !howFrom ? copy.product.pageTitle : copy.product.name;
  barMode(id);
  // ⚠️ D-159 — THE LANGUAGE CONTROL IS OFFERED WHERE THIS SCREEN CAN BE REDRAWN IN THE
  // OTHER LANGUAGE, AND NOWHERE ELSE. `RERENDER` says which, one entry per screen, with
  // the reason beside every `null`. Hiding it is the honest answer on a screen holding
  // a pairing, a typed field or a captured error: a control that changed half the words
  // would look like it had worked.
  show("menu-lang", Boolean(RERENDER[id]));
  // ⚠️ THE SCROLLER IS `.screens` AND NOT THE DOCUMENT, SINCE D-139. The old layout
  // scrolled the page, and this line reset it on every navigation because a panel
  // swap is a navigation and a scroll position is not inherited across one. The app
  // is now exactly the height of the window and the page itself never scrolls, so
  // the position to reset belongs to the box that does.
  //
  // ⭐ AND THE CHAT NO LONGER NEEDS AN EXCEPTION HERE. It used to be scrolled to the
  // BOTTOM, because the newest message and the composer had to be on screen together
  // and the composer was part of the document. The composer is now pinned outside
  // the scroller, so the conversation's own log — scrolled by `line()` — is the only
  // thing that has to be at the end, and it already is.
  $("screens").scrollTop = 0;
  // ⚠️⚠️ D-186 — A SCREEN THAT REPLACES ANOTHER HAS TO TAKE THE CURSOR WITH IT.
  // Measured rather than assumed: on five of the nine screens a person walks
  // through, the swap left `document.activeElement` on `<body>`, because the control
  // that had focus was the one just hidden. A browser whose focused element goes
  // away focuses nothing — and "nothing" is a screen reader saying nothing, and a
  // Tab that starts again at the top of the document. The same measurement found
  // every control in the product already has an accessible name, so a name was never
  // what was missing here; a signal that the screen had changed at all was.
  //
  // ⭐ THE PANEL, NOT ITS FIRST FIELD. Focusing the first input would be right on the
  // four screens that have one and wrong on the conversation, where D-139
  // deliberately leaves the composer alone on a phone so the keyboard does not throw
  // itself over the messages a person just opened. Focusing the panel says "you are
  // here" without claiming anybody wants to type. The four handlers that do move the
  // cursor into their own field run after this and still win — including the line
  // below, which is why it stays below.
  //
  // ⚠️ `preventScroll`, because the line above has just put the scroller at the top
  // and a focus that scrolls would undo it.
  const panel = $(id);
  panel.tabIndex = -1;
  panel.focus({ preventScroll: true });
  // ⚠️ ROUND 19: *"when I choose a conversation the cursor does not automatically go
  // into where I should type."* Only where a keyboard is — see `TYPED_ON`. A disabled
  // field ignores this, which is exactly right on a closed conversation.
  if (id === "chat" && TYPED_ON) $("text").focus();
};

// ------------------------------------------------- D-139, the bar's overflow menu

/**
 * ⚠️ A FUNCTION DECLARATION AND NOT A `const`, BECAUSE `barMode()` ABOVE CALLS IT.
 * A `const` arrow here would be in the temporal dead zone for every call made before
 * this line is reached, and the first `only()` runs during boot.
 */
function closeMenu() {
  show("menu", false);
  $("bar-menu").setAttribute("aria-expanded", "false");
}

function toggleMenu() {
  const open = $("menu").classList.contains("hidden");
  show("menu", open);
  $("bar-menu").setAttribute("aria-expanded", String(open));
  if (open) markTheme();
}

/**
 * The tick, on whichever of the three is in force.
 *
 * ⚠️ `aria-checked` IS THE ONLY PLACE THE STATE IS WRITTEN, and `app.css` draws the
 * tick from it with an attribute selector. A class as well would be the store and
 * the screen each holding their own copy of one decision — D-138's finding, and the
 * one it cost a field round to learn.
 *
 * ⚠️ IT READS THE CHOICE BACK FROM `theme.js` RATHER THAN REMEMBERING WHAT WAS
 * PRESSED. In Ghost mode a choice is deliberately not written, and after §7.8's
 * ending it is deliberately erased; a variable in this file would go on claiming
 * the last press in both cases.
 */
function markTheme() {
  const now = themes.current();
  for (const [id, choice] of [
    ["theme-system", themes.SYSTEM],
    ["theme-light", themes.LIGHT],
    ["theme-dark", themes.DARK],
  ]) {
    $(id).setAttribute("aria-checked", String(now === choice));
  }
  // D-203. The bar's switch shows what pressing it GIVES: a sun on a dark page.
  const dark = themes.showing() === themes.DARK;
  $("theme-sun").classList.toggle("hidden", !dark);
  $("theme-moon").classList.toggle("hidden", dark);
  $("bar-theme").setAttribute("aria-label", dark ? copy.menu.toLight : copy.menu.toDark);
}

$("bar-theme").addEventListener("click", () => {
  themes.choose(themes.showing() === themes.DARK ? themes.LIGHT : themes.DARK, { ghost: isGhost() });
  markTheme();
});
// "System default" follows the phone, so the shape in the bar has to follow it too.
globalThis.matchMedia?.("(prefers-color-scheme: dark)")?.addEventListener?.("change", () => markTheme());

$("bar-menu").addEventListener("click", (e) => {
  e.stopPropagation();
  toggleMenu();
});
$("bar-back").addEventListener("click", () => openHome());

for (const [id, choice] of [
  ["theme-system", themes.SYSTEM],
  ["theme-light", themes.LIGHT],
  ["theme-dark", themes.DARK],
]) {
  $(id).addEventListener("click", () => {
    // ⚠️ `isGhost()` IS ASKED AT THE MOMENT OF THE PRESS, not captured at boot. A
    // browser can enter Ghost mode without reloading, and a handler that closed over
    // the answer would keep writing to disk for the whole session after it did.
    themes.choose(choice, { ghost: isGhost() });
    markTheme();
  });
}

// --------------------------------------------------------- D-159, the language

/**
 * ⭐⭐⭐ HOW EACH SCREEN REDRAWS ITSELF IN THE OTHER LANGUAGE — or that it cannot, in
 * which case the control is not offered while it is showing.
 *
 * ⚠️⚠️ THE TABLE IS THE POINT, NOT THE CONVENIENCE. `paintCopy()` owns a hundred and
 * twenty sentences, which is most of this product — but SEVENTY-THREE element ids are
 * written somewhere else, at the moment a screen is entered or an event lands. A
 * switch that ran `paintCopy()` alone would leave those seventy-three in the language
 * the reader just said they could not read, and it would leave them looking finished.
 *
 * ➡️ **A SCREEN WITH NO ENTRY HERE WOULD HAVE NO HOME TO BE REVIEWED IN** — D-156's
 * finding, one layer out. So this is exhaustive over `SCREENS`, `test/lang.mjs` fails
 * if the two ever disagree, and adding a screen forces somebody to answer for it.
 *
 * ⚠️ `null` IS AN ANSWER AND NOT A GAP. It means *the language cannot be changed from
 * here*, and `only()` hides the control rather than offering one that would half-work.
 * Every one of them is a screen with something in flight; the reason is beside it.
 */
const PAINTED = () => {};

const RERENDER = {
  // `showGate()` dresses the page from whether a link is being carried.
  gate: () => showGate(),
  // It holds a link and nothing typed. Its button may say "copied", which goes back to what it was.
  inapp: () => showInApp(),
  how: PAINTED, // every sentence on it is static
  enter: () => text("enter-note", ""),
  // ⚠️ NOT OFFERED — an unlock is running. `#working-note` is a live progress line that
  // §7.2's key derivation writes as it goes, and it lasts seconds.
  working: null,
  home: () => openHome(),
  // ⚠️⚠️ NOT OFFERED, AND THIS ONE IS A REAL FAULT RATHER THAN CAUTION. `steps` holds
  // the RENDERED STRINGS and `markStep` finds the current one with `steps.indexOf`, so
  // the moment `copy.pairing.step` changes language the active step matches nothing and
  // every step goes dark, mid-pairing, with no error. Offering the control here would
  // ship that. Fixing it means keying the steps by name rather than by text, which is a
  // change to §3's flow and belongs to whoever next touches §3 — not to the language.
  progress: null,
  // ⚠️ NOT OFFERED — §3.6.2's six digits are on screen and the other person is waiting
  // on an answer about them. Nothing that redraws this screen may run while that is true.
  verify: null,
  // ⚠️ THE LOG IS NOT REDRAWN AND MUST NOT BE. `renderLog` re-reads what was STORED, and
  // what was stored is what the other person actually said. The system lines among them
  // were true sentences at the time they were written, and a record is not a rendering.
  chat: async () => {
    if (!openEntry) return;
    paintConversation(openEntry);
    await showConversationState(openEntry);
    showLiveState();
  },
  // ⚠️ NOT OFFERED — `failWith(err)` writes a captured error that is held nowhere, so
  // there is nothing to render it from a second time.
  failure: null,
  // ⚠️ NOT OFFERED — §7.3.1a's wipe is being confirmed with the KEY typed into a field.
  // A menu press must not touch a screen that is one button away from deleting everything.
  panic: null,
  ghost: () => showGhostStart(),
  duplicate: () => showDuplicate(),
  // ⚠️⚠️ NOT OFFERED, AND THE REASON IS NOW A SECURITY ONE RATHER THAN A PRACTICAL ONE.
  // It used to be that `coverNow` needed the reason it was raised with and nothing kept
  // it. Since §4.3 grew a second tier, repainting this screen would clear the PIN field
  // AND reset the count of wrong entries — so a menu press would be an escape from the
  // one gate that drops the keys after five of them.
  covered: null,
  // ⚠️ NOT OFFERED — there is a link half-typed in the field and `openPasteLink()` clears
  // it. Losing what somebody pasted in order to change the language of the label above it
  // is a worse trade than reading that label in English.
  paste: null,
  words: () => showWords(),
  two: null, // two half-typed words, as on `pin-set` below
  savefail: () => showSaveFailed(),
  dormant: () => showDormant(),
  // ⚠️ NOT OFFERED — there are two half-typed PIN fields on this screen and repainting
  // it would empty them. Same trade as `paste` above: losing what somebody has typed in
  // order to change the language of the label over it is the worse of the two.
  "pin-set": null,
  // ⚠️ BOTH ARE OFFERED. Neither holds a typed field, neither is mid-ceremony, and both
  // are disclosures — which are the sentences it matters most that a person can read in
  // their own language before answering. `showQuickOffer` clears its own note, which is
  // D-151's rule: the previous answer belonged to the previous press.
  "quick-offer": () => showQuickOffer(),
  "quick-off": () => showQuickOff(),
  // ⚠️ OFFERED FOR THE SAME REASON AS `quick-off` DIRECTLY ABOVE: no typed field, no
  // ceremony in flight, and it is a disclosure — the kind of sentence it matters most
  // that a person can read in their own language before answering.
  "pin-off": () => showPinOff(),
};

/**
 * Where a press on the name in the bar leads, one entry per screen (Hannu, 30.12.2026: the
 * name goes to the first view, as on any website).
 *
 * ⚠️ IT IS THE SCREEN'S OWN WAY BACK AND NEVER A WAY AROUND A QUESTION. Where the entry is
 * `null` the name is plain text, for the reason beside it. A plain press never loads the page
 * again: that would lose an invite link on the way in, and an open KEY with it.
 */
const BRAND_LEADS = {
  gate: () => showGate(),
  inapp: () => showGate(),
  how: () => leaveHow(),
  enter: () => showGate(),
  working: null, // a KEY is being opened
  home: () => openHome(),
  progress: () => leaveRunning(), // only in a browser that remembers, see below: elsewhere the pairing needs this page
  verify: null, // the six digits wait for an answer
  chat: null, // the bar shows the friend's name and an arrow instead
  failure: () => backToStart(),
  panic: () => leavePanic(),
  ghost: () => leaveGhost(),
  duplicate: null, // a copy of a tab, with one thing to do
  covered: null, // the cover stands in front of the chats
  paste: () => leavePaste(),
  dormant: null, // the chats are open in another tab
  words: () => leaveKeep(),
  two: () => leaveKeep(),
  savefail: () => leaveKeep(),
  "pin-set": () => leavePinSet(), // only where `pinBack` says so
  "quick-offer": null, // a question with two answers
  "quick-off": () => openHome(),
  "pin-off": () => openHome(),
};

const brandLeads = (id) => {
  if (id === "pin-set" && !pinBack) return null;
  if (id === "progress" && !session?.remembered) return null;
  return BRAND_LEADS[id];
};

$("bar-home").addEventListener("click", (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  void brandLeads(shownScreen)?.();
});

/**
 * The tick, on whichever language is actually in force.
 *
 * ⚠️⚠️ IT ASKS `resolve()` AND NOT `current()`, WHICH IS THE OPPOSITE OF `markTheme()`,
 * and the difference is not an inconsistency. `theme.js` has a stored value for every
 * state including "follow the phone", so `current()` always names one of the three. A
 * language has no such third choice: before anybody presses anything `current()` is
 * `null`, and the page is nonetheless in a language — the address put it there, or the
 * browser's own list did. A tick driven by `current()` would show NEITHER option
 * selected on the one visit where the person most needs to see which one they are on.
 *
 * ➡️ It says *which language you are reading*, not *which button you pressed*.
 */
function markLanguage() {
  const now = langs.resolve();
  for (const [id, choice] of [
    ["lang-en", langs.EN],
    ["lang-fi", langs.FI],
  ]) {
    $(id).setAttribute("aria-checked", String(now === choice));
  }
}

/**
 * Put the whole document into the other language, without reloading it.
 *
 * ⚠️⚠️ **NEVER A RELOAD, AND THIS IS THE HARD CONSTRAINT OF THE WHOLE FEATURE.**
 * `K_master` lives in memory and nowhere else — §7.2 is explicit that it is never
 * written down — so `location.reload()` would end the session and ask a signed-in
 * person for their eight words because they pressed a menu item. Everything here is
 * synchronous in-memory work plus, at most, one screen re-reading its own store.
 *
 * ⚠️ THE ORDER IS THE SAME ORDER AS AT BOOT and for the same reason: `setLanguage`
 * rewrites what `copy.js` says, and every line below it renders whatever it says now.
 */
async function switchTo(choice) {
  // ⚠️ `isGhost()` AT THE MOMENT OF THE PRESS, not captured — `markTheme`'s note.
  langs.choose(choice, { ghost: isGhost() });
  setLanguage(choice);
  paintCopy();
  // D-169: `#notices` is above the screens, so `RERENDER` below never reaches it.
  repaintNotices();
  await RERENDER[shownScreen]?.();
}

for (const [id, choice] of [
  ["lang-en", langs.EN],
  ["lang-fi", langs.FI],
]) {
  $(id).addEventListener("click", () => void switchTo(choice));
}

// ⚠️ AND IT CLOSES WHEN ONE OF THE CONVERSATION'S OWN ITEMS IS PRESSED. Those three
// do not all navigate: "Conversations" reaches `only("home")`, which closes it as a
// side effect of the screen changing — but "Give name" stays on the conversation, so
// `only()` returns early at its `id === shownScreen` guard, `barMode()` never runs,
// and the menu would still be hanging open over the answer. Relying on the
// navigation to close it works for two items out of three, which is the worst number.
// ⚠️⚠️ BOUND TO `#menu` AND FILTERED ON `.menu-group button`, NOT BOUND TO THE GROUP.
// Round 19 added a second group and this listener was on `#menu-chat` alone, so the new
// group's item would have left the menu hanging open — the `.rows` trap for the fourth
// time: a rule that lives on the first caller rather than on what the rule is ABOUT.
// The rule is "an item that DOES something closes the menu", and the three theme
// buttons are deliberately outside every group so the tick can be seen to move.
$("menu").addEventListener("click", (e) => {
  if (e.target.closest(".menu-group button")) closeMenu();
});

// A menu closes when somebody presses somewhere else, and when Escape is pressed.
// ⚠️ On `document`, so it fires for the whole app rather than for the bar alone —
// the thing a person presses to dismiss a menu is by definition not in the menu.
document.addEventListener("click", (e) => {
  if (!$("menu").classList.contains("hidden") && !$("menu").contains(e.target)) closeMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMenu();
});

const api = createApi();

// ------------------------------------------------------------------ the session

/**
 * Everything an unlocked identity holds. It is one object so that ending a
 * session is one assignment plus one `close()` — §7.8 is a list of things that
 * must ALL go, and state scattered across module variables is how one of them
 * stays behind.
 *
 * ⚠️ TWO MODES LIVE IN THIS ONE FIELD AND ONLY FOUR OF ITS KEYS ARE COMMON TO
 * BOTH: `mode`, `tabs`, `backend`, `pickleKey` and `messages`. §7.6's Ghost mode
 * has no keys to derive, no IndexedDB, no roster and no quarantine — so a Kept
 * session carries `{ keys, db, vault, roster, quarantine }` and a Ghost one carries
 * `{ ghost }`, and every read of the first set is guarded by the mode.
 *
 * ⭐ The point of the common four is that `flow/message.js`, `flow/live.js` and the
 * chat view never learn which mode they are in: one is handed IndexedDB sealed
 * under `local_key` and the other `sessionStorage` sealed under nothing, and the
 * interface `storage/sessions.js` defined is the same either way.
 */
let session = null; // { mode, tabs, backend, pickleKey, messages, ... }

/**
 * §7.6 has one identity per tab and no `roster_id` to name it with, so its records
 * are named for the mode. ⚠️ THAT IS A TRUE EXEMPTION AND NOT A CONVENIENT ONE, and
 * D-171 exists because the last one was written the other way round: Ghost's store is
 * `sessionStorage`, which is per-tab, so no second identity can reach these names —
 * whereas a channel root, which §4.1.1 exempted for being "one identity's by
 * construction", is held by BOTH ENDS of the channel by construction.
 */
const GHOST_RECORD_SCOPE = "ghost";

/**
 * Whose records these are — the value every stored name carries (ARCHITECTURE §4.1.1).
 *
 * ⚠️ NOT USABLE BEFORE `session` IS SET. The unlock path assigns `session` only after
 * `run()` has returned, and `onDisappeared` can fire inside it — so the paths that run
 * during construction are handed the scope explicitly instead of reaching for this.
 */
const scopeOfRecords = () => session?.recordScope ?? GHOST_RECORD_SCOPE;
let openEntry = null; // the conversation on screen

// §4.3's second tier. All four are per-document and none of them is written anywhere:
// the cover is a screen, and everything it counts dies with the page that raised it.
let coveredFrom = null; // the screen to go back to when the right PIN arrives

/**
 * Whether §4.3 has already been put to this document about a Ghost conversation it did
 * not itself open (2026-09-13).
 *
 * ⚠️ ONE DOCUMENT, ONE ASK. `continueGhost` is reached more than once — at entry, after
 * the PIN screen, and again from `becameLeader` when the tab this one was copied from
 * goes away — and a cover raised at each of those would be three PINs for one reload.
 */
let ghostReopenAsked = false;
let pinWrong = 0; // wrong entries since the cover went up
let coverEntry = null; // §7.5's decoded record for the covered session (D-200), or null
let pinSlowUntil = 0; // Ghost mode only — the instant another try is allowed
let pinAfter = null; // what to run once a PIN has been chosen
let pinBack = null; // the way off `#pin-set` without choosing one, where there is one
let channel = null; // its message flow — this tab's, for SENDING
let seen = new Map(); // channelHash → msg ids already in the log
let pendingJoin = null; // a link this tab arrived with, held until there is a roster

// ------------------------------------------------------- ROADMAP step 9, the tabs

/**
 * Who is delivering, and for which conversations.
 *
 * ⚠️⚠️ ONLY THE LEADER RUNS A `startLive`, AND THAT IS §4.2's RULE RATHER THAN AN
 * ECONOMY. Two tabs streaming one channel is two connections against a per-mailbox
 * budget (§9.2) and two drains against one shared session record — which
 * `storage/db.js` now makes safe and which is still work done twice.
 *
 * ⭐ A FOLLOWER IS NOT A DEGRADED CLIENT. The leader drains into the SAME
 * IndexedDB, so a follower's messages arrive on disk whether or not anything tells
 * it; what the notice supplies is only the moment to re-read. The store is the
 * record and the notice is the hint — the same arrangement §5.3.3 has between the
 * mailbox and the stream, one layer up, and it fails the same safe way: a dropped
 * notice costs a stale screen until the next re-read, never a message.
 */
const streams = new Map(); // channelHash → { live, channel } — leader only
const elsewhere = new Map(); // tab id → channelHash another tab is displaying
let watching = null; // the channelHash THIS tab is displaying

/** This document's name on the notice channel. Never stored, never sent anywhere. */
const TAB_ID = crypto.randomUUID();

/** How often a follower re-reads, in case a notice was dropped. */
const RESYNC_MS = 30_000;

/** How often the leader re-asks who is watching what, so a crashed tab is dropped. */
const ROLL_CALL_MS = 15_000;

/** §4.3's watcher, live only while a session is open. */
let lockWatch = null;

/**
 * What the screen with six KEYs to choose from kept in this browser until 2026-12-31 (§7.4's count of the sets that were drawn). Nobody
 * chooses among KEYs any more (§7.5.4 rule 1), so it goes.
 */
try {
  localStorage.removeItem("lpm.candidate-sets");
  localStorage.removeItem("lpm.setup-sets");
} catch {
  /* a browser that refuses storage has nothing to retire */
}

/*
 * ⚠️⚠️ `replaceChildren()`, NOT `innerHTML = ""`, EVERYWHERE IN THIS FILE, AND IT IS NOT A STYLE PREFERENCE. ARCHITECTURE §6's CSP
 * carries `require-trusted-types-for 'script'`, and assigning to `innerHTML` throws under it, **also the empty string**. A real
 * browser said so on the first click on the deployed site, after the specification had been read as saying the opposite.
 * ➡️ **A CSP IS NOT VERIFIED BY LOADING A PAGE. IT IS VERIFIED BY USING ONE.**
 */

// ------------------------------------------------------------- the front page

const goEnter = () => {
  text("enter-note", "");
  only("enter");
  void paintQuickEntry();
  $("phrase-in").focus();
};
$("go-enter").addEventListener("click", goEnter);

/**
 * The front page, in whichever of its shapes this visit is (feedback 3, D-203, §7.5.4).
 *
 * ⚠️ BOTH SHAPES LEAD TO THE SAME CHAT: `settle` and `continueGhost` follow `pendingJoin` the moment there is somewhere to put a
 * channel. What differs is the question each person has, so what differs is the sentences (`copy.start`, `copy.invited`).
 *
 * ⛔ With `here.trouble` there is no Start and no Join (§7.5.4 rule 5): this browser may hold chats that do not open now, and a
 * button that began again beside them would look as if they had never been there.
 */
function showGate() {
  const arrived = Boolean(pendingJoin);
  const trouble = here.trouble;
  // ⚠️ Only a record that does not open: a store that says nothing may give everything back in a minute.
  const deletable = trouble && here.state === remembered.BROKEN && here.unsaved;
  const words = arrived ? copy.invited : copy.start;
  text("gate-title", trouble ? copy.list.title : words.title);
  text("gate-lead", trouble ? (here.said?.() ?? copy.here.silent) : words.lead);
  text("gate-note", "");
  text("gate-again", copy.here.again);
  text("gate-mine", copy.here.mine);
  text("go-start", words.go);
  text("go-enter", words.withKey);
  text("go-how", arrived ? copy.invited.what : copy.product.title);
  $("go-how").href = document.documentElement.lang === "fi" ? "/fi/how" : "/how";
  text("go-ghost", arrived ? copy.invited.ghost : copy.ghost.title);
  text("gate-delete", copy.ending.unsaved.control);
  show("gate-again", trouble);
  show("go-start", !trouble);
  show("gate-promise", !trouble);
  show("gate-shared", !trouble);
  // ⚠️ A person holding an invitation has one thing to do here. Pasting another one, or
  // deleting everything, is on the front page a tap on the address away.
  show("go-paste", !arrived && !trouble);
  show("go-panic", !arrived && !deletable);
  show("gate-delete", deletable);
  show("gate-mine-row", here.state === remembered.OPENS && !here.empty && !arrived && !trouble);
  /**
   * §7.5.3 / D-200 — the shortcut, for a browser that already holds one.
   *
   * ⚠️ `void` AND NOT AWAITED, and the row is hidden by `paintQuickEntry` before it asks
   * IndexedDB anything. This screen is the first thing the product shows, and it must not
   * wait on a database that may be unopenable in this browser.
   */
  text("gate-quick-go", copy.quick.use);
  void paintQuickEntry();
  only("gate");
}

// ------------------------------------------------------------- §7.5.4, the browser that remembers

/**
 * What this browser holds of its own, as `flow/remembered.js` last found it. ⛔ `K_master` is never put here: it goes to the
 * opening and nowhere else.
 *
 * `empty`: an identity is there and has no chat and no link out, so the front page is the plain one. `trouble`: what is there did
 * not open, and `said` is the sentence for it where there is a better one than `copy.here.silent`.
 */
let here = { state: remembered.NONE, scope: null, unsaved: false, empty: false, trouble: false, said: null };

const nothingHere = () => ({ state: remembered.NONE, scope: null, unsaved: false, empty: false, trouble: false, said: null });

/**
 * Has this browser had chats of its own? In `localStorage`, beside the colour and the language, and it decides one thing: whether
 * a store that does not answer at the front page is worth a sentence. ⛔ Never whether an identity may be made.
 */
const HINT = "lpm.remembered";
function hinted() {
  try {
    return localStorage.getItem(HINT) !== null;
  } catch {
    return false;
  }
}
function hint(on) {
  try {
    if (on) localStorage.setItem(HINT, "1");
    else localStorage.removeItem(HINT);
  } catch {
    /* a browser that refuses storage has nothing to hint at */
  }
}

/** Somebody who has never been here does not wait five seconds for the front page. */
const FIRST_VISIT_MS = 2000;

async function lookHere(withinMs = remembered.ANSWER_MS) {
  const found = await remembered.look({ openDb: () => dbs.openDatabase({ existingOnly: true }), withinMs });
  if (found.error) noteProblem(found.error);
  if (found.state === remembered.NONE) hint(false);
  const empty = here.empty && here.scope === found.scope;
  here = { state: found.state, scope: found.scope, unsaved: found.unsaved, empty, trouble: false, said: null };
  return found;
}

/** The first screen, or the chats: what a visit begins with when this tab is not in Ghost mode. */
async function arrive() {
  const stopWaiting = workingSoon();
  const found = await lookHere(hinted() ? undefined : FIRST_VISIT_MS);
  stopWaiting();
  if (found.state === remembered.OPENS && !pendingJoin) return openRemembered(found, "home");
  found.master?.fill(0);
  here.trouble = found.state === remembered.BROKEN || (found.state === remembered.SILENT && hinted());
  showArrival();
}

/** The front page; in another app's window the friend is first asked to take the link to a real browser. */
function showArrival() {
  if (pendingJoin && here.state === remembered.NONE && insideAnotherApp()) showInApp();
  else showGate();
}

/** "One moment", and only when it is long enough to wonder about. Gives back what stops it. */
function workingSoon() {
  const timer = setTimeout(() => showWorking(false), 400);
  return () => clearTimeout(timer);
}

function showWorking(derives) {
  text("working-note", copy.unlock.working);
  show("working-why", derives); // the sentence about Argon2id, which only a typed KEY waits for
  only("working");
}

/** Open the identity this browser holds, with the `K_master` that `lookHere` took out. */
async function openRemembered(found, then) {
  const stopWaiting = then === "home" ? workingSoon() : () => {};
  try {
    await withIdentity(
      found.master,
      async (s) => {
        if (await s.roster.load()) return;
        // ⛔ Unsaved, so the server has none either and is not asked (§7.5.4 rule 7).
        if (found.unsaved) throw new rosterFlow.RosterFailure("list_unreadable", "§7.5.4: the record is here and its list is not");
        await s.roster.load({ network: true, reason: rosterFlow.SETUP });
      },
      { then, expect: found.scope, onFail: didNotOpen }
    );
  } finally {
    stopWaiting();
  }
}

/** ⛔ Never the KEY screen with "wrong KEY": this person typed nothing, and may not have one. */
function didNotOpen(err) {
  noteProblem(err);
  const written = copy.roster.failure[err?.reason];
  here.trouble = true;
  here.said = typeof written === "function" ? () => copy.roster.failure[err.reason](err.skew) : written ? () => copy.roster.failure[err.reason] : null;
  if (err?.reason === "list_unreadable") here.state = remembered.BROKEN;
  showGate();
}

/** "Back to my chats", and "Try again". */
async function openMine() {
  const found = await lookHere();
  if (found.state === remembered.OPENS) return openRemembered(found, pendingJoin ? "join" : "home");
  here.trouble = found.state !== remembered.NONE;
  showGate();
}
$("gate-mine").addEventListener("click", () => void openMine());
$("gate-again").addEventListener("click", () => void openMine());

/**
 * Start, and Join: into the identity this browser holds, or into a new one if it has none (§7.5.4 rules 4 and 5).
 *
 * ⚠️ One press at a time. The first one takes about a second (Argon2id), and a second press meanwhile would draw a second KEY.
 */
let starting = false;
async function startHere() {
  if (starting) return;
  starting = true;
  const then = pendingJoin ? "join" : "start";
  if (then === "join") paintJoining();
  else paintMaking();
  only("progress");
  try {
    for (let round = 0; round < 2; round++) {
      const found = await lookHere();
      if (found.state === remembered.OPENS) return void (await openRemembered(found, then));
      if (found.state !== remembered.NONE) {
        if (found.error && !hinted()) return cannotKeep();
        here.trouble = true;
        return showGate();
      }
      if (await beginHere(then)) return;
      // Another tab of this browser was faster: open what it made.
    }
    here.trouble = true;
    showGate();
  } finally {
    starting = false;
  }
}
$("go-start").addEventListener("click", () => void startHere());

/** This browser saves nothing, and the front page says so under the button that was pressed. */
function cannotKeep(said = copy.here.noStore) {
  showGate();
  refused("gate-note", said);
}

/**
 * The first chat in this browser: one draw of eight words that nobody is shown yet (§7.5.4 rules 1 and 6). `false` where
 * another tab made one in the same moment.
 */
async function beginHere(then) {
  let holds = false;
  try {
    const db = await dbs.openDatabase({ onBlocked: () => notice("dbblocked", () => ({ body: copy.tabs.blocked, alarm: true })) });
    try {
      holds = await remembered.trial(db);
    } finally {
      db.close();
    }
  } catch (err) {
    noteProblem(err);
  }
  if (!holds) {
    cannotKeep();
    return true;
  }
  let taken = false;
  const phrase = passphrase.generatePhrase();
  await withIdentity(
    phrase,
    async (s) => {
      const record = await remembered.make({ scope: s.recordScope, master: enrolMaster, phrase });
      forgetEnrolMaster(); // the offer that wants it belongs to a typed KEY
      await s.roster.createLocal({ also: [remembered.first(record)] });
    },
    {
      then,
      drawn: true,
      onFail: (err) => {
        if (err?.reason === "identity_exists") return void (taken = true);
        noteProblem(err);
        cannotKeep(err?.reason === "memory" ? copy.unlock.memory : copy.here.noStore);
      },
    }
  );
  return !taken;
}

/** The record does not open, and its words were never saved: nothing of it can be read by anybody any more. */
$("gate-delete").addEventListener("click", async () => {
  if (!confirm(copy.ending.unsaved.ask)) return;
  try {
    const db = await dbs.openDatabase({ existingOnly: true });
    try {
      await vaults.forgetUnreadable(db, here.scope);
    } finally {
      db.close();
    }
  } catch (err) {
    noteProblem(err);
    return refused("gate-note", copy.here.silent);
  }
  await lookHere().then((found) => found.master?.fill(0));
  showGate();
});

// ------------------------------------------------------------- a link opened inside another app

function showInApp() {
  text("inapp-title", copy.inapp.title);
  text("inapp-what", copy.inapp.what);
  text("inapp-first", copy.inapp.first);
  text("inapp-copy", copy.inapp.copy);
  text("inapp-here", copy.inapp.here);
  show("inapp-link", false);
  only("inapp");
}
$("inapp-here").addEventListener("click", () => showGate());
$("inapp-copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(pendingJoin);
    text("inapp-copy", copy.pairing.copied);
  } catch {
    text("inapp-link", pendingJoin);
    show("inapp-link");
    text("inapp-copy", copy.pairing.copyManually);
  }
});

// A link with an address of its own (`/how`), so that a search engine can follow it. Here a plain
// press opens the app's own screen instead: leaving the page would lose an invite link on the way.
$("go-how").addEventListener("click", (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  openHow(null);
});
$("menu-how").addEventListener("click", () => {
  if (HELPED.has(shownScreen) && !dormant && !ghostInert) openHow(shownScreen);
});
$("how-back").addEventListener("click", () => leaveHow());

function openHow(from) {
  howFrom = from;
  text("how-back", from ? copy.notices.close : copy.nav.toStart);
  only("how");
}

/** Back to what was there. Nothing was taken down meanwhile, so the chat went on, and so did a wait for the friend. */
function leaveHow() {
  const from = howFrom;
  howFrom = null;
  if (!session || !from) return showGate();
  if (from === "home") return void openHome();
  only(from);
  if (from === "chat") toNewest(); // a message may have come while the help was read
}
$("back-gate").addEventListener("click", () => showGate());

$("unlock").addEventListener("click", async () => {
  const typed = $("phrase-in").value;
  if (!typed.trim()) return;
  typedTheKey = true;
  await withIdentity(typed, async (s) => {
    // The cache first, the network only if there is nothing here (§7.3.3): a
    // launch that fetched would make `roster_id` a daily signal.
    if (!(await s.roster.load())) await s.roster.load({ network: true, reason: rosterFlow.SETUP });
  });
  if (session) $("phrase-in").value = ""; // after a mistake it stays, to be put right; once it has opened the chats it has no business in the page
});

// ------------------------------------------------------------- opening a session

/**
 * Derive the identity, open the stores, and hand the caller a session.
 *
 * ⚠️ THE 404 BRANCH IS THE ONE THAT MATTERS (§7.2). A mistyped phrase and a
 * genuinely new identity are the same response, so this path says "try again" and
 * never quietly creates anything. The other direction is handled by the server: a
 * create against an existing identifier is refused rather than overwriting it.
 *
 * `then`: "home" for the list, "start" for a new chat, "join" for the link that is held. The browser that remembers (§7.5.4) comes
 * through here too: with `expect`, the scope its record names, or with `drawn`, for a KEY that was drawn a moment ago. `onFail`
 * takes what goes wrong instead of the KEY screen, which is no place for somebody who typed nothing.
 */
async function withIdentity(secret, run, { then = "home", expect = null, drawn = false, onFail = null } = {}) {
  const proved = expect === null && !drawn; // a person typed the KEY, or gave their passkey
  if (proved) showWorking(typeof secret === "string");
  // §4.2.2: whether this document is a client is decided fresh for each session. A
  // flag left `true` from a previous one would make `heard()` ignore every notice
  // for the life of the tab, silently.
  dormant = false;
  if (expect === null) await new Promise((r) => setTimeout(r, 20)); // let the panel paint before Argon2id

  let opened = null;
  try {
    // ⚠️⚠️ TWO WAYS IN AND ONE SESSION OUT. A string is the eight words and costs
    // §7.2's Argon2id; a `Uint8Array` is `K_master` itself, unwrapped by §7.5 from
    // behind this device's own check, and costs five HKDF calls. Everything after this
    // line is identical on purpose — a quick unlock that reached a different session
    // shape would be a second product with half the guards.
    //
    // ⚠️ `enrolMaster` IS FILLED ON BOTH PATHS AND EMPTIED BY `forgetEnrolMaster`. The
    // offer to enrol is made after this function has returned, and §7.5 wraps
    // `K_master` — so the one copy that exists is the one taken here, and every exit
    // from the offer destroys it.
    forgetEnrolMaster();
    const keys =
      typeof secret === "string"
        ? await rosterFlow.identity(secret, (bytes) => (enrolMaster = bytes))
        : await rosterFlow.identityFrom(secret, (bytes) => (enrolMaster = bytes));
    const db = await dbs.openDatabase({
      // ⚠️ BOTH OF THESE ARE MULTI-TAB, AND NEITHER MAY BE SWALLOWED. `blocked`
      // means another tab is holding an older version open and this one will never
      // start; `versionchange` means another tab is trying to upgrade and cannot
      // until this one lets go. Unhandled, the first is a blank screen and the
      // second makes the release uninstallable for anyone with two tabs open.
      onBlocked: () => notice("dbblocked", () => ({ body: copy.tabs.blocked, alarm: true })),
      onVersionChange: () => void haltWith(copy.tabs.upgraded),
      // ⚠️ ARCHITECTURE §4.2.3. Not an error and not an event — a level, raised while
      // the shared store is not answering and lowered when it does.
      onSlow: (slow) => void storeStalled(slow),
    });
    // ⚠️⚠️ WHICH IDENTITY'S RECORDS THESE ARE, SAID IN THE NAME AND NOT ONLY IN THE
    // KEY THEY ARE SEALED UNDER (D-170). One browser is one database; `vault` makes
    // a record unreadable to another identity and does nothing to stop one
    // addressing it. Two records were named for the browser rather than the
    // identity, and both faults were the same fault: the quarantine list threw on
    // the unlock path, and the in-flight pairing record was overwritten.
    const recordScope = await vaults.identityDigest(keys.rosterId);
    // §7.5.4 rule 3: what opened is the identity the record names, or nothing is shown.
    if (expect !== null && recordScope !== expect) {
      db.close();
      throw new rosterFlow.RosterFailure("list_unreadable", "§7.5.4 rule 3: the record holds another identity's K_master");
    }
    // §7.5.4 rule 17: a tab that wakes up after its identity was ended writes nothing back, and says why.
    const vault = vaults.openVault({
      db, localKey: keys.localKey, scope: recordScope,
      onEnded: () => void haltWith(copy.roster.failure.identity_ended),
    });
    // ⚠️ Only for a KEY or a passkey: a browser that opens by itself must not undo an ending.
    if (proved) await vault.reopen();
    const quarantine = quarantineFlow.openQuarantine({ storage: vault.conversation, scope: recordScope });
    const roster = rosterFlow.openRoster({
      api,
      keys,
      storage: vault.conversation,
      durable: vault.durable,
      onDisappeared: (change) => absorb(change, quarantine, vault, recordScope),
    });
    // ⚠️⚠️ ASKED BEFORE `openTabs` AND NOT AFTER — ARCHITECTURE §4.2.2. Since §4.2.1 a
    // visible tab steals leadership as it is constructed, so asking afterwards would
    // always find the writer lock held by this very document. This is the last instant at
    // which the question "is somebody else already running this identity?" has an answer.
    const scope = await tabsFlow.scopeFor(keys.rosterId);
    const alreadyLive = await tabsFlow.anotherClientIsLive(scope);
    const tabs = tabsFlow.openTabs({
      scope,
      dormant: alreadyLive,
      onLeader: (is) => void (is ? becameLeader() : stoodDown()),
      onNotice: (message) => void heard(message),
      // §7.8 step 3, receiving end: another tab ended, so this one does too — the
      // whole ordering, minus the broadcast and the wait it must not repeat.
      onEnd: () => void endBecauseAnotherTabDid(),
    });
    opened = {
      mode: "kept",
      keys, db, vault, roster, quarantine, tabs, recordScope,
      backend: vault.conversation,
      pickleKey: keys.pickleKey,
      messages: vault.messages,
    };
    await run(opened);
    session = opened;
    // §7.5.4: read from the store and not from the way in: a typed KEY may be the one this browser holds. ⚠️ Before the PIN, whose answer depends on it.
    session.remembered = (await remembered.scopeIn(db)) === recordScope;
    // §4.3's second tier, read before the watcher below is armed. `attempt` is used
    // rather than `get` so that another identity's record in this browser is not read as
    // "no PIN yet" and quietly overwritten.
    session.pinRecord = await readPinRecord();
    // ⚠️ READ RATHER THAN REMEMBERED FROM THE WAY IN. A quick unlock proves a record
    // exists; a KEY unlock says nothing either way, and both arrive here. One read
    // answers for both, and it is the store that answers.
    session.quickOn = (await session.vault.unlock.read(session.recordScope)) !== null;
    session.keep = await readKeep();
    // Until the words are saved this browser has the only copy, so it is asked not to clear it when the device runs out of room. The answer
    // is not shown (ARCHITECTURE.md §4.2: it says little). ⚠️ Not in Firefox, which would put a question of its own on the screen.
    if (session.remembered && isUnsaved() && !/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.().catch(noteProblem);
    if (session.remembered) {
      here = { state: remembered.OPENS, scope: recordScope, unsaved: isUnsaved(), empty: false, trouble: false, said: null };
      hint(true);
    }
    if (proved) await vault.durable.delete(triesName(recordScope)); // the KEY is the answer to a forgotten PIN
    if (leaderDeferred) {
      leaderDeferred = false;
      await becameLeader();
    }
    // §4.3, started only now: a watcher armed before the session exists would fire
    // into `lockNow` with nothing to lock.
    //
    // ⚠️⚠️ BOTH TIERS, AND THE LONG ONE IS PASSED EVERY TIME. `watchIdleness` treats an
    // absent `onLock` as a deliberate statement that this mode has nothing to lock to —
    // true of Ghost and false here — so a change that dropped it would silently remove
    // the only gate that takes the derived keys out of memory.
    //
    // §7.5.4 rule 14 is the other mode with nothing to lock to: a browser that holds the KEY would open again by itself.
    lockWatch = lockFlow.watchIdleness({
      onCover: coverDue,
      ...(session.remembered ? {} : { onLock: (reason) => void lockNow(reason) }),
    });

    // ⚠️⚠️ ARCHITECTURE §4.2.2, AND IT COMES BEFORE THE JOIN DELIBERATELY. Another
    // client of this identity was already delivering when this document opened, so this
    // one declines to be a second rather than race it.
    //
    // ⚠️⚠️ IT ALSO COMES BEFORE THE TWO SWEEPS BELOW, WHICH IT DID NOT UNTIL §4.2.3.
    // Rule 1 says a dormant document "writes nothing to the store", and these two lines
    // were a whole expiry pass over `messages` and another over the quarantine, run by
    // the one document in the browser that has just been told it is not the client. On a
    // phone that document is about to be backgrounded and frozen, and §4.2.3's measured
    // hazard is precisely a store operation caught in flight when that happens —
    // **which nothing, afterwards, can release**. The live tab sweeps; this one has no
    // business doing it twice, and every transaction it does not start is one it cannot
    // be frozen holding.
    if (alreadyLive && !pendingJoin && then === "home") {
      await showDormant();
      return;
    }

    // §7.5.4 rule 15: the cover comes first, and everything below waits behind it. Nobody has shown yet who they are.
    const goOn = () => settle({ alreadyLive, then });
    if (expect !== null && session.pinRecord) await coverAtOpening(goOn);
    else await goOn();
  } catch (err) {
    // ⚠️ READ BEFORE THE CLOSE, USED AFTER IT. `recordScope` is a prefix of a hash of
    // `roster_id` and no part of `K_master`, so holding it across a failed unlock
    // discloses nothing — and it is the only thing the way out below needs, because
    // deleting a record by name needs no key. That is the whole reason there can be
    // a way out at all: the person is locked out precisely because `local_key` will
    // not open these rows.
    const scope = opened?.recordScope ?? null;
    if (session !== null && session === opened) await stopEverything();
    opened?.tabs?.close();
    opened?.db?.close();
    if (onFail) return void onFail(err);
    only("enter");
    void paintQuickEntry();
    refused("enter-note", describeIdentity(err));
    if (err?.reason === "record_unreadable" && scope) offerToForgetLocalHistory(scope);
  }
}

/**
 * What an opened identity does next, once nothing stands in front of it. Every way in ends here: a typed KEY, a passkey, and the
 * browser that remembers, whose PIN comes before it.
 */
async function settle({ alreadyLive, then }) {
  const { vault, recordScope, db, tabs } = session;
  // ⚠️⚠️ D-170's TWO MIGRATIONS, AND THEY ARE BELOW THE DORMANT RETURN ON PURPOSE.
  // §4.2.2 rule 1 says a dormant document "writes nothing to the store", and these
  // write — so they belong here, with the other once-per-open housekeeping, and not
  // beside the construction they are about. Each moves ONE record from a name every
  // identity in this browser shared onto this identity's own, and each leaves a
  // record it cannot open exactly where it is, because that record is another
  // identity's and not this one's to remove.
  await quarantineFlow.adoptLegacy(vault.conversation, recordScope);
  await flow.adoptLegacyInFlight(vault.conversation, recordScope);
  // D-171's third: the session record and the closed marker were named for the
  // CHANNEL, and §3 gives both ends of a channel the same root. Unlike the two
  // above there is no fixed name to look for, so it lists.
  await store.adoptLegacyChannelRecords(db, vault.conversation, recordScope);

  // §6.6 and §7.3.1a, both on the same occasion and for the same reason: these
  // are the only two timers in the client, they both need `local_key`, and the
  // app being opened is the only moment there is one. Nothing expires while the
  // app is closed, which is why the copy says "the next time you open this".
  await vault.messages.sweep(epochs.nowSeconds());
  await forgetExpiredQuarantine();

  // ⚠️⚠️ AN INVITATION TAKES THIS TAB OVER; IT IS NEVER HANDED ACROSS (§4.2.2 rule 3,
  // rewritten — D-128). The rule said the opposite until it was tested on a phone: the
  // arriving tab passed the link to the running one AND kept a copy for the case where
  // the running one was frozen and never heard. When it was NOT frozen it heard, and
  // consumed §2.1's single-use link — so "Move it to this tab" then followed an
  // invitation that had already been spent, and refused.
  //
  // ⭐ THE REPAIR IS NOT AN ACKNOWLEDGEMENT, IT IS HAVING NOTHING TO ACKNOWLEDGE.
  // A link that is only ever in one document cannot be spent twice, and no protocol
  // between the tabs has to be right for that to hold. It is also what the person
  // means: pointing a camera at a code is an instruction addressed to the tab that
  // opened, which is the tab they are looking at.
  //
  // The one-live-client invariant is kept, not broken — the other tab is displaced,
  // not joined. `wake()` is the same call the button makes, so the invited path and
  // the pressed path are one path.
  if (alreadyLive) {
    tabs.announce("takeover");
    tabs.wake();
  }

  // §7.5.4 rule 10: a save that did not finish goes on by itself, once at each opening, whatever the opening is for.
  if (isUnsaved() && session.roster.saving) void finishSaving();

  // ⚠️ A JOINER NEEDS AN IDENTITY TOO AND THE LINK CANNOT WAIT LONG: §3's
  // session lives a day, and a channel root with nowhere to be written is
  // a conversation that disappears when the tab closes. So the link is held
  // until there is a roster, and followed the moment there is one.
  if (pendingJoin) {
    const link = pendingJoin;
    pendingJoin = null;
    if (await clearTheWay(link)) {
      pairingRun = runJoin(link);
      return;
    }
  } else if (then === "start" && !(await flow.loadInFlight(pairingStore(), { api }))) {
    pairingRun = runInitiate();
    return;
  }
  // §3.4.1b rule 7, and this line is the earliest it can go. `local_key` exists
  // now for the first time, so the sealed pairing record is readable for the first
  // time — before this point there is nothing to offer because nothing can be read.
  //
  // ⚠️ AFTER `pendingJoin` AND NOT BEFORE. A link the person has just followed is
  // an instruction; a record found on disk is a question. The instruction wins, and
  // `join` reuses the record itself when the two are the same pairing.
  //
  // §7.5.4 rule 19: in a browser that remembers it is not a question either.
  if (session.remembered) return carryOn();
  await offerToResume();
  await openHome();
}

/**
 * An unfinished pairing goes on by itself (§7.5.4 rule 19). Where there is no chat yet it is all there is, so it gets the screen,
 * and the link that nobody has opened is on it again. Otherwise it runs behind the list, with a line there that leads to it.
 */
async function carryOn() {
  if (await flow.loadInFlight(pairingStore(), { api })) {
    const quiet = session.roster.channels().length > 0;
    pairingRun = runResume({ quiet });
    if (!quiet) return;
  }
  await openHome();
}

/**
 * §7.3.2's mark will not open, so this device cannot perform the rollback check and
 * refuses to go on. The refusal is right; being unable to do anything about it is not.
 *
 * ⛔⛔ THE BUTTON DELETES A SECURITY PROTECTION AND THE PANEL SAYS SO IN THE WORDS
 * `ending.thoroughConfirm` USES FOR THE SAME LOSS (D-170). It is offered rather than
 * done, and the alternative to offering it is a person permanently unable to open
 * their own KEY in this browser with no way to find out why — which is what Hannu
 * met, and the only way out he had was a diagnostic page nobody else has.
 *
 * ⚠️ IT REACHES FOR THE DATABASE DIRECTLY, AND HAS TO. There is no session: the
 * unlock threw, `K_master` is gone with it, and no vault can be opened. `db.delete`
 * needs neither — only the name, which contains this identity's digest and so is
 * this identity's row and nobody else's.
 *
 * ⚠️ A PANEL AND NOT A LINE OF TEXT, so that D-169's rule holds: it is built by a
 * function, so `repaintNotices()` can say it again in the other language.
 */
function offerToForgetLocalHistory(scope) {
  notice("damaged", () => ({
    body: copy.unlock.damaged.body,
    alarm: true,
    actions: [
      {
        note: copy.unlock.damaged.note,
        buttons: [
          {
            label: copy.unlock.damaged.control,
            onClick: async () => {
              let db = null;
              try {
                db = await dbs.openDatabase();
                await rosterFlow.forgetLocalHistory(db, scope);
                clearNotice("damaged");
                text("enter-note", copy.unlock.ask);
              } catch (err) {
                noteProblem(err);
                refused("enter-note", describeIdentity(err));
              } finally {
                db?.close();
              }
            },
          },
        ],
      },
    ],
  }));
}

// ------------------------------------------------------------- §7.6 Ghost mode

/**
 * Open — or resume — a Ghost session in this document.
 *
 * ⚠️⚠️ IT NEVER OPENS INDEXEDDB, AND THAT IS THE ONE LINE OF THIS FUNCTION THAT
 * §7.6 ACTUALLY REQUIRES. "No IndexedDB, no `localStorage`, no Cache Storage, no
 * cookie" is a rule about what may EXIST, not only about what may be written: an
 * empty database created and left behind is an origin-scoped artefact that outlives
 * the tab, in the mode whose entire claim is that nothing does. So the Kept path's
 * `openDatabase` is not called here rather than called and left unused.
 *
 * ⚠️ THE ORDER IS: ADOPT THE ID, THEN ASK WHO ELSE IS RUNNING. `openGhost` mints
 * only what is missing, so a duplicated tab — which was handed a copy of this
 * storage — adopts the existing id and writes nothing, which is what makes the
 * census below able to see it at all.
 */
async function enterGhost() {
  const ghost = await ghostFlow.openGhost({});
  const tabs = tabsFlow.openTabs({
    scope: ghost.scope,
    onLeader: (is) => void (is ? becameLeader() : stoodDown()),
    onNotice: (message) => void heard(message),
    onEnd: () => void endBecauseAnotherTabDid(),
  });

  session = {
    mode: "ghost",
    ghost, tabs,
    recordScope: GHOST_RECORD_SCOPE,
    backend: ghost.store,
    pickleKey: ghost.pickleKey,
    messages: ghost.messages,
    root: null, // the channel root's bytes, once there is one — §7.8 step 2 wipes it
    pinRecord: null, // §4.3's second tier — filled in immediately below
  };
  session.pinRecord = await readPinRecord();

  // ⚠️⚠️ §7.6's DUPLICATED TAB, AND THE CENSUS IS WHAT SEES IT. `sessionStorage` is
  // per-tab, so two Ghost tabs never contend — but "Duplicate tab" hands the new
  // document a COPY, and a copy is not a conflict: both hold the same Olm session,
  // advance it independently, and store into two areas that never meet. The
  // conditional write that closes this for Kept mode has no shared record to compare
  // against and cannot see it. What CAN see it is that the two documents are
  // same-origin and now share this session's lock name.
  //
  // ⭐ The census is being used at the OPPOSITE END of the session from the one it
  // was built for: §7.8 step 4 asks "is anyone still here?" while this asks "was
  // anyone already here?" — the same question, and the same answer, from the other
  // side. `null` still means the browser cannot answer, and still may not be read
  // as the comfortable value.
  const live = await tabs.census();
  if (live !== null && live > 1) {
    await showDuplicate();
    return;
  }
  await continueGhost();
}

/**
 * The Ghost session may run: resume its conversation, follow a link, or offer one.
 *
 * ⚠️ IT IS SEPARATE FROM `enterGhost` BECAUSE IT IS REACHED TWICE. The second time
 * is from `becameLeader`, when the document this one was copied from has gone away
 * — at which point this tab is no longer a copy of anything running, and it holds
 * the only remaining copy of the conversation.
 */
async function continueGhost() {
  const { ghost } = session;
  ghostInert = false;

  // ⚠️⚠️ §4.3's SECOND TIER IS MANDATORY AND THIS IS WHERE GHOST MODE MEETS IT — before
  // a conversation exists, rather than after. ⭐ The placement is the same argument
  // `openConversation` makes about arming the watcher: *"the screen it would cover is the
  // one holding a single-use link the person is trying to send."* A PIN demanded at that
  // moment would stand between somebody and the one act this mode exists for; demanded
  // here it costs a calm minute before anything is at stake.
  if (!session.pinRecord) {
    await showPinSet(continueGhost);
    return;
  }

  await ghost.messages.sweep(epochs.nowSeconds()); // §6.6, on the only occasion there is

  const entry = await ghost.channel();
  if (entry) {
    /**
     * ⭐⭐⭐⭐ §4.3's COVER IS IN THE HEAP AND §7.6's SESSION IS NOT, WHICH MADE A RELOAD
     * A FREE WAY PAST THE PIN (2026-09-13, Hannu's Opera report — *"was covered the
     * entire night but was still open today and I did not need to type any PIN"*).
     *
     * `ARCHITECTURE.md` §4.3 states that the thresholds "govern only a page that is
     * still alive" and treats that as costless, because a reload costs the eight words.
     * **It does in Kept mode. Ghost mode has no eight words**, so reload → press Ghost →
     * the conversation is back, and the PIN chosen for exactly this case is never asked.
     * ➡️ **A GUARANTEE THAT LEANS ON A SECOND MECHANISM IS ONLY AS TRUE AS THAT
     * MECHANISM'S PRESENCE IN EVERY MODE** — the same shape as D-200 one tier down.
     *
     * ⚠️ THE COVER GOES UP BEFORE THE CONVERSATION IS BUILT, NOT OVER IT. `coverLifted`
     * reaches `backToStart()`, which opens it — so nothing of it is rendered until the
     * PIN is right. That is why `from` exists on `coverNow`.
     */
    if (!ghostReopenAsked && ghost.resumed && session.pinRecord) {
      ghostReopenAsked = true;
      coverNow(lockFlow.REOPENED, { from: "chat" });
      return;
    }
    if (pendingJoin) {
      // One conversation per Ghost session (§7.6 describes one root and one role),
      // so a link arriving in a tab that already has one has nowhere to go. Saying
      // so beats silently ignoring it or silently replacing what is here.
      pendingJoin = null;
      notice("ghostbusy", () => copy.ghost.linkElsewhere);
    }
    await openConversation({ ...entry, rootBytes: b64uDecode(entry.root, "channel root") });
    return;
  }
  if (pendingJoin) {
    const link = pendingJoin;
    pendingJoin = null;
    await runJoin(link);
    return;
  }
  await showGhostStart();
}

/** A browser that cannot count its tabs says so before a Ghost chat begins, by either door. */
function warnNoCensus() {
  if (!session.tabs.capabilities.census) notice("nocensus", () => copy.ghost.noCensus);
}

async function showGhostStart() {
  text("ghost-what", copy.ghost.what);
  text("ghost-cost", copy.ghost.cost);
  text("ghost-not-erased", copy.ghost.notErased);
  text("ghost-start", copy.ghost.start);
  // Where there is no census this check cannot be made at all — §7.6 records that
  // as a residual rather than solving it, so the app says which of the two it is
  // instead of showing nothing and implying the stronger one.
  warnNoCensus();
  only("ghost");
}

/**
 * This document is a copy of one that already has the conversation. It is INERT.
 *
 * ⚠️⚠️ INERT, NOT A FOLLOWER, AND THE DIFFERENCE IS THE WHOLE OF §7.6's RESIDUAL.
 * A Kept-mode tab without the leader lock is a perfectly good client: the leader
 * drains into the same IndexedDB, so its messages arrive on disk whether or not
 * anything tells it — "the store is the record and the notice is the hint" (§4.2).
 * A duplicated Ghost tab shares NO store with the tab it was copied from. There is
 * no record for it to re-read and nothing it could write that the other document
 * would ever see, so the only correct amount of work for it to do is none.
 */
async function showDuplicate() {
  ghostInert = true;
  text("dup-body", copy.ghost.duplicated);
  text("dup-end", copy.ghost.duplicatedEnd);
  text("dup-end-note", copy.ghost.duplicatedEndNote);
  only("duplicate");
}

/** This document stood down as a duplicate and has not been promoted (§7.6). */
let ghostInert = false;

// ------------------------------------------- ARCHITECTURE §4.2.2, one live client

/**
 * This document declined to be a client, because another one was already delivering.
 *
 * ⚠️⚠️ IT IS NOT THE GHOST DUPLICATE ABOVE, AND THE DIFFERENCE IS WHAT EACH ONE CAN
 * RECOVER FROM. A duplicated Ghost tab shares no store with the document it was copied
 * from, so there is nothing it could ever be promoted to and its only honest control is
 * "remove this copy". A dormant Kept tab shares everything — the same database, the same
 * conversations, the same identity — so it is one button away from being the live one,
 * and that button is the difference between a rule and a trap.
 */
let dormant = false;

/**
 * Say that the conversation is open elsewhere, and offer to move it here.
 *
 * ⚠️ THE SECOND SENTENCE IS THE IMPORTANT ONE. "It is open in another tab" is a true
 * statement that leaves a person hunting through ten tabs on a phone; the control is what
 * makes it an answer rather than an observation.
 *
 * ⚠️ THIS SCREEN IS NEVER REACHED CARRYING AN INVITATION (D-128). A document opened by
 * an invitation takes the identity over instead — see `withIdentity` — so there is no
 * second wording here, and no link stashed anywhere waiting to be spent twice.
 */
async function showDormant() {
  dormant = true;
  // ⚠️⚠️ D-168 — A DORMANT DOCUMENT STOPS BEING A WITNESS, and this is the one funnel every
  // path into dormancy goes through. Rule 1 says it writes nothing and touches `roster_id`
  // not at all, so its copy of the roster version stops being current the moment it gets
  // here; the difference it would find on waking is the OTHER TAB, which the panel below
  // has just named and offered a control for. `probe-elsewhere-tabs.mjs` measured it firing.
  if (session?.roster) session.roster.forgetBaseline();
  text("dormant-title", copy.tabs.dormantTitle);
  prose("dormant-body", copy.tabs.dormantBody);
  text("dormant-why", copy.tabs.dormantWhy);
  text("use-here", copy.tabs.useHere);
  only("dormant");
}

/**
 * The other tab asked to take over — §4.2.2 rule 2, receiving end.
 *
 * ⚠️ `standAside()` releases leadership, which reports through `onLeader(false)` and so
 * stops this tab's streams by the same path a steal does. Nothing is cleared and nothing
 * is ended: this document is stepping back, not leaving.
 */
async function becomeDormant() {
  if (!session || dormant) return;
  session.tabs.standAside();
  afterCover = null; // what waited behind a cover is the other tab's now
  // §7.5.4 rule 19: the tab that takes over carries the pairing on, and it cannot be finished in two.
  if (session.remembered) stopPairing("switching");
  clearPairingSurface();
  await showDormant();
}

/**
 * "Use this tab instead" — §4.2.2 rule 2, sending end.
 *
 * ⚠️ THE OTHER TAB IS TOLD FIRST AND THE LOCK IS STOLEN SECOND, and the order is a
 * courtesy rather than a requirement: a tab that hears the notice stands down cleanly,
 * and a tab that is frozen and hears nothing is displaced by the steal anyway. Relying on
 * the notice alone is what would fail, because the commonest reason to press this button
 * is that the other tab has stopped running.
 */
async function useThisTab() {
  if (!session || !dormant) return;
  const move = async () => {
    session.tabs.announce("takeover");
    session.tabs.wake();
    dormant = false;
    // The other tab may have added a chat since, or saved the words, or begun to (§7.5.4 rule 10).
    await session.roster.load();
    here.unsaved = isUnsaved();
    session.keep = await readKeep();
    if (isUnsaved() && session.roster.saving) void finishSaving();
    if (session.remembered) await carryOn();
    else await openHome();
    if (!pendingJoin) return;
    const link = pendingJoin; // it was opened in this tab while it stood aside
    pendingJoin = null;
    await followLink(link);
  };
  // §7.5.4 rule 15: a tab that takes over is an opening like the others. ⛔ The store is asked, and not this tab: the other one may have set
  // the PIN, or changed it, after this one stepped aside.
  try {
    session.pinRecord = await readPinRecord();
  } catch (err) {
    return void haltWith(describeIdentity(err));
  }
  if (session.remembered && session.pinRecord) await coverAtOpening(move);
  else await move();
}

const isGhost = () => session?.mode === "ghost";

/** §7.5.4: this browser has the only copy of the list, because the words are not saved yet. An ending is for good then. */
const isUnsaved = (s = session) => s?.mode === "kept" && s.roster.authority === rosterFlow.LOCAL;

// ------------------------------------------- §7.5.4 rules 9 to 13: the person saves the 8 words

/**
 * What this browser remembers of the question "Keep this chat?": `both`, both people have written in some chat here, and `no`, the
 * person said "Not now". After `no` the chat does not ask again, and the box in the list stays (Hannu, 31.12.2026).
 */
const keepName = (scope) => `lpm.keep.${scope}`;
const readKeep = async () =>
  (session.remembered && isUnsaved() && (await session.vault.durable.attempt(keepName(session.recordScope))).value) || {};
async function noteKeep(what) {
  session.keep = { ...session.keep, ...what };
  await session.vault.durable.set(keepName(session.recordScope), session.keep).catch(noteProblem); // then it asks once more, no worse
}

/** The card in the chat. It comes when both have written, which is when there is something to lose. */
async function paintKeepCard(entry) {
  const going = session;
  if (isUnsaved()) {
    const log = await going.messages.list(await rosters.rootHash(rootBytesOf(entry)));
    if (session !== going || openEntry !== entry) return; // the person has gone on, and that chat asks for itself
    const both = log.some((m) => m.dir === "out") && log.some((m) => m.dir === "in" && !m.failure);
    if (both && !session.keep.both) await noteKeep({ both: true });
    if (both && !session.keep.no && !$("composer").classList.contains("hidden")) {
      if (!$("chat-keep").classList.contains("hidden")) return;
      show("chat-keep", true);
      return toNewest(); // the card takes room from the messages, and the newest one is what was being read
    }
  }
  show("chat-keep", false);
}

const paintKeepBox = () => show("home-keep", isUnsaved() && Boolean(session.keep?.both));

/** The chat that was open when the person went to save the words: the way back leads there. */
let keepFrom = null;

async function showWords() {
  if (!isUnsaved()) return wordsGone();
  if (shownScreen === "chat") keepFrom = openEntry;
  else if (shownScreen === "home") keepFrom = null;
  const words = await remembered.wordsHeld(session.db, session.recordScope);
  if (!session || dormant) return; // another tab took over, or was locked, while the store was read
  if (!words || !isUnsaved()) return wordsGone(); // or a save came to its end
  text("words-title", copy.keep.words.title);
  text("words-lead", copy.keep.words.lead);
  text("words-once", copy.keep.words.once);
  text("words-old", copy.keep.words.old);
  text("words-nobody", copy.keep.words.nobody);
  text("words-go", copy.keep.words.go);
  text("words-not", copy.keep.notNow);
  only("words");
  // A space after each, so that what is selected and copied is the KEY as it is typed.
  $("words-list").replaceChildren(...words.split(" ").map((w) => Object.assign(document.createElement("li"), { textContent: `${w} ` })));
}

/** The words are not in this browser any more, because another tab has saved them. */
async function wordsGone() {
  await session.roster.load();
  here.unsaved = isUnsaved();
  await leaveKeep();
  notice("keptelsewhere", () => copy.keep.elsewhere);
}

async function leaveKeep() {
  const entry = keepFrom;
  keepFrom = null;
  if (entry) await openConversation(entry);
  else await openHome();
}

let asking = [0, 1]; // the positions of the two words that are asked for

function showTwo() {
  asking = remembered.twoOf(passphrase.PHRASE_WORDS);
  text("two-title", copy.keep.two.title);
  text("two-lead", copy.keep.two.lead);
  text("two-a-label", copy.keep.two.word(asking[0] + 1));
  text("two-b-label", copy.keep.two.word(asking[1] + 1));
  text("two-note", "");
  text("two-only", copy.keep.two.only);
  text("two-server", copy.keep.two.server);
  text("two-go", copy.keep.two.go);
  text("two-back", copy.keep.two.back);
  only("two");
  $("two-a").focus();
}

/** Rule 11: two of the words, and then the save. ⚠️ They are read from the store again, and never kept in this page. */
async function checkTwo() {
  const words = (await remembered.wordsHeld(session.db, session.recordScope))?.split(" ");
  if (!session || dormant) return;
  if (!words) return wordsGone();
  for (const [i, field] of ["two-a", "two-b"].entries()) {
    if (passphrase.canonicalText($(field).value) === words[asking[i]]) continue;
    refused("two-note", copy.keep.two.wrong(asking[i] + 1));
    $(field).focus();
    return;
  }
  await saveList();
}

/**
 * Rule 9, with the record without its words in the transaction of the switch. False when this tab is not the one to say so any more:
 * another tab can take the chats over while the server is answering. That tab finishes the save too, and hears "saved".
 */
async function promoteList() {
  const going = session;
  await going.roster.promote({ also: await remembered.withoutWords(going.db, going.recordScope) });
  if (session !== going) return false;
  here.unsaved = isUnsaved();
  session.keep = {};
  await going.vault.durable.delete(keepName(going.recordScope)).catch(noteProblem);
  session.tabs.announce("saved", { id: TAB_ID });
  return !dormant;
}

let saveTrouble = null; // why the last save did not finish, for the page that says so
let promoting = false; // one save at a time in this tab: the one that goes on by itself, or the one that was pressed
let promotion = null; // the save itself, for a deletion that has to wait for its end

async function saveList() {
  if (promoting) return;
  promoting = true;
  text("working-note", copy.keep.saving);
  show("working-why", false);
  only("working");
  try {
    if (await (promotion = promoteList())) await showPinSet(leaveKeep, "", { saved: true });
  } catch (err) {
    noteProblem(err);
    saveTrouble = err;
    if (session && !dormant) showSaveFailed();
  } finally {
    promoting = false;
  }
}

function showSaveFailed() {
  text("savefail-title", copy.keep.failTitle);
  text("savefail-what", copy.keep.failWhat);
  text("savefail-why", sentenceFor(saveTrouble));
  text("savefail-again", copy.here.again);
  text("savefail-back", copy.here.mine);
  only("savefail");
}

/** Rule 10: the person asked for this save at an earlier visit, so it is not asked about again, and its end is said where they are. */
async function finishSaving() {
  if (promoting) return;
  promoting = true;
  clearNotice("notsaved");
  try {
    if (!(await (promotion = promoteList()))) return;
    notice("kept", () => copy.keep.saved);
    await repaintKeep();
  } catch (err) {
    noteProblem(err);
    const again = () => ({ label: copy.here.again, onClick: () => void finishSaving() });
    if (session && !dormant) notice("notsaved", () => ({ body: copy.keep.failTitle, actions: [{ note: copy.keep.failWhat, buttons: [again()] }] }));
  } finally {
    promoting = false;
  }
}

/** The words have just stopped being here, and the screen on show may offer them. */
async function repaintKeep() {
  if (shownScreen === "home") await openHome();
  else if (shownScreen === "chat" && openEntry) await showConversationState(openEntry);
  else if (["words", "two", "savefail"].includes(shownScreen)) await leaveKeep();
  if (shownScreen) barMode(shownScreen);
}

$("keep-show").addEventListener("click", () => void showWords());
$("home-keep-show").addEventListener("click", () => void showWords());
$("save-words").addEventListener("click", () => void showWords());
$("choose-pin").addEventListener("click", () => {
  const entry = shownScreen === "chat" ? openEntry : null;
  void showPinSet(() => (entry ? openConversation(entry) : openHome()));
});
$("keep-not").addEventListener("click", async () => {
  await noteKeep({ no: true });
  show("chat-keep", false);
});
$("words-not").addEventListener("click", async () => {
  await noteKeep({ both: true, no: true }); // the box in the list is the way back to them
  await leaveKeep();
});
$("words-go").addEventListener("click", () => showTwo());
$("two-go").addEventListener("click", () => void checkTwo());
for (const field of ["two-a", "two-b"]) $(field).addEventListener("keydown", (e) => e.key === "Enter" && void checkTwo());
for (const field of ["two-a", "two-b"]) $(field).addEventListener("input", () => text("two-note", ""));
$("two-back").addEventListener("click", () => void showWords());
$("savefail-again").addEventListener("click", () => void saveList());
$("savefail-back").addEventListener("click", () => void leaveKeep());

/**
 * §3.4.1c: where this identity remembers its own invite links.
 *
 * ⚠️⚠️ IT IS THE ROSTER AND NOT THIS BROWSER, WHICH IS THE WHOLE OF D-174. §3.4.1b's
 * in-flight record answers *"is this my own link?"* per BROWSER, and the question is
 * asked per PERSON — so the maker's own second device found no record, concluded it
 * was a joiner, claimed its owner's own offer, and left the friend the link had been
 * sent to tripping a real §3.5 alarm naming its own owner.
 *
 * ⚠️ `null` IN GHOST MODE, AND RULE 8 SAYS SO EXPLICITLY: §7.6 has no roster, so a
 * ghost client can perform none of §3.4.1c and must not report having recognised
 * anything. That mode keeps §3.5 exactly as written.
 */
const linksFor = () => (isGhost() ? null : (session?.roster ?? null));

/**
 * §3.4.1b rule 2: where a pairing in progress is kept, and it is the ONE thing in
 * this product that behaves differently in the two modes.
 *
 *   Kept   `vault.conversation` — IndexedDB, sealed under `local_key` (§7.2). The
 *          pairing survives the browser closing and resumes at the next unlock.
 *   Ghost  `undefined`, which `flow/pair.js` reads as `sessionStorage`. §7.6 writes
 *          nothing durable, so a Ghost pairing stays bound to its tab and does NOT
 *          resume — and rule 2 says the interface MUST NOT offer resumption there,
 *          because an offer that silently does nothing is worse than no feature.
 *
 * ⚠️ THE `conversation` STORE AND NOT `durable`. A pairing in progress is
 * conversation state: §7.8's ordinary ending MUST take it, and `durable` is the one
 * store an ending spares. A live link secret surviving on a device whose owner has
 * just asked for everything to be gone is the exact thing that store must not hold.
 *
 * ⚠️ `undefined` BEFORE UNLOCK IS DELIBERATE AND IS NOT A GAP. There is no
 * `local_key` until a phrase has been typed, so nothing can be sealed — and nothing
 * needs sealing, because no pairing can be started from the gate.
 */
// ⚠️⚠️ SCOPED, BECAUSE IN KEPT MODE THIS IS INDEXEDDB AND THE RECORD'S NAME WAS THE
// SAME FOR EVERY IDENTITY IN THE BROWSER (D-170) — see `flow/pair.js`'s `scopedStore`.
// Ghost is `undefined` here on purpose and always was: `flow/pair.js` then uses
// `sessionStorage`, which is per tab and so already one identity's.
const pairingStore = () =>
  session?.mode === "kept" ? flow.scopedStore(session.vault?.conversation, session.recordScope) : undefined;

// ---------------------------------------------------- ROADMAP step 9, between tabs

/**
 * Recompute which conversations this tab is delivering, and start or stop.
 *
 * The wanted set is this tab's own open conversation plus — if it leads — whatever
 * the other tabs have said they are displaying. A follower wants nothing: the
 * leader is filling the same store on its behalf.
 */
async function syncStreams() {
  if (!session) return;
  const wanted = new Map();
  if (session.tabs.isLeader) {
    if (watching && openEntry) wanted.set(watching, openEntry);
    for (const [, hash] of elsewhere) {
      if (!wanted.has(hash)) {
        const entry = entryForHash(hash);
        if (entry) wanted.set(hash, entry);
      }
    }
  }

  /*
    ⚠️ THE RULE FOR AWAITING A `stop()` — and this is the one site that does not have
    to. `live.stop()` became awaitable on 2026-08-24 because an in-flight drain writes
    the advanced ratchet and the decrypted message to storage AFTER the abort. That
    matters wherever the NEXT thing destroys what the drain would write to: §7.8's
    ending clears the store, and removing a conversation deletes its record — both
    await. Here nothing is destroyed. This tab has merely stopped displaying a
    conversation whose record stays exactly where it is, so a drain that lands a
    moment later lands correctly, and blocking the interface on it would be a pause
    the person can feel for no benefit.
  */
  for (const [hash, running] of streams) {
    if (wanted.has(hash)) continue;
    void running.live.stop();
    streams.delete(hash);
  }
  for (const [hash, entry] of wanted) {
    if (streams.has(hash)) continue;
    streams.set(hash, startDelivery(hash, entry));
  }
  showLiveState();
}

/** A channel object and its stream, for a conversation this tab is delivering. */
function startDelivery(hash, entry) {
  const flowChannel = openChannelFor(entry);
  const running = {
    channel: flowChannel,
    live: liveFlow.startLive(flowChannel, {
      onMessages: async (messages) => {
        const stored = await storeIncoming(hash, entry, messages);
        // ⚠️ D-168 — AND THE OTHER ONE. §7.3.1 rule 3 merges the generation by taking the
        // maximum, so a generation ACCEPTED from the peer is a roster write too — a device
        // that only reads still meets the other one here. Before the early return: a drain
        // that stored nothing may still have written the roster.
        renderWarnings();
        if (stored === 0) return;
        // The other tabs share this store and have just been given something to
        // read. They are not told WHAT — only which conversation moved.
        session.tabs.announce("messages", { channel: hash });
        if (hash === watching) {
          await renderLog(hash);
          // §6.7.1: one of those may have been the peer leaving, which changes
          // what this screen offers rather than what it lists.
          await showConversationState(entry);
        }
      },
      // ⚠️ §5.4.2's refusals, reported on the FIRST drain rather than the third. These
      // messages are not stored and not acknowledged, so the line is DRAWN and not
      // written: `renderLog` rebuilds from the store, which replaces this with the real
      // entry the moment there is one, and a reload shows nothing until a drain says so
      // again. That is the honest lifetime for a provisional statement.
      //
      // ⚠️⚠️ D-146 NARROWED WHAT REACHES HERE, AND THE PROVISIONAL LIFETIME IS WHY.
      // A stale-generation refusal is now staged on the first drain instead of being
      // counted to three, so it arrives through the STORE and `renderLog` keeps it.
      // It used to come through here — drawn, then wiped by the next `renderLog`
      // (which calls `replaceChildren` and clears `refusedShown`), and finally
      // written for real two drains later, by which time the person had sent a
      // message and the line landed underneath it. What is left here is
      // `UNDECRYPTABLE` inside its three-strike window, which is the one class that
      // genuinely may still resolve and so must not be written yet.
      onRefused: (list) => {
        if (hash !== watching) return;
        for (const r of list) {
          if (refusedShown.has(r.msgId)) continue;
          refusedShown.add(r.msgId);
          line(unreadable(r), "bad");
        }
      },
      onState: ({ state, failure }) => {
        if (hash === watching) showLiveState(state);
        // ⚠️⚠️ D-152 — THIS PRINTED `failure.message` AND THAT WAS A SECOND SENTENCE.
        // The same failure on the unlock and list screens went through
        // `describeIdentity` and came back capitalised, with the advice; here it was
        // the raw text, lowercase, and it never told the person what to do. Both
        // screens now say the one sentence, which is what Hannu ruled (D-152).
        if (failure?.reason === "clock_skew" && hash === watching) {
          line(copy.roster.failure.clock_skew(failure.skew), "bad");
        }
      },
    }),
  };
  return running;
}

/** What another tab said, or what this tab needs to say back. */
async function heard(message) {
  if (!session) return;
  if (message.id === TAB_ID) return;

  // ⚠️ A DUPLICATED GHOST TAB LISTENS AND ACTS ON NOTHING BUT THE ENDING. It shares
  // no store with the document that is talking, so every notice below — "re-read
  // what moved", "the roster changed" — names a record it cannot see. `onEnd` is
  // handled elsewhere, and it is the one message that means something here.
  if (ghostInert) return;

  // §7.5.4 rule 16: another tab was locked, so this one asks for the KEY too. ⚠️ Before the next line: a dormant tab still holds
  // what opens the chats, and "Move the chat to this tab" would show them.
  if (message.kind === "locked") {
    if (session.remembered) {
      await closeSession();
      here = nothingHere();
      toKeyScreen(lockSaid(lockFlow.MANUAL));
    }
    return;
  }

  // ⚠️ A DORMANT DOCUMENT ACTS ON NOTHING — ARCHITECTURE §4.2.2. Every notice below asks
  // this tab to re-read a conversation, adjust what it is delivering, or follow an
  // invitation, and a document that has declined to be a client must do none of those.
  // It is here rather than inside each branch so that a notice added later cannot quietly
  // wake it. (A `takeover` is never seen here: it is sent BY a dormant tab, and
  // `BroadcastChannel` does not deliver to its own sender.)
  if (dormant) return;

  if (message.kind === "takeover") {
    // §4.2.2 rule 2: another tab of this identity is taking over. Step back.
    await becomeDormant();
    return;
  }
  // ⛔ THERE IS NO "invite" NOTICE AND THERE MUST NOT BE ONE AGAIN (D-128). §4.2.2
  // rule 3 used to hand an arriving invitation to this document while the tab that
  // received it kept a copy against the chance that this one was frozen. Both then
  // held a link that works exactly once. Whichever consumed it first, the other's
  // attempt failed — and the failure landed on the tab the person was looking at.
  // An invitation now takes over the tab it arrived in and is never passed anywhere.

  if (message.kind === "watch") {
    if (message.channel) elsewhere.set(message.id, message.channel);
    else elsewhere.delete(message.id);
    if (session.tabs.isLeader) await syncStreams();
    return;
  }
  if (message.kind === "roll-call") {
    session.tabs.announce("watch", { id: TAB_ID, channel: watching });
    return;
  }
  if (message.kind === "messages") {
    // ⚠️ RE-READ, DO NOT TRUST THE NOTICE. It carries no message and no count —
    // only the name of a conversation that moved. What is on screen comes from the
    // store, which is the only thing either tab has actually agreed on.
    if (message.channel === watching) {
      await renderLog(watching);
      if (openEntry) await showConversationState(openEntry);
    }
    return;
  }
  if (message.kind === "gone") {
    // ⚠️ A DELETION HAS TO REACH THE DELIVERY BEFORE IT REACHES THE LIST. A stream
    // still running against a channel whose record was just deleted drains, finds
    // no session, and writes a fresh one — putting back the conversation another
    // tab has just told the user is gone.
    // ⚠️ AWAITED, and the paragraph above is the reason. A `stop()` that only asked
    // the drain to stop left exactly the race it describes — the drain was already
    // past its abort checks and wrote the record back.
    await streams.get(message.channel)?.live.stop();
    streams.delete(message.channel);
    seen.delete(message.channel);
    for (const [id, hash] of elsewhere) if (hash === message.channel) elsewhere.delete(id);
    if (watching === message.channel) {
      await session.roster.load();
      await openHome();
    }
    return;
  }
  if (message.kind === "saved") {
    // §7.5.4 rule 12: the words have been saved in another tab, so no tab shows them any more.
    const showing = ["words", "two", "savefail"].includes(shownScreen);
    await session.roster.load();
    here.unsaved = isUnsaved();
    session.keep = {};
    await repaintKeep();
    if (showing) notice("keptelsewhere", () => copy.keep.elsewhere);
    return;
  }
  if (message.kind === "roster") {
    // Another tab added, renamed or deleted a conversation. The roster this tab
    // holds is now a copy of something older, so it is re-read from the cache the
    // other tab wrote — §7.3.3 permits the local read; nothing touches the server.
    await session.roster.load();
    if (!$("home").classList.contains("hidden")) await openHome();
  }
}

/**
 * This tab won the election — take over the connections.
 *
 * ⚠️ THE GRANT CAN ARRIVE BEFORE THERE IS A SESSION TO LEAD. `openTabs` requests
 * the lock inside `withIdentity`, and on the first tab of a browser it is granted
 * immediately — a microtask before `session` is assigned. Returning quietly there
 * would leave a leader that never asked anybody what to watch, so it is deferred
 * rather than dropped.
 */
let leaderDeferred = false;
async function becameLeader() {
  if (!session) {
    leaderDeferred = true;
    return;
  }
  // ⭐ §7.6, AND THIS IS WHERE A DUPLICATED GHOST TAB STOPS BEING ONE. It stood
  // down because another document held the writer lock; holding that lock now means
  // the other document is gone, so this tab is no longer a copy of anything running
  // — it is the only copy left, and staying inert would throw away the conversation
  // it stood aside to protect. This is also what makes reloading the ORIGINAL tab
  // safe: the reload releases the lock, the duplicate takes it, and exactly one
  // document is writing at every instant in between.
  if (isGhost() && ghostInert) {
    await continueGhost();
    return;
  }
  // Whatever `elsewhere` holds came from the previous leader's lifetime and may
  // name tabs that are gone. Asking again is cheaper than expiring entries, and it
  // is correct when a tab crashed rather than closed.
  elsewhere.clear();
  session.tabs.announce("roll-call", { id: TAB_ID });
  await syncStreams();
}

/**
 * Another tab took leadership — ARCHITECTURE §4.2.1, D-126.
 *
 * ⚠️⚠️ THIS HANDLER IS NEW, AND ITS ABSENCE WAS NOT A GAP BEFORE. Leadership used to be
 * one-way: a tab either never got it or held it until its document died, so `onLeader` was
 * only ever called with `true` and the app never had to stop. Now a visible tab steals it,
 * so a document that WAS delivering has to let go — and `syncStreams` already does exactly
 * the right thing, because a follower's wanted set is empty by construction.
 *
 * ⚠️ It may run long after the steal. The tab this fires in is typically the one a phone
 * froze, so "when it next runs" is when the person switches back to it — by which time the
 * tab that took leadership has been delivering into the same store for a while. Nothing
 * here needs to hurry, and nothing here may assume the steal was recent.
 */
async function stoodDown() {
  if (!session) return;
  await syncStreams();
  showLiveState();
}

/** Tell the others what this tab is displaying, and re-point the streams. */
async function watch(hash) {
  watching = hash;
  session?.tabs.announce("watch", { id: TAB_ID, channel: hash });
  await syncStreams();
}

/**
 * Stop everything this document is doing with this identity, and forget it.
 *
 * ⚠️⚠️ IT IS §7.8's STEP 1 — "stop the things that write" — AND IT HAS TO BE
 * AWAITABLE, because step 3 clears the database these streams write into. See
 * `flow/ending.js` for why that ordering is not the one §7.8 printed.
 *
 * Returns the session it took down, so a caller that needs the keys (to overwrite
 * them) or the vault (to clear it) still has them after this point.
 */
async function stopEverything() {
  lockWatch?.stop();
  lockWatch = null;
  dropCover();
  stopPairing("switching"); // it writes through the session that goes away here, and its record stays for the next opening

  /*
    ⚠️⚠️ THE `await` IS THE FUNCTION, AND ITS ABSENCE WAS A DEFECT THIS COMMENT
    ALREADY DESCRIBED. The header above has said "it has to be awaitable, because
    step 3 clears the database these streams write into" since it was written — and
    the loop below called `stop()` without awaiting it, against a `stop()` that only
    called `abort()` and returned. So the function was `async`, awaited everywhere it
    was called, and awaited nothing: an in-flight drain went on decrypting and
    writing while §7.8 step 3 emptied the store underneath it, and the conversation
    the person had just ended came back at the next unlock. Found by the 2026-08-24
    outside review; `flow/live.js`'s `stop()` is the other half of the fix.

    ⭐ ALL OF THEM AT ONCE, NOT ONE AFTER ANOTHER. Each `stop()` aborts first and
    waits second, so the waits overlap; ending a person with eight open conversations
    should take as long as the slowest drain, not the sum of eight.
  */
  await Promise.all([...streams.values()].map((running) => running.live.stop()));
  streams.clear();
  elsewhere.clear();
  watching = null;
  openEntry = null;
  channel = null;
  seen.clear();

  /**
   * ⚠️⚠️ §7.8 STEP 2 IS *"DROP EVERY REFERENCE"*, AND THIS WAS A LIST OF SIX WITH A
   * SEVENTH MISSING (D-165, outside review slice C #3). `hashed` holds one roster entry
   * per conversation and every one of them carries its channel root — so a LOCK, which
   * keeps this document alive, overwrote the derived key set and left `R` for every
   * channel sitting in the heap behind the enter screen. `paired` is worse in kind: it
   * holds `rootBytes`, the raw bytes, for a channel whose digits were never answered.
   *
   * ⭐ THE ENDING WAS NEVER THE PATH THAT MATTERED. It calls `location.replace`, and a
   * new document takes the whole heap with it. The lock is the one that stays — and
   * D-163 has just given it a button, so it went from a thirty-minute timer to
   * something a person reaches on purpose.
   *
   * ⚠️ Nothing here can be overwritten the way `endings.overwriteKeys` overwrites a
   * key: `entry.root` is a base64 STRING and strings are immutable in JavaScript.
   * Dropping the reference is the whole of what is available, which is why §7.8 step 2
   * asks for exactly that and not for a wipe.
   */
  hashed.clear();
  paired = null;
  revisiting = null;

  const stopped = session;
  session = null;
  $("log").replaceChildren();
  $("channels").replaceChildren();
  $("notices").replaceChildren();
  // ⚠️ D-169: the panels are gone from the screen, so they must be gone from the map
  // too — a builder left behind here would be re-run by the next language switch and
  // put a panel from an ended session back on a screen that has no session.
  liveNotices.clear();
  return stopped;
}

/**
 * §7.8, all six steps, for the tab the person pressed the control in.
 *
 * ⚠️ THE WORDING IS CHOSEN FROM WHAT THE CENSUS RETURNED, never from the fact that
 * the button was pressed (D-067). `flow/ending.js` returns the outcome and the
 * fragment carries it to the ending page — which is the only place it can go, since
 * step 3 has just cleared every store that could have held it.
 */
async function endHere({ thorough = false, mode = null, farewell = null, forGood = isUnsaved() } = {}) {
  const going = session;
  if (!going) return;
  const outcome = await endings.endSession({
    client: going.tabs,
    keys: keysOf(going),
    thorough,
    mode: mode ?? going.mode,
    stopDelivery: async () => {
      await stopEverything();
    },
    prepareStorage: () => planFor(going, { thorough, forGood }),
    clearStorage: (prepared) => clearFor(going, { thorough, prepared }),
    // §7.8.1's wording follows the census, and `flow/ending.js` puts the answer in
    // the fragment for the ending page to read. Nothing to compute here.
    // `farewell` is the last thing, and only the network's part of it (§7.5.4 rule 18): by now nothing is left in this browser.
    navigate: async (to) => {
      await farewell?.();
      location.replace(to);
    },
  });
  return outcome;
}

/**
 * The same ending, asked for by another tab (§7.8 step 3, receiving end).
 *
 * ⚠️ NO BROADCAST AND NO WAIT. Re-broadcasting would be an echo every tab answers;
 * waiting would be this tab counting itself. What the asking tab needs from this
 * one is not a message but its ABSENCE, which `tabs.close()` and the navigation
 * produce.
 *
 * ⭐ IN GHOST MODE THE BROADCAST IS NOT A COURTESY, IT IS THE ONLY ROUTE THERE IS.
 * A Kept-mode ending clears one IndexedDB and every other tab of that identity is
 * looking at the same one, so the other tabs are told mainly to stop WRITING. A
 * duplicated Ghost tab holds an independent copy of `sessionStorage` that no other
 * document can reach — so this handler is the single thing that can remove it, and
 * where `BroadcastChannel` is missing there is nothing that can. §7.8.1's
 * unconfirmed wording covers the case; what differs is the consequence, and the
 * copy says it.
 */
async function endBecauseAnotherTabDid() {
  const going = session;
  if (!going) return;
  await endings.endSession({
    client: null,
    keys: keysOf(going),
    mode: isUnsaved(going) ? "unsaved" : going.mode,
    stopDelivery: async () => {
      await stopEverything();
    },
    prepareStorage: () => planFor(going, { thorough: false }),
    clearStorage: (prepared) => clearFor(going, { thorough: false, prepared }),
    navigate: (to) => location.replace(to),
  });
}

/** The three things of a farewell that need the network. Each gets a few seconds, because the person is waiting to go. */
const FAREWELL_MS = 8000;
const within = (ms, work) =>
  Promise.race([work, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error("no answer in time"), { reason: "offline" })), ms))]);

/**
 * "Delete my chats from this browser", where the words were never saved (§7.5.4 rule 18). ⚠️ A deletion and not an ending: nothing
 * can bring these chats back, so the friends are told, which an ending never does.
 *
 * ⚠️ The link that is out, and a list that a save had begun to send, go BEFORE the local deletion: both need the KEY, and after
 * it nobody has it. The friends are told AFTER it, from what this tab holds in memory, so a network that does not answer can
 * keep nothing here alive.
 */
async function deleteHere() {
  if (!confirm(`${copy.ending.unsaved.ask}\n\n${copy.ending.unsaved.tell}`)) return;
  const going = session;
  if (!going) return;
  $("end-unsaved").disabled = true;
  try {
    stopPairing("cancelled");
    await within(FAREWELL_MS, flow.abandon({ api, storage: pairingStore() })).catch(noteProblem);
    let mode = "unsaved";
    // ⚠️ A save that is on its way comes to its end first. Its list would reach the server after the request to delete it, and stay there.
    await within(FAREWELL_MS, Promise.resolve(promotion).catch(() => {})).catch(() => (mode = "server"));
    try {
      await within(FAREWELL_MS, going.roster.withdraw());
    } catch (err) {
      noteProblem(err);
      mode = "server";
    }
    const friends = going.roster.channels().map((entry) => ({ ...entry }));
    await endHere({ mode, forGood: true, farewell: () => within(FAREWELL_MS, tellThemAll(friends)).catch(noteProblem) });
  } finally {
    $("end-unsaved").disabled = false;
  }
}

/** Does this browser hold another identity whose words were never saved? The thorough ending takes it too, and has to say so. */
async function unsavedBesides() {
  const other = await remembered.read(session.db);
  other.master?.fill(0);
  return other.unsaved && other.scope !== session.recordScope;
}

/**
 * §7.8 step 3, for whichever mode this session is.
 *
 * ⚠️ GHOST MODE'S CLEAR IS ALREADY DONE BY THE TIME THIS RUNS, and that is not a
 * shortcut — `flow/ending.js` clears `sessionStorage` first "(§7.6 — Ghost mode has
 * nothing else)" as step 3's own first act. What is left here is releasing the
 * census lock, which is what tells an ending tab that this document is gone, and
 * NOT opening or closing a database that was deliberately never opened.
 */
/**
 * §7.8 step 2a's half of the ending: the deletion plan, built while `local_key` is
 * still live (D-162).
 *
 * ⚠️ Ghost mode has no `local_key` and nothing sealed to select, and the THOROUGH
 * ending empties whole object stores rather than choosing rows — so both correctly
 * plan nothing. Only the ordinary Kept ending needs the key, and it is the only one
 * that was silently deleting nothing without this.
 */
async function planFor(going, { thorough, forGood = isUnsaved(going) }) {
  if (going.mode === "ghost" || thorough) return null;
  return going.vault.planEnding({ forGood });
}

async function clearFor(going, { thorough, prepared = null }) {
  if (going.mode === "ghost") {
    going.tabs.close();
    return;
  }
  // §7.8 step 3's two forms. The ordinary ending leaves §7.3.2's high-water mark;
  // the thorough one takes it, and its control said so.
  //
  // ⚠️ D-139's theme preference goes with the THOROUGH one and not with the ordinary
  // one, and the two endings are what decide it rather than any property of the
  // preference itself. The ordinary ending is a sign-out: it deliberately leaves the
  // high-water mark behind, so leaving an interface preference beside it is the same
  // promise, and taking it would mean somebody who signs out and back in on their own
  // machine finds the colours changed. The thorough ending's own control says it is
  // taking the whole origin — this is part of the origin.
  if (thorough) {
    await going.vault.clearEverything();
    themes.forget();
    // D-154's language preference goes with the theme, for the same reason and
    // with the same two-endings split. ⚠️ It is a durable mark saying *this browser
    // has used haamu* rather than a secret, and the thorough ending's own control
    // promises to take the whole origin.
    langs.forget();
    hint(false);
  } else {
    // It takes §7.5's record and §7.5.4's with the rows, in one transaction, and leaves the mark that keeps other tabs from writing.
    await going.vault.endSession(prepared);
    if (going.remembered) hint(false);
    /**
     * §7.8: the ordinary ending clears device unlock state in Kept mode, and §7.5's
     * record is exactly that.
     *
     * ⚠️⚠️ BY NAME, AND IT CANNOT BE ANY OTHER WAY. `endSession` decides which rows are
     * this identity's by OPENING them, and nothing in the `UNLOCK` store opens under
     * `local_key` — that is the whole reason it is a separate store. What makes the
     * deletion safe is that the key of the row IS this identity's digest, so no other
     * identity's row can be addressed by it.
     *
     * ⭐ AND IT MUST HAPPEN EVEN THOUGH THE PASSKEY OUTLIVES IT. The credential stays in
     * the person's platform account — no API can remove it — but the ciphertext it opens
     * is gone, which is the half this client controls. `copy.quick.offKeeps` is where
     * that asymmetry is said out loud.
     */
  }
  going.tabs.close(); // releases the census lock — this document is done
  going.db.close();
}

/**
 * The buffers §7.8 step 2 can reach in this mode.
 *
 * ⚠️ GHOST MODE HAS FEWER OF THEM AND IT IS WORTH BEING EXACT ABOUT WHICH. There is
 * no `K_master` and none of §7.2's five derived values; what exists is the pickle
 * key `flow/ghost.js` generated and the channel root, both `Uint8Array`s that
 * `fill(0)` really writes to. The Olm session objects live in the WASM heap and no
 * page can zero those, in either mode — §7.7 forbids claiming otherwise.
 */
const keysOf = (s) => (s.mode === "ghost" ? s.ghost.keys(s.root) : s.keys);

/**
 * §4.3's idle lock.
 *
 * ⚠️⚠️ WHAT IS DROPPED IS THE DERIVED SET, NOT `K_master` (D-070). §4.3 says
 * dropping `K_master` is what makes a locked session unresumable, and it is not:
 * §7.2 makes `K_master` a derivation INPUT, and `flow/roster.js` overwrites it with
 * zeros the moment the five values below exist — at unlock, long before any lock.
 * Those five open the roster, every channel root, every session pickle and the
 * whole local history, and none of them needs `K_master` again.
 */
async function lockNow(reason) {
  // ⚠️⚠️ §4.3 HAS NO UNLOCK INPUT IN GHOST MODE, AND OBEYING IT THERE WOULD BE A
  // SILENT ENDING ON A TIMER (0.8.14, D-073). The section says a lock drops the
  // keys and that unlocking "requires the PRF touch, or the passphrase where PRF is
  // unavailable" — §7.6's first sentence removes both. Dropping the keys here would
  // destroy a conversation that has no phrase, no list and no server copy to come
  // back from, ten idle minutes after the person last touched it: D-016's failure
  // arriving by a fourth route, this time caused by the client itself.
  if (isGhost()) return coverNow(reason);

  // §7.5.4 rule 16: a browser that holds the KEY itself is locked by forgetting it, or the next visit would open the chats again.
  // ⚠️ First, and said when it fails: a lock that only looked like one is worse than none. After five wrong PINs the count is
  // in the store as well, so a record that could not be removed still asks for the KEY.
  if (session?.remembered) {
    try {
      await session.vault.forgetRemembered();
    } catch (err) {
      if (reason !== lockFlow.WRONG_PIN) return refused("lock-note", describeIdentity(err));
      noteProblem(err);
    }
    hint(false);
    here = nothingHere();
    session.tabs.announce("locked");
  }
  if (await closeSession()) toKeyScreen(lockSaid(reason));
}

/** The session closes and nothing is deleted. Gives back whether there was one. */
async function closeSession() {
  const locked = await stopEverything();
  if (!locked) return false;
  coveredFrom = null; // §4.3's cover is gone with the session it was over
  // ⚠️⚠️ §7.5's ENROLMENT COPY GOES WITH THE DERIVED SET. A lock that dropped the five
  // derived values and left `K_master` standing would be a lock that changed nothing —
  // D-070's finding, which is exactly why holding the copy at all was defensible.
  forgetEnrolMaster();
  endings.overwriteKeys(locked.keys);
  locked.tabs.close(); // a locked tab must not hold the connections for the others
  locked.db.close();
  return true;
}

/**
 * "Ask for my KEY instead", and "Open with another KEY". What this browser remembers stays: in the first case the person has only
 * forgotten the PIN, in the second they said that they want in with another one.
 */
async function closeForKey(note) {
  if (await closeSession()) toKeyScreen(note);
}

function toKeyScreen(note) {
  $("phrase-in").value = "";
  text("enter-note", note);
  only("enter");
  // ⚠️⚠️ §7.5 IS OFFERED AFTER A LOCK AND THAT IS THE WHOLE POINT OF THE FEATURE. §4.3's
  // lock drops the derived keys and costs an Argon2id to lift; this is what that lift is
  // allowed to be on a device the person has already set up.
  void paintQuickEntry();
}

/**
 * Which sentence the lock screen carries, by the reason it locked.
 *
 * ⚠️⚠️ IT WAS A TERNARY, AND A TERNARY OVER TWO VALUES IS AN EXHAUSTIVE MATCH THAT STOPS
 * BEING ONE WITHOUT CHANGING. `reason === BLURRED ? blurred : idle` was correct for as
 * long as there were exactly two reasons; D-163's third would have inherited the `else`
 * and told somebody who pressed a button one second earlier that they had been idle for
 * 30 minutes. ➡️ **A default is a promise about a set that nobody re-reads when the set
 * grows.** `test/ending.mjs` now asserts every exported reason has its own sentence.
 *
 * ⚠️ BUILT AT CALL TIME, NOT AT MODULE LOAD. `setLanguage` overwrites the strings inside
 * `copy.js` in place (D-154), so a lookup captured at import would be frozen in English
 * for the whole life of the document.
 */
function lockSaid(reason) {
  return {
    [lockFlow.IDLE]: copy.lock.idle,
    [lockFlow.BLURRED]: copy.lock.blurred,
    [lockFlow.MANUAL]: copy.lock.manual,
    [lockFlow.WRONG_PIN]: copy.lock.wrongPin,
  }[reason];
}

/**
 * §4.3's intent in the mode that cannot have its mechanism: a COVER, not a lock.
 *
 * ⚠️ IT DROPS NOTHING AND THE COPY SAYS SO. A Kept lock is worth something because
 * lifting it costs an Argon2id derivation from a phrase the person alone has; this
 * costs a click, so it defends against a glance at a screen and not against
 * somebody holding the device — which is a materially weaker property than §4.3's,
 * and calling both of them "locked" is exactly the kind of sentence §7.6 says has
 * to be exact. The control the user actually wants when the device is out of their
 * hands sits next to it, and it is the ending.
 */
function coverNow(reason, { from = null } = {}) {
  covering = true;
  show("notices", false); // a line above the cover can name a friend, or open what is behind it
  pinWrong = 0;
  pinSlowUntil = 0;
  // ⚠️ WHERE TO GO BACK TO, CAPTURED BEFORE THE COVER REPLACES IT. A cover tears nothing
  // down, so the screen underneath is still built and `only()` alone restores it — but
  // only if this remembers which one it was. Guarded against covering a cover, which
  // would otherwise make the way back the way here.
  //
  // ⚠️⚠️ `from` IS FOR THE ONE CALLER WHERE THE SCREEN UNDERNEATH IS NOT BUILT YET, and
  // it is a cover raised BEFORE its conversation rather than over it (2026-09-13). A
  // restored Ghost session must not render the conversation and then hide it — one frame
  // of it on screen is the whole thing a cover exists to prevent — so the cover goes up
  // first and `coverLifted` builds what is behind it. ⭐ That works because `openEntry`
  // is still null there, so the lift takes `backToStart()` and not `only("chat")`.
  if (shownScreen !== "covered") coveredFrom = from ?? shownScreen;
  const ghost = isGhost();
  text("covered-why", coverSaid(reason));
  /**
   * ⭐⭐ PROTOCOL §7.5.3 — THE COVER STANDS IN THREE STATES AND EACH GETS ITS OWN
   * SENTENCE (D-163, third time in this file). A PIN, §7.5's check, or both; a ternary
   * over two of them is an exhaustive match right up to the moment it silently stops
   * being one, which is what D-163 was written about.
   *
   * ⚠️ THE PIN IS READ FROM THE SESSION AND THE CHECK FROM THE FLAG, WHICH ARE THE TWO
   * THINGS THAT EXIST SYNCHRONOUSLY. The control itself is painted from the STORE below,
   * so a sentence that promised a control the store then withholds is possible for as
   * long as one read takes — and it is the weaker half of that pair that the KEY route
   * underneath answers.
   */
  const hasPin = Boolean(session?.pinRecord);
  const hasQuick = Boolean(session?.quickOn) && !ghost;
  text("covered-ask", hasPin && hasQuick ? copy.pin.coverAskBoth : hasPin ? copy.pin.coverAsk : copy.pin.coverAskQuick);
  text("covered-note", "");
  // ⚠️ Not in a browser that remembers: the sentence promises a KEY after 24 hours, and there nobody is asked (§7.5.4 rule 14).
  prose("covered-what", ghost ? copy.lock.coveredWhat : copy.lock.coveredWhatKept);
  show("covered-what", !session?.remembered);
  // ⚠️ THE LIFT BUTTON NAMES WHAT IS BEHIND THE COVER, AND THAT IS NOT ALWAYS ONE THING.
  // `coveredFrom` was captured four lines up precisely because a cover is a screen with a
  // screen underneath it; the label is the one place that fact reaches the reader.
  text("uncover", coveredFrom === "chat" ? copy.lock.show : copy.lock.showList);
  text("covered-key", hasPin ? copy.lock.useKey : copy.lock.useKeyNoPin);
  text("covered-end", copy.ghost.end);
  // ⚠️⚠️ EXACTLY ONE WAY OUT OF A FORGOTTEN PIN IS SHOWN, AND WHICH ONE IS THE WHOLE
  // DIFFERENCE BETWEEN THE MODES. Kept mode falls back to the KEY, which costs a
  // derivation and loses nothing. Ghost mode has no KEY — §7.6's first sentence — so the
  // only honest offer there is §7.8's ending, and offering the KEY would be a button
  // that cannot work.
  show("covered-key", !ghost);
  show("covered-end", ghost);
  /**
   * ⚠️⚠️ THE PIN ROW IS CONDITIONAL NOW. Before D-200 a cover was never raised without a
   * PIN, so the boxes were unconditional; §7.5's record is a second answer, and a row of
   * eight digit boxes over a browser that has no PIN is a demand nobody can satisfy.
   */
  show("covered-boxes", hasPin);
  show("uncover", hasPin);
  /**
   * ⚠️⚠️ TWO PRIMARY BUTTONS ARE NOT TWO CHOICES, THEY ARE A SCREEN WITH NO ANSWER ON IT,
   * and a picture is what showed it: "Show my conversations" and "Open without typing"
   * stacked in the same green, one above the other. One of them has to give way.
   *
   * ⛔⛔ AND THE FIRST ANSWER WAS THE WRONG ONE, MEASURED ON A REAL PERSON THE NEXT DAY.
   * D-200 demoted the PIN's own button, reasoning that somebody who had SET UP the device
   * check should not have to read past a green PIN button to find it. What that produced
   * was a screen with six PIN boxes at the top and **no accented way to submit them** —
   * so Hannu typed his PIN, pressed the only green button on the screen, and got the
   * passkey ceremony: *"I gave it and then it asked me for my PassKey... is it so that
   * when time goes and PIN is asked then always PassKey is asked after that to verify?"*
   *
   * ➡️ ⭐⭐⭐⭐ **THE ACCENT BELONGS TO THE CONTROL THE FIELD ABOVE IT FEEDS.** An input and
   * its submit are one act, and an accent placed anywhere else turns typing into a step
   * that appears to be ignored. The shortcut is an ALTERNATIVE to that act, not a
   * continuation of it, and an alternative reads correctly as the quieter button — it is
   * still a full-width button, which is all D-200 ever asked for (it was a `linkish` link
   * nobody found). ⚠️ With no PIN there are no boxes and nothing to feed, so the shortcut
   * is the act and keeps the accent.
   */
  /**
   * ⛔⛔ `classList.toggle` AND NOT `className =`, AND THE SWEEP CAUGHT THE FIRST VERSION.
   * `show()` works by adding and removing the `hidden` CLASS, so assigning `className`
   * two lines after `show("uncover", hasPin)` threw that away — and the cover with no PIN
   * behind it went back to offering a button that would submit one.
   * ➡️ **ASSIGNING `className` DESTROYS EVERY CLASS ON THE ELEMENT, INCLUDING THE ONE THE
   * VISIBILITY SYSTEM IS USING.** Nothing in this file may set `className` on an element
   * that `show()` also touches.
   */
  $("uncover").classList.remove("secondary");
  $("covered-quick").classList.toggle("secondary", hasPin);
  if (hasPin) paintPinBoxes("covered-boxes", session.pinRecord.len ?? pinFlow.PIN_MIN);
  text("covered-quick", coverQuickLabel());
  void paintCoverQuick();
  only("covered");
}

/**
 * §7.5's control on the cover, painted from the store like every other one (§7.5's rule).
 *
 * ⚠️⚠️ HIDDEN BEFORE THE AWAIT, NOT AFTER IT. The same rule `paintQuickEntry` carries,
 * and the case that matters is the same: a record deleted in another tab would otherwise
 * leave a control on screen offering something that has gone.
 */
async function paintCoverQuick() {
  show("covered-quick-row", false);
  if (isGhost() || !session) return;
  coverEntry = await quickEntryHere();
  show("covered-quick-row", Boolean(coverEntry));
}

/**
 * The decoded §7.5 entry for the session that is covered, or null.
 *
 * ⛔⛔ SCOPED TO THIS SESSION AND NOT TO THIS BROWSER, WHICH IS PROTOCOL §7.5.3 RULE 2.
 * `unlockRecordsHere` answers with every record in the database on purpose — the KEY
 * screen does not yet know who is asking. Here a session is already open, and a
 * credential enrolled for a DIFFERENT identity in this browser must not lift this
 * identity's cover.
 */
async function quickEntryHere() {
  if (!session || isGhost() || !passkeyFlow.available()) return null;
  try {
    const record = await session.vault.unlock.read(session.recordScope);
    const entry = record ? passkeyFlow.decodeRecord(record) : null;
    return entry?.credentialId ? { scope: session.recordScope, ...entry } : null;
  } catch (err) {
    // ⚠️ SILENT, FOR `unlockRecordsHere`'s REASON. Failing to read here means the cover
    // asks for the PIN or the KEY, which is the ordinary state of the product.
    noteProblem(err);
    return null;
  }
}

/**
 * Which sentence the cover screen carries, by the reason it was raised.
 *
 * ⚠️ IT IS A MAP RATHER THAN A TERNARY, AND THIS IS THE SECOND TIME. D-163 records what
 * a ternary over two values costs when a third arrives: `reason === BLURRED ? blurred :
 * idle` was an exhaustive match right up to the moment it silently stopped being one.
 * `coverNow` carried exactly that ternary until this tier was built.
 *
 * ⚠️ A REASON WITH NO SENTENCE PAINTS NOTHING RATHER THAN THE WRONG THING, which is the
 * failure this shape is chosen for: an empty heading is visible and a confident wrong
 * sentence is not.
 */
function coverSaid(reason) {
  return (
    {
      [lockFlow.IDLE]: copy.lock.coveredIdle,
      [lockFlow.BLURRED]: copy.lock.coveredBlurred,
      // ⚠️ THE THIRD ARRIVED EXACTLY AS D-163 SAID IT WOULD. This map replaced a ternary
      // over two reasons because a ternary is exhaustive only until it is not; the cover
      // on demand is the third value, and it cost one line here instead of a wrong
      // sentence telling somebody who pressed a button that they had been idle.
      [lockFlow.MANUAL]: copy.lock.coveredManual,
      // ⚠️ AND THE FOURTH ARRIVED THE SAME WAY THE THIRD DID. D-163's note above was
      // written when `MANUAL` was the new one; a restored Ghost session is the next
      // value, and it cost one line here again.
      [lockFlow.REOPENED]: copy.lock.coveredReopened,
    }[reason] ?? ""
  );
}

// -------------------------------------------- §4.3's second tier — the cover PIN

/**
 * Where the record lives in Kept mode.
 *
 * ⚠️ NAMED FOR THE IDENTITY AND NOT FOR THE BROWSER (D-170). One browser is one
 * database and two KEYs can share it; a record named for the browser is a record two
 * identities write over each other. `recordScope` is already the digest every other
 * per-identity record here is named with.
 *
 * ⚠️ IT GOES IN `DURABLE`, WHICH §7.8's ORDINARY ENDING DOES NOT REACH. That is
 * deliberate and it is the same reasoning as the high-water mark next to it: the
 * ordinary ending removes the conversations and leaves the person using this browser,
 * and a PIN is a fact about the person rather than about the conversations. The THOROUGH
 * ending takes the whole origin, and takes this with it.
 */
/**
 * The cover comes down, by whichever of §4.3's two answers was given (D-200).
 *
 * ⭐ BACK TO THE SCREEN THAT WAS COVERED, NOT TO THE START. Nothing was torn down, so a
 * conversation that was open is still built, still connected and still correct — and
 * landing somebody on the list after they proved who they are would make the cover feel
 * like a lock, which is the one impression this tier may not give.
 *
 * What wanted to be on the screen meanwhile comes first (`behind`), and before that what waited for the PIN itself (`afterCover`).
 */
const AS_IT_WAS = new Set(["progress", "verify", "failure", "paste", "dormant", "how"]);

async function coverLifted() {
  clearPinBoxes("covered-boxes");
  text("covered-note", "");
  pinWrong = 0;
  lockWatch?.uncovered();
  const next = afterCover;
  const waiting = behind;
  const from = coveredFrom;
  dropCover();
  if (next) {
    try {
      await next();
    } catch (err) {
      await haltWith(describeIdentity(err));
    }
    return;
  }
  if (waiting && waiting !== "home") only(waiting);
  else if (!waiting && from === "chat" && openEntry) only("chat");
  else if (!waiting && AS_IT_WAS.has(from)) only(from);
  else await backToStart();
  if (pendingJoin && session && !dormant) {
    const link = pendingJoin;
    pendingJoin = null;
    await followLink(link);
  }
}

/** The cover is gone, with or without an answer. Nothing is shown by it: the caller says what comes next. */
function dropCover() {
  covering = false;
  behind = null;
  afterCover = null;
  coveredFrom = null;
  show("notices");
}

/** What the opening goes on with once the PIN is right (§7.5.4 rule 15). */
let afterCover = null;

/** ⛔ Nothing of a chat is built before this is passed: `next` holds all of it. */
async function coverAtOpening(next) {
  if ((await wrongPinsKept()) >= pinFlow.WRONG_BEFORE_LOCK) return lockNow(lockFlow.WRONG_PIN);
  lockWatch?.cover();
  coverNow(lockFlow.REOPENED);
  afterCover = next;
}

/**
 * §7.5.4 rule 15's last sentence: a page is covered when it is LEFT. A page that the browser brings back whole (its back button)
 * would otherwise show the chats for a moment, and in some browsers for longer.
 */
window.addEventListener("pagehide", () => {
  if (!session?.remembered || !session.pinRecord || covering || dormant) return;
  lockWatch?.cover();
  coverNow(lockFlow.REOPENED);
});

/**
 * The wrong PINs of a browser that remembers, kept in the store (§7.5.4 rule 16). ⛔ In memory, a reload would give five new tries,
 * and a PIN has four to eight digits.
 */
const triesName = (scope) => `lpm.pintries.${scope}`;

async function wrongPinsKept() {
  const got = await session.vault.durable.attempt(triesName(session.recordScope));
  if (!got.found) return 0;
  return got.ours && Number.isInteger(got.value?.n) ? got.value.n : pinFlow.WRONG_BEFORE_LOCK;
}

/** ⚠️ Counted before the PIN is compared, so closing the page between the two is no way to an uncounted try. */
async function countPinTry() {
  const name = triesName(session.recordScope);
  for (;;) {
    const { value, token } = await session.vault.durable.read(name);
    const n = (value?.n ?? 0) + 1;
    try {
      await session.vault.durable.write(name, { n }, token);
      return n;
    } catch (err) {
      if (!(err instanceof dbs.WriteConflict)) throw err; // another tab counted: read again
    }
  }
}

/**
 * §4.3's second answer — PROTOCOL §7.5.3.
 *
 * ⛔⛔ NOTHING IS UNWRAPPED HERE, AND THAT IS THE SECTION'S RULE 4 RATHER THAN AN
 * OPTIMISATION. The cover drops no keys, so what is needed is proof of the PERSON and not
 * a key: the derived set that opens everything is still in memory two lines above this.
 * ⭐ It is D-070 read backwards — D-070 licensed `enrolMaster` because a copy of
 * `K_master` added no reach the derived set did not already have, and that argument buys
 * exactly nothing on a screen with no use for the value. So `prfOut` is zeroed the moment
 * it arrives and `openMaster` is never called.
 *
 * ⚠️⚠️ A REFUSAL HERE DOES NOT COUNT TOWARD THE PIN'S FIVE (rule 6). They are two secrets
 * and two counters, and a platform that declines a prompt has not made a guess. Counting
 * it would let a browser with a flaky authenticator drop the derived keys on its own.
 */
async function liftCoverWithQuick() {
  if (!coverEntry || !session) return;
  // ⚠️ The screen has to change when the button is pressed — the fault a browser probe
  // found on the offer screen, where the note repeated the lead and nothing moved.
  text("covered-note", copy.quick.asking);
  const got = await passkeyFlow.evaluate({ entries: [coverEntry] });
  if (!got.ok) {
    refused("covered-note", coverRefusal(got.reason));
    return;
  }
  got.prfOut.fill(0);
  /**
   * ⛔ RULE 2, CHECKED HERE AS WELL AS INSIDE `evaluate`. `evaluate` already refuses a
   * credential that is not in the list it was given, and the list here holds one entry —
   * so this is unreachable today. It is written because the thing it protects is the
   * whole of rule 2: a credential enrolled for a DIFFERENT identity in this browser must
   * never lift this identity's cover, and the day the list is built somewhere else is the
   * day that stops being guaranteed by construction.
   */
  if (got.scope !== session.recordScope) {
    refused("covered-note", copy.quick.noRecord);
    return;
  }
  await coverLifted();
}

/**
 * One sentence per refusal at the cover.
 *
 * ⚠️ IT IS NOT `quickRefusal`, AND THE DIFFERENCE IS ONE SENTENCE THAT WOULD BE AN
 * INSTRUCTION THIS SCREEN CANNOT OBEY. That map ends on `failedNow` — *"Type your KEY"* —
 * which is true on the screen with the field and false on this one, where the KEY is a
 * button that locks the session first.
 */
function coverRefusal(reason) {
  return (
    {
      [passkeyFlow.NO_API]: copy.quick.noApi,
      [passkeyFlow.NO_RECORD]: copy.quick.noRecord,
      [passkeyFlow.NOT_PLATFORM]: copy.quick.notHere,
      [passkeyFlow.NOT_VERIFIED]: copy.quick.notChecked,
    }[reason] ?? copy.quick.failedCover
  );
}

const pinRecordName = (scope) => `lpm.pin.${scope}`;

async function readPinRecord() {
  if (!session) return null;
  if (isGhost()) return (await session.ghost.store.get(ghostFlow.PIN_KEY)) ?? null;
  // ⚠️ `attempt` RATHER THAN `get`, AND THE THIRD ANSWER IS WHY (D-170). A record that
  // will not open is another identity's or is damaged, and reading either as "no PIN
  // yet" would silently offer to overwrite it. Only `ours` counts as a PIN.
  const got = await session.vault.durable.attempt(pinRecordName(session.recordScope));
  // A damaged one in a browser that remembers: there is a PIN, and nobody can give it. The KEY opens instead (§7.5.4 rule 15).
  if (got.found && !got.ours && session.remembered) return { unreadable: true };
  return got.ours ? got.value : null;
}

async function writePinRecord(rec) {
  if (isGhost()) await session.ghost.store.set(ghostFlow.PIN_KEY, rec);
  else await session.vault.durable.set(pinRecordName(session.recordScope), rec);
  session.pinRecord = rec;
}

/**
 * §4.3's PIN field — the "B2" shape Hannu measured against four password managers on
 * 2026-07-09 for seku/privis, and asked for here by name.
 *
 * ⚠️⚠️ `type="password"` IS THE MEASUREMENT AND NOT A PREFERENCE. The CSS-only variant
 * tested alongside it showed plaintext in Firefox; this one masks natively everywhere.
 * ⚠️ No `<form>`, no `name`, `autocomplete="off"` — the three things a manager looks for
 * before offering to remember something. `#phrase-in` has had all three by accident for
 * the life of the product, which is why the eight words have never been offered to one.
 *
 * ⚠️ THE PASTE IS ITS OWN HANDLER AND HAS TO BE. `maxLength = 1` truncates a pasted
 * string to its first character before any `input` event sees it, so a paste-to-
 * distribute written on top of `input` silently keeps one digit.
 *
 * ⭐⭐ `onEdit` EXISTS BECAUSE A REFUSAL THAT OUTLIVES WHAT IT DESCRIBES BECOMES A LIE.
 * Hannu mistyped a confirmation, read *"the PINs do not match"*, corrected both rows, and
 * the message stayed — true when written, false about the screen in front of him, and only
 * re-examined on the next press of Save. **The check still happens on the press; what this
 * does is retract the last answer the moment its subject changes.** Both content events
 * are hooked, because his report names both: *"deletes some characters ... or types
 * something new."*
 *
 * ⚠️ IT IS DELIBERATELY NOT PASSED FOR THE COVER'S ROW. `liftCover` clears its own boxes
 * after every wrong entry, so that note never contradicts what is on screen, and it carries
 * the count of attempts left — which is exactly what somebody retyping needs to keep
 * reading. Retracting it on the first keystroke would delete the one number that matters.
 */
function paintPinBoxes(id, count, onEdit = null) {
  const row = $(id);
  row.replaceChildren();
  row.setAttribute("aria-label", copy.pin.boxes);
  for (let i = 0; i < count; i++) {
    const box = document.createElement("input");
    box.className = "pinbox";
    box.type = "password";
    box.inputMode = "numeric";
    box.autocomplete = "off";
    box.maxLength = 1;
    box.setAttribute("aria-label", copy.pin.digit(i + 1, count));
    box.addEventListener("input", () => {
      onEdit?.();
      const kept = pinFlow.digitsOnly(box.value).slice(-1);
      box.value = kept;
      if (kept) focusPinBox(row, i + 1);
    });
    box.addEventListener("keydown", (event) => {
      if (event.key === "Backspace" && box.value === "") focusPinBox(row, i - 1);
      else if (event.key === "ArrowLeft") focusPinBox(row, i - 1);
      else if (event.key === "ArrowRight") focusPinBox(row, i + 1);
      else return;
      if (event.key !== "Backspace") event.preventDefault();
    });
    box.addEventListener("paste", (event) => {
      const digits = pinFlow.digitsOnly(event.clipboardData?.getData("text") ?? "");
      if (!digits) return;
      onEdit?.();
      event.preventDefault();
      const boxes = [...row.children];
      for (let j = 0; j < digits.length && i + j < boxes.length; j++) boxes[i + j].value = digits[j];
      focusPinBox(row, Math.min(i + digits.length, boxes.length - 1));
    });
    row.appendChild(box);
  }
}

function focusPinBox(row, i) {
  const boxes = [...row.children];
  if (i < 0 || i >= boxes.length) return;
  boxes[i].focus();
  boxes[i].select?.();
}

const readPinBoxes = (id) => [...$(id).children].map((box) => box.value).join("");

function clearPinBoxes(id) {
  for (const box of $(id).children) box.value = "";
}

/**
 * Choose a PIN, or change one.
 *
 * ⚠️⚠️ THERE IS NO WAY PAST IT THE FIRST TIME, AND THAT IS HANNU'S DECISION RATHER THAN
 * a default: *"Everybody must set one."* Two gentler shapes were offered — off until
 * turned on, and offered once with a skip — and he chose the one that guarantees the
 * defence exists. ⚠️ So there are two ways off this screen and neither skips the PIN: back to
 * the list, when there is already one, and back to the start from a Ghost session that holds
 * no chat yet. Until 30.12.2026 the second was missing, and "Ghost mode" on the front page
 * led to a screen with no way back.
 */
async function showPinSet(after = null, why = "", { saved = false } = {}) {
  pinAfter = after;
  // §7.5.4 rule 13: in a browser that opens the chats by itself a PIN is offered, never demanded, and only once the words are saved.
  const offer = Boolean(session?.remembered) && !session.pinRecord;
  show("pin-set-saved", saved);
  text("pin-set-saved-what", saved ? copy.keep.saved : "");
  show("pin-set-forgot", offer);
  text("pin-set-forgot", offer ? copy.pin.forgot : "");
  text("pin-set-title", offer ? copy.pin.offer : copy.pin.title);
  /**
   * D-200 — why this screen is here, when an act rather than an arrival brought somebody
   * to it.
   *
   * ⚠️ NOT `#pin-set-note`, WHICH IS WHERE REFUSALS GO. An explanation painted into the
   * refusal slot would be cleared by the first keystroke (`forgetRefusal` below) and
   * would read as an error until then.
   */
  text("pin-set-why", offer ? copy.pin.without : why);
  show("pin-set-why", offer || Boolean(why));
  // ⚠️ `prose` RATHER THAN `text`, because the lead now carries D-110's disclosure on
  // the two thresholds — `text()` writes `textContent`, so the marker would reach the
  // reader as literal square brackets.
  prose("pin-set-lead", offer ? copy.pin.withOne : copy.pin.lead);
  text("pin-set-ask", copy.pin.ask);
  text("pin-set-confirm-ask", copy.pin.confirmAsk);
  text("pin-set-note", "");
  text("pin-set-go", copy.pin.save);
  text("pin-set-what", isGhost() || offer ? copy.pin.whatGhost : copy.pin.what);
  text("pin-set-warn", copy.pin.warn);
  // ⚠️ BOTH ROWS, not just the confirmation. `savePin` refuses on two counts, and the
  // length refusal leaves BOTH rows standing — so an edit to either one can be the edit
  // that makes the message wrong.
  const forgetRefusal = () => text("pin-set-note", "");
  paintPinBoxes("pin-set-boxes", pinFlow.PIN_MAX, forgetRefusal);
  paintPinBoxes("pin-set-confirm", pinFlow.PIN_MAX, forgetRefusal);
  if (session?.pinRecord) pinBack = backToStart;
  else if (offer) pinBack = after ?? openHome;
  else pinBack = isGhost() && !(await session.ghost.channel()) ? leaveGhost : null;
  text("pin-set-cancel", offer ? copy.keep.notNow : pinBack === leaveGhost ? copy.nav.toStart : copy.nav.cancel);
  show("pin-set-cancel", Boolean(pinBack));
  only("pin-set");
}

/**
 * ⚠️ THE LENGTH IS STORED BESIDE THE HASH, AND IT IS FOR DRAWING RATHER THAN FOR
 * CHECKING. `matches` compares hashes and never consults it. What it buys is a cover
 * screen with the right number of boxes on it, so a person is not left counting empty
 * ones — and what it costs is that somebody holding the device learns the length, which
 * against five attempts is worth nothing.
 */
async function savePin() {
  const chosen = readPinBoxes("pin-set-boxes");
  const again = readPinBoxes("pin-set-confirm");
  const why = pinFlow.validate(chosen);
  if (why) {
    refused("pin-set-note", copy.pin.refused[why]);
    return;
  }
  if (chosen !== again) {
    refused("pin-set-note", copy.pin.refused.mismatch);
    clearPinBoxes("pin-set-confirm");
    return;
  }
  const record = await pinFlow.record(chosen);
  record.len = chosen.length;
  await writePinRecord(record);
  if (session.remembered) await session.vault.durable.delete(triesName(session.recordScope));
  clearPinBoxes("pin-set-boxes");
  clearPinBoxes("pin-set-confirm");
  const next = pinAfter;
  pinAfter = null;
  // ⚠️ `backToStart` RATHER THAN `openHome` AS THE FALLBACK, because this screen is
  // reached in both modes and Ghost mode has no list to go back to.
  if (next) await next();
  else await backToStart();
}

/**
 * The PIN typed at the cover.
 *
 * ⚠️⚠️ THE TWO MODES END DIFFERENTLY AND ONE OF THEM MUST NOT ESCALATE. Kept mode's
 * fifth wrong entry drops the derived keys — strictly stronger, and the owner types the
 * eight words. Ghost mode has nothing to escalate to: no phrase, no roster, no server
 * copy, so an escalation there would destroy a conversation on five guesses by whoever
 * picked the phone up. It slows down and never gives up, and §7.8's ending stays on the
 * screen as the deliberate way out.
 */
async function liftCover() {
  if (lifting) return;
  lifting = true;
  try {
    await tryPin();
  } finally {
    lifting = false;
  }
}
let lifting = false; // one try at a time, or two presses would be compared and one counted

async function tryPin() {
  if (pinSlowUntil && Date.now() < pinSlowUntil) {
    refused("covered-note", copy.pin.slow);
    return;
  }
  const typed = readPinBoxes("covered-boxes");
  if (session?.remembered) {
    try {
      pinWrong = (await countPinTry()) - 1;
    } catch (err) {
      return refused("covered-note", describeIdentity(err)); // a try that cannot be counted is not made
    }
    if (pinWrong >= pinFlow.WRONG_BEFORE_LOCK) return lockNow(lockFlow.WRONG_PIN);
  }
  if (await pinFlow.matches(session?.pinRecord ?? null, typed)) {
    if (session.remembered) await session.vault.durable.delete(triesName(session.recordScope)).catch(noteProblem);
    await coverLifted();
    return;
  }

  pinWrong += 1;
  clearPinBoxes("covered-boxes");
  focusPinBox($("covered-boxes"), 0);

  if (isGhost()) {
    if (pinWrong >= pinFlow.WRONG_BEFORE_LOCK) {
      pinSlowUntil = Date.now() + pinFlow.SLOW_MS;
      refused("covered-note", copy.pin.slow);
      return;
    }
    refused("covered-note", copy.pin.wrong);
    return;
  }

  const left = pinFlow.WRONG_BEFORE_LOCK - pinWrong;
  if (left <= 0) {
    await lockNow(lockFlow.WRONG_PIN);
    return;
  }
  refused("covered-note", copy.pin.wrongLeft(left));
}

/**
 * The short window came due.
 *
 * ⚠️⚠️ A COVER WITH NO PIN BEHIND IT WOULD BE A LOCKOUT WITH NO WAY OUT, so a session
 * that has somehow reached this without a record takes the stronger answer instead of a
 * gate it cannot open. It should be unreachable — the PIN is chosen before either
 * watcher is armed — and it is written down because "should be unreachable" is not a
 * property this file can prove about a screen.
 */
/**
 * Is there anything that would lift a cover raised right now? PROTOCOL §7.5.3 rule 1.
 *
 * ⛔⛔ THREE PLACES ASK THIS AND THEY MUST NOT BE ABLE TO DISAGREE — the watcher that
 * raises a cover on a timer, the menu entry that offers to raise one, and the control
 * that does it. They were three copies of `session?.pinRecord`, which was the same
 * sentence as this one for exactly as long as §4.3 had one answer. ➡️ **A condition
 * repeated in three places is one rule until the day it is two**, and the day was
 * D-200: removing the PIN removed the button that raises a cover, so the feature built
 * to replace the PIN took the manual cover away with it.
 */
/**
 * What the cover's §7.5 button is called, which is not what the gate's is called.
 *
 * ⚠️⚠️ TWO SITES PAINT THIS LABEL AND THEY ASK ONE FUNCTION, which is D-200's own lesson
 * applied before it can bite twice: `coverNow` paints it when the cover goes up and
 * `paintCopy` repaints it when the language changes, and a condition written out at both
 * would be one rule until the day somebody edited one of them.
 *
 * ⚠️ IT IS A TENSION WITH D-191 ("one act, one name") AND THE TENSION IS DELIBERATE. The
 * act is the same everywhere — let this device check that it is you. What DIFFERS is what
 * the screen would otherwise have demanded: the gate and the KEY screen want the eight
 * words, and a cover with a PIN behind it wants 6 to 8 digits. Hannu's rule on 2026-09-13
 * was that the label must name the secret it saves, and a label naming the KEY on a screen
 * that never asks for one names the wrong secret in order to keep one string.
 */
function coverQuickLabel() {
  return session?.pinRecord ? copy.quick.usePin : copy.quick.use;
}

function coverCanBeLifted() {
  return Boolean(session?.pinRecord) || Boolean(session?.quickOn);
}

function coverDue(reason) {
  /**
   * ⭐⭐ PROTOCOL §7.5.3 RULE 1 — AND THE SENTENCE ABOVE WAS ALREADY THIS RULE. It said a
   * cover with no PIN behind it would be a lockout with no way out; §7.5's record is now
   * a second way out, so the test is "is there at least one", not "is there a PIN".
   *
   * ⚠️ IT READS THE FLAG RATHER THAN THE STORE, AND THAT IS SAFE HERE IN A WAY IT IS NOT
   * ON THE KEY SCREEN. This runs from a timer with a live session, so `quickOn` — read
   * from the store when that session opened — exists at all. A flag that had gone stale
   * (another tab deleted the record) raises a cover whose passkey control then refuses,
   * beside a KEY route that always works. ➡️ Staleness degrades to a longer way in, never
   * to a way that is missing.
   */
  if (coverCanBeLifted()) {
    coverNow(reason);
    return;
  }
  // §7.5.4 rule 14: a browser that remembers and has no PIN has nothing to ask for, at any age.
  if (session?.remembered) return void lockWatch?.uncovered();
  if (!isGhost()) void lockNow(reason);
}

/** Stop, drop the keys, and say why. Not an ending — nothing is cleared. */
async function haltWith(message) {
  const halted = await stopEverything();
  if (halted) {
    endings.overwriteKeys(halted.keys);
    halted.tabs.close();
    halted.db?.close();
  }
  only("failure");
  text("failure-title", copy.list.title); // ⚠️ nothing about a pairing, which is what this heading says otherwise
  text("failmsg", message);
  text("failcode", "");
  text("fail-back", copy.nav.toStart);
}

// ------------------------------------------ §7.5 opening this device without the KEY

/**
 * The one copy of `K_master` that exists outside `rosterFlow.identity`, alive only
 * while §7.5's offer is on screen.
 *
 * ⚠️⚠️ EVERY EXIT FROM THE OFFER DESTROYS IT, AND THE LIST OF EXITS IS THE WHOLE RISK.
 * "Turn on", "Not now", the next unlock, the lock, and the ending all call
 * `forgetEnrolMaster`. A route that forgot to would leave this alive for the life of
 * the tab — which D-070 says adds no reach an attacker did not already have through the
 * derived set, and which would still be a promise this file had stopped keeping.
 */
let enrolMaster = null;

/**
 * Whether the KEY was typed on the way into this session.
 *
 * ⚠️ IT IS WHAT KEEPS §7.5's OFFER OUT OF SETUP. `finishSetup` and the quick unlock
 * both reach `openHome` with a session, and neither is the moment Hannu chose — one is
 * a person who has just written down eight words, the other a person for whom the
 * feature is already on.
 */
let typedTheKey = false;

/**
 * Whether §7.5's offer has already been answered — for THIS identity, not for this
 * browser.
 *
 * ⚠️⚠️ IT WAS A SINGLE `localStorage` FLAG AND THAT WAS D-170's FAULT ARRIVING AGAIN.
 * One browser can hold two KEYs; a mark named for the browser would mean the second
 * person is never offered the feature because the first one declined it, and nothing
 * on any screen would explain why. The name carries the identity digest, exactly as
 * the PIN's record does.
 *
 * ⚠️ IT GOES IN `DURABLE`, BESIDE THE PIN AND FOR THE SAME REASON. §7.8's ordinary
 * ending removes the conversations and leaves the person using this browser; a decline
 * is a fact about the person. §7.5.2 requires that a decline is never re-asked
 * automatically, and a mark the ordinary ending swept away would re-ask.
 */
const askedName = (scope) => `lpm.quick.asked.${scope}`;

function forgetEnrolMaster() {
  enrolMaster?.fill(0);
  enrolMaster = null;
}

/**
 * Which identities in this browser can open without the KEY.
 *
 * ⚠️⚠️ READ WITH NO KEY AT ALL, WHICH IS THE WHOLE POINT OF THE SEPARATE STORE. This
 * runs on the gate, before anything is unlocked — `storage/db.js` explains why a
 * plaintext row may not live beside the sealed ones.
 */
async function unlockRecordsHere() {
  if (!passkeyFlow.available()) return [];
  let db = null;
  try {
    /**
     * ⚠️⚠️ `onBlocked` IS PASSED EVEN THOUGH NOTHING HERE DEPENDS ON THE ANSWER, and the
     * reason is the schema bump §7.5 arrived with. `DB_VERSION` went to 2, so for exactly
     * as long as one tab is still running the previous build, every open from the new one
     * is BLOCKED — and an open with no handler never settles. The person would be looking
     * at the KEY screen with no shortcut and no explanation, about to press Open and meet
     * the same block a second time. ⭐ The notice is the one `withIdentity` would raise
     * moments later; raising it here means it arrives before the wasted attempt.
     */
    db = await dbs.openDatabase({
      /**
       * ⭐⭐ D-200 — ASK, DO NOT CREATE. This read now runs at the GATE, on every visit,
       * because that is where a reload lands; `indexedDB.open` would otherwise create an
       * empty database for somebody who has never used haamu and is about to choose
       * Ghost mode. Nothing here ever needs to create one: a record can only exist in a
       * database that already does.
       */
      existingOnly: true,
      onBlocked: () => notice("dbblocked", () => ({ body: copy.tabs.blocked, alarm: true })),
    });
    await vaults.sweepEnded(db, tabsFlow.anyClientIsOpen); // §7.5.4 rule 17's marks, once no tab needs them
    const rows = await vaults.unlockRecords(db);
    return rows
      .map(({ scope, record }) => ({ scope, ...(passkeyFlow.decodeRecord(record) ?? {}) }))
      .filter((e) => e.credentialId);
  } catch (err) {
    // ⚠️ A LAUNCH PATH SWALLOWS THIS AND SAYS NOTHING. The consequence of failing to
    // read here is that the KEY is asked for, which is the ordinary state of the
    // product; a notice about a store that would not open would be a fault reported to
    // somebody whose next action is unaffected by it.
    //
    // ⚠️ AND "THERE IS NO DATABASE" IS NOT A PROBLEM AT ALL (D-200). It is what every
    // first visit looks like now that this runs at the gate, so recording it would fill
    // the diagnostics panel with the ordinary case and bury the ones worth reading.
    if (err?.reason !== dbs.NO_DATABASE) noteProblem(err);
    return [];
  } finally {
    db?.close();
  }
}

/**
 * Offer the quick way in on the screen that asks for the KEY, if there is one to offer.
 *
 * ⚠️ THE BUTTON IS PAINTED FROM WHAT IS IN THE STORE AND NEVER FROM A FLAG. A person
 * who cleared their site data has no record and must not be shown a control that would
 * then fail; the store is the only thing that knows.
 */
let quickEntries = [];

async function paintQuickEntry() {
  // ⚠️ BOTH ROWS FROM ONE READ (D-200). The gate offers the same act as the KEY screen and
  // must not be able to disagree with it about whether there is anything to offer.
  show("gate-quick-row", false);
  /**
   * ⚠️⚠️ HIDDEN FIRST, SYNCHRONOUSLY, AND A BROWSER PROBE IS WHAT FOUND THIS. Reading the
   * store is asynchronous, so a row left at its previous state stays on screen until the
   * read lands — and the case where that matters is precisely the one where the previous
   * state was **shown** and the record has just been deleted. The KEY screen then offered
   * a shortcut to a record that no longer exists, and pressing it in that window is a
   * refusal for something the person did nothing wrong to cause.
   *
   * ➡️ **A CONTROL PAINTED FROM AN AWAIT MUST BE HIDDEN BEFORE THE AWAIT, NOT AFTER IT.**
   * The same rule `paintQuickSetting` follows by having no await at all.
   */
  show("quick-row", false);
  quickEntries = await unlockRecordsHere();
  show("quick-row", quickEntries.length > 0);
  show("gate-quick-row", quickEntries.length > 0);
}

/**
 * The shortcut, from the KEY screen or from the gate (D-200).
 *
 * ⚠️⚠️ ONE FUNCTION AND NOT TWO LISTENERS THAT LOOK ALIKE. The two buttons are the same
 * act in two places, and the note it writes on refusal is `#enter-note` from both —
 * because a refusal must be read, and `withIdentity`'s own failures land on the KEY
 * screen already. ⭐ So the gate hands over to the KEY screen before asking, which also
 * puts the person one press from the route that always works if the ceremony refuses.
 */
async function useQuickUnlock() {
  if (quickEntries.length === 0) return;
  if (shownScreen !== "enter") {
    only("enter");
    $("phrase-in").value = "";
  }
  text("enter-note", "");
  const got = await passkeyFlow.evaluate({ entries: quickEntries });
  if (!got.ok) {
    /**
     * ⚠️⚠️ THIS IS §7.5's "THE FALL-THROUGH MUST NOT BE SILENT ONCE PRF HAS WORKED
     * HERE", AND THE BOOLEAN IT ASKS FOR IS NOT STORED SEPARATELY. §7.5.1 writes the
     * record **only after a successful evaluation**, so a record existing IS the fact
     * that this once worked — and the person only ever reaches this button because one
     * does. A separate flag would be a second copy of a fact already on disk, able to
     * disagree with it.
     */
    refused("enter-note", quickRefusal(got.reason));
    return;
  }
  const entry = quickEntries.find((e) => e.scope === got.scope);
  let master = null;
  try {
    master = await passkeyFlow.openMaster(got.prfOut, entry.blob, entry.scope);
  } catch (err) {
    // ⚠️ THE GCM TAG REFUSED. The wrap key is right for some credential and not for
    // this blob — a record written by a credential that has since been replaced in the
    // platform account. Nothing is wrong with the person and the KEY still works.
    noteProblem(err);
    refused("enter-note", copy.quick.failedNow);
    return;
  } finally {
    got.prfOut.fill(0);
  }
  // ⚠️ `withIdentity` TAKES OWNERSHIP OF THE BUFFER — see `rosterFlow.identityFrom`.
  await withIdentity(master, async (s) => {
    if (!(await s.roster.load())) await s.roster.load({ network: true, reason: rosterFlow.SETUP });
  });
}

$("quick-go").addEventListener("click", () => void useQuickUnlock());
$("gate-quick-go").addEventListener("click", () => void useQuickUnlock());

/** One sentence per refusal, no default (D-163). */
function quickRefusal(reason) {
  return (
    {
      [passkeyFlow.NO_API]: copy.quick.noApi,
      [passkeyFlow.DECLINED]: copy.quick.failedNow,
      [passkeyFlow.NO_PRF]: copy.quick.failedNow,
      [passkeyFlow.NOT_PLATFORM]: copy.quick.notHere,
      [passkeyFlow.NOT_VERIFIED]: copy.quick.notChecked,
      [passkeyFlow.NO_RECORD]: copy.quick.noRecord,
    }[reason] ?? copy.quick.failedNow
  );
}

/**
 * Is this the moment to offer it? Answered after the session exists, because every
 * part of the answer is about this identity in this browser.
 *
 * ⚠️⚠️ GHOST MODE IS EXCLUDED AND NOT BY ACCIDENT. §7.6 has no `K_master` and no
 * `roster_id`, so there is nothing to wrap and nothing to name a row after. A mode
 * whose whole promise is that it leaves nothing behind may not be offered a feature
 * that writes a permanent entry to the person's platform account.
 *
 * ⚠️ AND IT IS NOT OFFERED DURING SETUP. Hannu chose *"right after they type their
 * KEY, in a later session"* on 2026-09-12: the offer answers a wait the person has just
 * sat through, and setup is already the heaviest screen in the product.
 */
async function quickOfferDue() {
  if (isGhost() || !session || !enrolMaster || session.remembered) return false; // §7.5.4 rule 13: there it is a PIN or nothing
  if (!passkeyFlow.available()) return false;
  if (await quickAsked()) return false;
  return (await session.vault.unlock.read(session.recordScope)) === null;
}

/**
 * ⚠️ `attempt` RATHER THAN `get`, AND THE THIRD ANSWER IS WHY (D-170). A record that
 * will not open is another identity's or is damaged, and reading either as "not asked
 * yet" would put this product's one permanent-privacy-cost offer in front of somebody
 * who has already declined it.
 */
async function quickAsked() {
  if (!session || isGhost()) return true;
  const got = await session.vault.durable.attempt(askedName(session.recordScope));
  return got.ours ? Boolean(got.value?.asked) : false;
}

async function rememberQuickAsked() {
  if (session && !isGhost()) await session.vault.durable.set(askedName(session.recordScope), { asked: true });
}

/**
 * §7.5.2's disclosure, on the screen where the choice is made (D-196).
 *
 * ⛔⛔ THE TWO COSTS ARE TWO PARAGRAPHS AND MUST STAY TWO. §7.5.2: the first is about
 * being **observed** by the platform account provider, the second about who **controls**
 * the unlock afterwards. A person may accept one and refuse the other, so folding them
 * into one reassuring line takes the choice away rather than shortening it.
 */
function showQuickOffer() {
  only("quick-offer");
  /**
   * ⚠️⚠️ THE FIELD APPEARS ONLY WHEN `K_master` IS GONE, AND IT IS NOT AN APOLOGY FOR
   * ASKING TWICE. Straight after an unlock the copy is still in memory and nothing is
   * asked; reached from the settings hours later it is not, because §7.7 zeroes it —
   * and §7.5 wraps `K_master`, so there is nothing to wrap without it.
   *
   * ⭐ AND IT IS A REAL CHECK RATHER THAN A WORKAROUND. §4.3's threat is somebody who
   * picked up an unlocked device; this is the one control in the product that would let
   * that person arrange their own way back in tomorrow. Asking for the eight words is
   * what stops them.
   */
  show("quick-key-row", !enrolMaster);
  $("quick-key-in").value = "";
  text("quick-key-ask", copy.unlock.ask);
  $("quick-key-in").placeholder = copy.unlock.placeholder;
  text("quick-offer-title", copy.quick.offerTitle);
  text("quick-offer-lead", copy.quick.offerLead);
  text("quick-offer-seen", copy.quick.offerSeen);
  text("quick-offer-held", copy.quick.offerHeld);
  text("quick-offer-keeps", copy.quick.offerKeeps);
  text("quick-offer-here", copy.quick.offerHere);
  text("quick-offer-on", copy.quick.offerOn);
  text("quick-offer-not", copy.quick.offerNot);
  text("quick-offer-note", "");
}

$("quick-offer-not").addEventListener("click", async () => {
  // ⚠️ §7.5.2: "never re-ask automatically after a decline". The answer is remembered
  // rather than the refusal, so that saying yes later is a thing the person does from
  // the settings and never a thing the product asks for a second time.
  await rememberQuickAsked();
  forgetEnrolMaster();
  await openHome();
});

$("quick-offer-on").addEventListener("click", () => void turnQuickOn("quick-offer-note", () => openHome()));

/**
 * The ceremony, and what is written if it succeeds.
 *
 * ⚠️⚠️ THE RECORD IS WRITTEN WHOLE AND ONLY AFTER A SUCCESSFUL EVALUATION (§7.5.1),
 * which is what makes its presence mean "PRF has worked on this device". Nothing
 * partial is stored on any failing path, so there is no state to clean up — and the
 * passkey the platform may have created regardless is named in `copy.quick.noPrf`,
 * because haamu cannot delete it and the person is the only one who can.
 */
async function turnQuickOn(noteId, after) {
  if (!session) return;
  const master = await masterToWrap(noteId);
  if (!master) return;
  text(noteId, copy.quick.asking);
  const got = await passkeyFlow.enrol({ kMaster: master, scope: session.recordScope });
  if (!got.ok) {
    refused(noteId, quickEnrolRefusal(got.reason));
    return;
  }
  /**
   * ⚠️⚠️ EVERYTHING AFTER A SUCCESSFUL CEREMONY IS WRAPPED, AND THE REASON IS THE SCREEN
   * RATHER THAN THE DATA. A throw here — ARCHITECTURE §4.2.3's blocked store is the real
   * candidate — would leave this panel saying *"your device will ask you now"* over a
   * device that has already answered, with no button that does anything. **A screen with
   * no way forward is worse than any sentence.**
   *
   * ⭐ AND IT GETS ITS OWN SENTENCE BECAUSE THE STATE IS ASYMMETRIC: haamu saved nothing,
   * and a passkey now exists in the person's account that no app can delete (§7.5.1). The
   * decline sentence would be true about haamu and false about their settings.
   */
  try {
    await session.vault.unlock.write(session.recordScope, got.record);
    await rememberQuickAsked();
  } catch (err) {
    noteProblem(err);
    refused(noteId, copy.quick.notSaved);
    return;
  }
  session.quickOn = true;
  forgetEnrolMaster();
  await after();
}

/**
 * `K_master`, either the copy taken on the way in or one derived from the KEY typed on
 * this screen.
 *
 * ⚠️⚠️ THE DERIVED ONE IS CHECKED AGAINST THIS SESSION AND THE CHECK IS NOT OPTIONAL.
 * A different KEY derives a perfectly valid `K_master` for a DIFFERENT identity — §7.2's
 * derivation cannot fail — and wrapping it would write a record under this identity's
 * name that opens somebody else's. It would not be detected at write time and at read
 * time it would hand back the wrong `K_master`, which then derives the wrong `local_key`
 * and refuses every row in the vault. ➡️ A typo would look like a corrupted browser.
 */
async function masterToWrap(noteId) {
  if (enrolMaster) return enrolMaster;
  const typed = $("quick-key-in").value;
  if (!typed.trim()) {
    refused(noteId, copy.unlock.ask);
    return null;
  }
  text(noteId, copy.quick.checking);
  // Let the panel paint before Argon2id takes the main thread (§7.2, D-145).
  await new Promise((r) => setTimeout(r, 20));
  let got = null;
  const keys = await rosterFlow.identity(typed, (bytes) => (got = bytes));
  if (!timingSafeEqual(keys.rosterId, session.keys.rosterId)) {
    got?.fill(0);
    refused(noteId, copy.quick.notThisKey);
    return null;
  }
  enrolMaster = got;
  return enrolMaster;
}

/** One sentence per refusal, no default (D-163). */
function quickEnrolRefusal(reason) {
  return (
    {
      [passkeyFlow.NO_API]: copy.quick.noApi,
      [passkeyFlow.DECLINED]: copy.quick.declined,
      [passkeyFlow.NO_PRF]: copy.quick.noPrf,
      [passkeyFlow.NOT_PLATFORM]: copy.quick.notHere,
      [passkeyFlow.NOT_VERIFIED]: copy.quick.notChecked,
    }[reason] ?? copy.quick.declined
  );
}

/**
 * The setting, at the foot of the list beside the PIN — both answer *"how does this
 * browser let me in"*, and that is the question this group already exists for.
 *
 * ⚠️ IT IS HIDDEN WHERE IT COULD NOT WORK rather than shown refusing. §7.5 is absent in
 * Ghost mode by design and absent in a browser with no WebAuthn by measurement, and
 * D-154's finding is that a control absent where it could not work reads as absent,
 * while one that refuses reads as broken.
 */
/**
 * D-200's control, and PROTOCOL §7.5.3's rule 1 is the whole of its condition.
 *
 * ⚠️⚠️ IT IS SHOWN ONLY WHERE THE OTHER ANSWER EXISTS. A cover must have a way to be
 * lifted, so the control that removes one secret may appear only while the other one is
 * there — and offering it greyed out would teach a person to want something the product
 * will not give them, which is D-154's finding about a control absent where it could not
 * work reading as absent rather than as broken.
 */
function paintPinSetting() {
  const possible = !isGhost() && Boolean(session?.pinRecord) && Boolean(session?.quickOn);
  show("remove-pin", possible);
  show("remove-pin-note", possible);
  if (!possible) return;
  text("remove-pin", copy.pin.remove);
  text("remove-pin-note", copy.pin.removeNote);
}

function showPinOff() {
  only("pin-off");
  text("pin-off-title", copy.pin.offTitle);
  text("pin-off-body", copy.pin.offBody);
  text("pin-off-keeps", copy.pin.offKeeps);
  text("pin-off-go", copy.pin.offGo);
  text("pin-off-keep", copy.pin.offKeep);
  text("pin-off-note", "");
}

function paintQuickSetting() {
  const possible = !isGhost() && !session?.remembered && passkeyFlow.available();
  show("quick-set", possible);
  show("quick-note", possible);
  if (!possible) return;
  const on = Boolean(session?.quickOn);
  text("quick-set", on ? copy.quick.settingOff : copy.quick.settingOn);
  text("quick-note", on ? copy.quick.settingNoteOn : copy.quick.settingNote);
}

/**
 * §7.5.4: what the list offers depends on where the KEY is. In a browser that remembers and has no saved words, everything that
 * would ask for a KEY is absent, and there is one deletion, which is for good (rule 18).
 */
function paintListControls() {
  const unsaved = isUnsaved();
  const mine = Boolean(session?.remembered);
  const pin = !unsaved; // where a browser remembers and has no PIN yet, the same control offers one
  for (const id of ["check", "check-note", "lock-row", "lock-note", "end-here", "end-clear", "go-panic-home"]) show(id, !unsaved);
  show("change-pin", pin);
  show("pin-note", pin);
  show("end-unsaved", unsaved);
  show("other-key", mine);
  show("other-key-note", mine);
  const offer = mine && !session.pinRecord;
  text("change-pin", offer ? copy.pin.title : copy.pin.change);
  text("pin-note", offer ? copy.pin.without : copy.pin.changeNote);
  text("home-keep-title", copy.keep.listTitle);
  text("home-keep-what", copy.keep.listWhat);
  text("home-keep-show", copy.keep.show);
  paintKeepBox();
  text("end-unsaved", copy.ending.unsaved.control);
  text("other-key", copy.here.otherKey);
  text("other-key-note", copy.here.otherKeyNote);
  text("server-list", unsaved ? copy.here.server : copy.server.list);
}

function showQuickOff() {
  only("quick-off");
  text("quick-off-title", copy.quick.offTitle);
  text("quick-off-body", copy.quick.offBody);
  text("quick-off-keeps", copy.quick.offKeeps);
  text("quick-off-go", copy.quick.offGo);
  text("quick-off-keep", copy.quick.offKeep);
  text("quick-off-note", "");
}

$("quick-set").addEventListener("click", async () => {
  if (session?.quickOn) {
    showQuickOff();
    return;
  }
  showQuickOffer();
});

$("quick-off-keep").addEventListener("click", () => void openHome());

$("quick-off-go").addEventListener("click", async () => {
  if (!session) return;
  await session.vault.unlock.forget(session.recordScope);
  session.quickOn = false;
  /**
   * ⭐⭐ AND IF THAT WAS THE ONLY ANSWER LEFT, `openHome` ASKS FOR A PIN — BY ITS OWN
   * SINGLE LINE, WITH NOTHING HERE TO REMEMBER. PROTOCOL §7.5.3: no "deliberately no PIN"
   * state is stored, so the demand is simply conditioned on neither secret existing. All
   * this branch adds is the sentence joining the press to the screen it lands on.
   */
  if (!isGhost() && !session.pinRecord) {
    await showPinSet(openHome, copy.pin.neededAgain);
    return;
  }
  await openHome();
  text("quick-note", copy.quick.stopped);
});

$("remove-pin").addEventListener("click", () => showPinOff());
$("pin-off-keep").addEventListener("click", () => void openHome());

/**
 * ⚠️⚠️ IT RE-CHECKS THE CONDITION IT WAS OFFERED UNDER, AND THAT IS NOT BELT AND BRACES.
 * `#pin-off` is a screen, so time passes between the control being painted and this being
 * pressed — and `RERENDER` can repaint it after a language change. If §7.5's record went
 * away in that window, removing the PIN would leave §4.3's second tier with no answer at
 * all, which is the one state PROTOCOL §7.5.3 rule 1 forbids.
 */
$("pin-off-go").addEventListener("click", async () => {
  if (!session || isGhost()) return;
  if (!session.quickOn) {
    refused("pin-off-note", copy.pin.offKeeps);
    return;
  }
  await session.vault.durable.delete(pinRecordName(session.recordScope));
  session.pinRecord = null;
  await openHome();
  text("pin-note", copy.pin.removed);
});

// -------------------------------------------------- §7.3.1a the panic action

/**
 * Delete every conversation on every device.
 *
 * ⚠️⚠️ IT DERIVES FROM THE TYPED PHRASE AND USES NOTHING ELSE, which is what makes
 * one code path serve both places §7.3.1a needs it: a device in the middle of a
 * session, where the retype is the confirmation the section demands, and a browser
 * that has never been used, where typing it is the only way in. **The scenario the
 * action exists for is a device that is gone**, so the second is the one that
 * matters, and a version of this that read an open session would not have it.
 *
 * ⚠️ IT FETCHES OVER THE NETWORK RATHER THAN USING A CACHE. §7.3.3 case 1 permits
 * it, and it is required rather than convenient: the wipe writes a tombstone for
 * every channel it can SEE, so writing from a stale local copy would leave behind
 * exactly the conversations this device did not know about.
 */
async function runPanicWipe(phrase) {
  const keys = await rosterFlow.identity(phrase);
  // §7.5.4 rule 7: the server has never heard of a list that was not saved. It is here, and is deleted here.
  if (!session && here.unsaved && (await vaults.identityDigest(keys.rosterId)) === here.scope) return { onlyHere: true };
  const roster = rosterFlow.openRoster({
    api,
    keys,
    // A throwaway pair of stores. This flow must work on a browser with nothing in
    // it, and must not write a cached roster to one it is about to tell to forget.
    storage: vaults.throwawayRecords(),
    durable: vaults.throwawayRecords(),
  });
  await roster.load({ network: true, reason: rosterFlow.SETUP });
  // ⚠️ READ BEFORE THE PURGE EMPTIES IT. `purgeEverything` replaces `channels`
  // with tombstones, and a tombstone is a hash of a root, not a root — after it
  // there is nothing left to send anything on.
  const doomed = roster.channels();
  await roster.purgeEverything();
  const told = await tellThemAll(doomed);
  const cleared = await clearThisBrowserOf(keys);
  endings.overwriteKeys(keys);
  return { told, of: doomed.length, cleared };
}

/**
 * What this browser still holds of the identity that was just emptied. Its own copy of the list is what the next KEY typed here would open, or
 * what a browser that remembers opens without asking, so without this the chats came back on the screen after "This device has been
 * cleared" (31.12.2026). With a session open, the ending that follows does it. Gives back whether it is true.
 */
async function clearThisBrowserOf(keys) {
  if (session) return true;
  const scope = await vaults.identityDigest(keys.rosterId);
  let db = null;
  try {
    db = await dbs.openDatabase({ existingOnly: true });
    const wasRemembered = (await remembered.scopeIn(db)) === scope;
    await vaults.openVault({ db, localKey: keys.localKey, scope }).endSession();
    if (wasRemembered) {
      hint(false);
      here = nothingHere();
    }
    return true;
  } catch (err) {
    if (err?.reason === dbs.NO_DATABASE) return true; // haamu has never been opened here
    noteProblem(err);
    return false;
  } finally {
    db?.close();
  }
}

/**
 * §6.7.1's closing notice, for every conversation §7.3.1a has just deleted.
 *
 * ⚠️⚠️ THE ORDER IS THE OPPOSITE OF THE SINGLE DELETION'S, AND DELIBERATELY. There,
 * §6.7.1 rule 1 sends first because the ending destroys the ratchet the notice
 * needs. Here the ratchet is not the constraint — the roots came from the roster —
 * and the constraint is that **the wipe is a race with whoever has the lost
 * device**. Sending first would put dozens of round trips in front of the one write
 * that matters. So: purge, then tell. Nothing here can undo the purge.
 *
 * ⚠️ EVERY SEND IS INDEPENDENT AND NONE OF THEM MAY THROW. Losing the notice for
 * one conversation must not cost the notice for the next, and a network that has
 * gone away must not turn a completed wipe into a failure on screen.
 *
 * ⭐ IT WORKS ON A BROWSER THAT HAS NEVER HELD THESE CONVERSATIONS, which is the
 * scenario §7.3.1a exists for, and two lines make it work: the backend is a
 * throwaway Map, and `generation` comes from the ROSTER ENTRY.
 *
 * ⚠️⚠️ THE SECOND OF THOSE WAS MEASURED, AND THE FIRST ATTEMPT TO MEASURE IT SAID IT
 * DID NOT MATTER. Hardcoding `generation: 0` here left every assertion passing,
 * because §6.3's "(highest ever accepted) + 1" from an empty record is 1 — and an
 * identity that has never migrated is already at 1, so the floor changed nothing.
 * **The claim was true and untested, which is a guess.** It bites from the second
 * device onwards: with the identity opened on two browsers the peer sits at 2, a
 * panic browser starting from zero sends at 1, and §6.3 rule 1 refuses it as
 * `stale_generation` — while the wipe still reports the notice as sent, because it
 * was. Built, encrypted, accepted by the server, and discarded by the only person
 * it was for. `browser-feedback17.mjs` now migrates the identity before it wipes,
 * precisely so that sabotaging this line has something to break.
 */
async function tellThemAll(entries) {
  if (entries.length === 0) return 0;
  const backend = store.memoryBackend();
  const pickleKey = store.randomPickleKey();
  let told = 0;
  for (const entry of entries) {
    try {
      await messageFlow.sendClosing(
        messageFlow.openChannel({
          api,
          backend,
          // A throwaway `memoryBackend()` that dies with this call, so nothing is
          // addressed by this name — but `openChannel` refuses an absent scope on
          // purpose, and answering it honestly costs one line.
          scope: scopeOfRecords(),
          pickleKey,
          channelRoot: rootBytesOf(entry),
          role: entry.role,
          generation: entry.generation ?? 0,
          // The roster this would have been written back to no longer has this
          // channel, and nothing will ever send on it again.
          onGeneration: async () => {},
        })
      );
      told++;
    } catch {
      // Best effort, by design. The conversation is deleted either way, and the
      // count is what the copy reports — never "delivered".
    }
  }
  return told;
}

const entryForHash = (hash) => hashed.get(hash) ?? null;
const hashed = new Map(); // channelHash → the roster entry, filled by openHome()

/**
 * The leader re-asks who is watching what.
 *
 * ⚠️ ASKING BEATS REMEMBERING, because the case that matters is a tab that CRASHED
 * rather than closed — it sent no farewell, and an entry kept on its behalf is a
 * connection held open for a document that no longer exists. A tab that is still
 * there answers; one that is not, does not, and drops out of the set by itself.
 */
setInterval(() => {
  if (!session?.tabs.isLeader) return;
  elsewhere.clear();
  session.tabs.announce("roll-call", { id: TAB_ID });
  // ⚠️ The replies come back as `watch` notices, each of which re-syncs — but a
  // tab that is GONE sends nothing, so its stream would linger until some other
  // tab happened to speak. This is the collection window: same-process
  // `postMessage`, so it is generous rather than tuned.
  setTimeout(() => void syncStreams(), 250);
}, ROLL_CALL_MS);

/**
 * A follower re-reads what it is displaying, in case a notice was dropped.
 *
 * ⚠️ IT IS A CHEAP TICK AND NOT A POLL — it touches this device's own store and
 * never the server. The leader's drain is what fetches; §9.2's budget is untouched
 * by a second tab. What this closes is the only thing a lost `BroadcastChannel`
 * message can cost: a screen that is behind the disk it is drawn from.
 */
setInterval(() => {
  if (!session || !watching || streams.has(watching)) return;
  void renderLog(watching);
}, RESYNC_MS);

/**
 * Anything `flow/roster.js` raised, as a sentence somebody can read.
 *
 * ⚠️⚠️ THIS WAS A SWITCH WITH SIX CASES AND A FALLBACK, AND `flow/roster.js` RAISES
 * NINE REASONS. The three that fell through — plus `roster_full`, `storage_full`
 * and `unauthorized` — landed on `err.message`, which is written for whoever reads
 * the source: pressing "check" twice within an hour printed **"§7.3.3 allows one
 * check for changes per hour"** on the home screen. That is D-088 exactly, one day
 * later, in the module I did not look at when I fixed D-088. **Closing a class in
 * one module is not closing the class**, and the table is now a lookup in
 * `ui/copy.js` that `test/copy.mjs` checks against the reasons `flow/roster.js`
 * actually constructs.
 *
 * ⚠️ THE TWO EXCEPTIONS ARE NOT IN THE TABLE AND SHOULD NOT BE. `clock_skew` needs
 * the message because §5.2's sentence names the offset, and `memory` comes from
 * Argon2 rather than from the roster at all.
 */
function describeIdentity(err) {
  noteProblem(err);
  return sentenceFor(err);
}

/**
 * The same sentence, without recording the problem a second time.
 *
 * ⚠️ IT IS SEPARATE BECAUSE A NOTICE IS BUILT MORE THAN ONCE (D-169). `notice()`
 * keeps the builder and re-runs it on every language change, so a builder that
 * called `describeIdentity` would add a row to the diagnostics panel every time
 * somebody pressed Suomi. The caller records once; this says the words.
 */
function sentenceFor(err) {
  // ⚠️ NOT A ROSTER FAILURE AT ALL — `crypto/argon2.js` raises it, and §7.2's 128
  // MiB is the only thing this client asks of a device that a device can refuse.
  if (err?.reason === "memory") return copy.unlock.memory;
  const written = copy.roster.failure[err?.reason];
  // §5.2 is the one whose sentence carries a measurement, so the table holds a
  // function for it rather than `app.js` holding a special case.
  // ⚠️ D-152 — it takes the measured OFFSET IN SECONDS now, not a half-built English
  // sentence. `flow/roster.js` no longer writes prose for anybody to pass along.
  if (typeof written === "function") return written(err.skew);
  if (typeof written === "string") return written;
  // ⚠️ NO `err.message` HERE, EVER. A reason with no sentence is a gap in the copy
  // and the person reading the screen is not the one who can close it; the generic
  // sentence is worse for me and better for them. `test/copy.mjs` is what makes
  // this branch unreachable for anything `flow/roster.js` can raise.
  return copy.unlock.unknown;
}

// -------------------------------------------------------- §7.3.1a what vanished

/**
 * A roster arrived with fewer conversations than this device had. §7.3.1a gives
 * three answers and they are not variations of one — see `flow/quarantine.js`.
 *
 * ⚠️ This is awaited by `flow/roster.js` BEFORE the new roster is cached, so a
 * crash here leaves the device holding the old list rather than a deletion it
 * never recorded. Same rule as §5.4.3's "persist before you acknowledge".
 */
async function absorb(change, quarantine, vault, scope) {
  if (change.kind === "purged") {
    // The panic action, and the case it exists for is a device that is gone: it
    // must beat an attacker who reaches the lost one later. Immediate,
    // irreversible, no quarantine, and a plain notice.
    for (const entry of change.removed) await forgetLocally(entry, vault, scope);
    await quarantine.purge();
    notice("purged", () => ({ body: copy.deletion.purged, alarm: true }));
    return;
  }
  if (change.kind === "deletion") {
    // Ordinary use. §7.3.1a: permanent, with no undo — the cost of a mistake is
    // re-pairing one channel, and pretending otherwise would be the undeletable
    // contact list Rule 1 exists to prevent.
    for (const entry of change.removed) await forgetLocally(entry, vault, scope);
    return;
  }
  if (change.kind === "suspect") {
    // More than one at once without a raised `purged_at`: almost certainly a bug
    // rather than an intention. Hide them immediately, exactly as for a permanent
    // deletion, and keep the entries for seven days.
    await quarantine.hold(change.removed);
  }
}

/** Local data for a channel that is not coming back. */
async function forgetLocally(entry, vault, scope) {
  const root = rootBytesOf(entry);
  await store.forgetChannel(vault.conversation, scope, root);
  await vault.messages.forget(await rosters.rootHash(root));
}

async function forgetExpiredQuarantine() {
  const dropped = await session.quarantine.sweep();
  for (const entry of dropped) await forgetLocally(entry, session.vault, scopeOfRecords());
  return dropped.length;
}

const rootBytesOf = (entry) => entry.rootBytes ?? b64uDecode(entry.root, "channel root");

// ---------------------------------------------------------------- the notices

/** A notice is a thing that happened to this device, not a step in a flow. */
/**
 * §3.4.1b: this device could not write the in-flight pairing record.
 *
 * ⚠️⚠️ THE INTERFACE HAS TO AGREE WITH THE RECORD, AND WITHOUT THIS IT SAID THE
 * OPPOSITE. `keepOpen.kept` tells the person in as many words that closing the
 * browser is safe and that they can carry on next time they type their KEY — which
 * is true exactly when the record exists. On a device with a full or refused store
 * it did not, the friend was left waiting on a session that could never be
 * completed, and nothing anywhere said so.
 *
 * ⚠️ NOT AN `alarm`. Nothing is broken and nothing was attacked: one capability is
 * missing and there is one thing to do about it. The alarm styling belongs to §3.5.
 *
 * ⚠️ SUPPRESSED IN GHOST, where `keepOpen.ghost` already says this and says it
 * better — §3.4.1b rule 2 means a Ghost pairing never survives the tab by design,
 * so the screen is already telling the truth and a second copy of it is noise.
 */
function warnNotDurable() {
  if (isGhost()) return;
  notice("not-durable", () => copy.pairing.notDurable);
}

/**
 * Every panel that is on screen right now, in the order they were put there.
 *
 * ⚠️⚠️ D-169 — `#notices` IS NOT A SCREEN, AND THAT IS WHY IT WAS THE HOLE IN THE
 * LANGUAGE SWITCH. `only()` shows the control only where `RERENDER` can redraw the
 * screen — *"a control that changed half the words would look like it had worked"* —
 * and that guarantee is per SCREEN. A notice sits ABOVE the screens (`index.html`),
 * so it fell outside the promise on screens where the promise was made: Hannu found
 * a red §7.3.1 panel still in English under a list that had just become Finnish.
 *
 * ➡️ **A GUARANTEE MADE PER CONTAINER DOES NOT COVER WHAT LIVES OUTSIDE THE
 * CONTAINER.** The fix is not a second `RERENDER` table anybody could forget to add
 * a row to — it is that `notice()` now takes the WORDS AS A FUNCTION, so a panel
 * that cannot be re-said in the other language is not a panel this file can make.
 */
const liveNotices = new Map();

/**
 * Put a panel on screen — `build()` is re-run whenever the language changes.
 *
 * It returns either the sentence, or `{ body, alarm, actions }` when there is more
 * than a sentence. It MUST read `copy` at call time rather than close over a string:
 * that is the whole property, and `test/app-document.mjs` is what keeps it true.
 */
function notice(id, build) {
  liveNotices.set(id, build);
  paintNotice(id, build);
}

function paintNotice(id, build) {
  const made = build();
  const { body, alarm = false, actions = [] } = typeof made === "string" ? { body: made } : made;
  document.querySelector(`[data-notice="${id}"]`)?.remove();
  const el = document.createElement("section");
  el.className = `panel${alarm ? " alarm" : ""}`;
  el.dataset.notice = id;
  // ⭐⭐ D-179's OWED QUESTION, ANSWERED FOR THE PANELS. A panel is appended to a
  // container that sits above every screen, WITHOUT anybody pressing anything — which
  // is precisely the change a screen reader is silent about unless the element says it
  // is a message. `role="alert"` announces at once and `role="status"` waits for a
  // pause; the split is the same one that decides the styling, so the two cannot drift.
  el.setAttribute("role", alarm ? "alert" : "status");
  const p = document.createElement("p");
  p.textContent = body;
  el.append(p);
  for (const a of actions) {
    const extra = document.createElement("p");
    extra.className = "note";
    extra.textContent = a.note ?? "";
    if (a.note) el.append(extra);
    // ⚠️ A NOTE WITH NO BUTTONS IS A PANEL SHAPE (D-173). `for (const b of a.buttons)`
    // threw on it, so the only way to put a second paragraph on a panel was to give
    // the person something to press — which is the wrong way round for a panel whose
    // whole content is "this did not happen, and here is what the server said".
    if (!a.buttons?.length) continue;
    const row = document.createElement("div");
    row.className = "row";
    for (const b of a.buttons) {
      const button = document.createElement("button");
      button.className = b.className ?? "secondary";
      button.textContent = b.label;
      button.addEventListener("click", b.onClick);
      row.append(button);
    }
    el.append(row);
  }
  // ⭐⭐⭐ D-185 — WHICH PANELS A PERSON MAY CLOSE IS DERIVED FROM THE PANEL, NOT LISTED.
  //
  // 15 of 19 `notice()` call sites passed no buttons, so a panel that appeared stayed
  // until some other code removed it, and 10 of those had nothing to do with an alarm.
  // The rule Hannu chose is *the informational ones may be closed and the alarms may
  // not*, and the shape already says which is which: an `alarm` is §3.5's register and
  // must stand until its cause is gone, and a panel that carries `actions` already has
  // a way out that says something more useful than "close".
  //
  // ⚠️⚠️ A SET OF IDS WOULD HAVE BEEN THE OBVIOUS IMPLEMENTATION AND IT IS THE WRONG
  // ONE. `RERENDER` is the standing example in this file of a table somebody must
  // remember to add a row to; D-169 removed one for exactly this reason. Derived from
  // the shape, a panel written next year obeys the rule without knowing it exists —
  // and `test/app-document.mjs` pins today's partition so the set cannot move in
  // silence.
  //
  // ⚠️ `clearNotice` AND NOT `el.remove()`. The builder must leave `liveNotices` too,
  // or the next language change (D-169) paints the closed panel straight back.
  if (!alarm && actions.length === 0) {
    const row = document.createElement("div");
    row.className = "row";
    const close = document.createElement("button");
    close.className = "secondary";
    close.textContent = copy.notices.close;
    close.addEventListener("click", () => clearNotice(id));
    row.append(close);
    el.append(row);
  }
  $("notices").append(el);
}

const clearNotice = (id) => {
  liveNotices.delete(id);
  document.querySelector(`[data-notice="${id}"]`)?.remove();
};

/**
 * A control could not do what it said, and nothing was changed — D-173.
 *
 * ⚠️⚠️ THREE CONTROLS AWAITED A ROSTER WRITE AND CAUGHT NOTHING: `#delete`,
 * `#sas-wrong` and `#rename`. A roster write is an HTTP PUT and can be refused for
 * four ordinary reasons, and every one of them arrived as an unhandled rejection in
 * a console nobody has open. This is what they say instead.
 *
 * ⚠️ TWO SENTENCES, FROM TWO PLACES, AND THEY ARE NOT INTERCHANGEABLE. `what()` is
 * this product saying which act did not happen and what is therefore unchanged;
 * `sentenceFor(err)` is the reason, from the table `flow/roster.js` fills and
 * `test/copy.mjs` keeps complete. A panel with only the reason would leave the
 * person to work out what it was the reason FOR.
 *
 * ⚠️ `what` IS A FUNCTION because `notice()` re-runs its builder on every language
 * change (D-169), and a panel that could not be re-said in Finnish is a panel this
 * file may not make.
 */
function sayNothingChanged(err, id, what) {
  noteProblem(err);
  notice(id, () => ({ body: what(), alarm: true, actions: [{ note: sentenceFor(err) }] }));
}

/**
 * Say every panel again, in the language just chosen.
 *
 * ⚠️ IN INSERTION ORDER, because each re-said panel is appended at the end — walking
 * the map in the order it was filled leaves the column exactly as it was. A panel
 * that arrived while the person was reading is not moved by translating it.
 */
function repaintNotices() {
  for (const [id, build] of liveNotices) paintNotice(id, build);
}

/** §7.3.1a's notice, one panel per held conversation so the choice is per-entry. */
async function renderQuarantine() {
  const pending = await session.quarantine.pending();
  clearNotice("quarantine");
  if (pending.length === 0) return;
  notice("quarantine", () => ({
    body: copy.deletion.suspect(pending.length),
    actions: [
      {
        note: `${copy.deletion.undoIsLocal} ${copy.deletion.quarantineWindow}`,
        buttons: pending.flatMap((entry) => [
          {
            label: `${copy.deletion.keep}: ${entry.name || "unnamed"}`,
            onClick: async () => {
              await session.quarantine.restore(entry.root);
              await renderQuarantine();
              await openHome();
            },
          },
          {
            label: `${copy.deletion.agree}: ${entry.name || "unnamed"}`,
            className: "secondary",
            onClick: async () => {
              await forgetLocally(entry, session.vault, scopeOfRecords());
              await session.quarantine.forget(entry.root);
              await renderQuarantine();
              await openHome();
            },
          },
        ]),
      },
    ],
  }));
}

/** §7.3.2 rule 3 and §7.3.1 rule 4 — things the roster flow noticed. */
function renderWarnings() {
  // ⚠️⚠️ D-168 — GHOST MODE HAS NO ROSTER AT ALL, and this became reachable from Ghost the
  // moment the drain moved off the conversation list. §7.6 keeps no identity and writes
  // nothing durable, so there is no roster to have been written from anywhere else, and
  // `session.roster` is genuinely absent rather than empty. Both new call sites — the send
  // and the drain — run in both modes.
  if (!session?.roster) return;
  for (const w of session.roster.takeWarnings()) {
    if (w.kind === "version_mismatch") notice("mismatch", () => ({ body: copy.list.versionMismatch, alarm: true }));
    else if (w.kind === "name_unresolved") notice("rename", () => copy.list.nameUnresolved(w.kept));
    else if (w.kind === "unexplained_removal")
      notice("unexplained", () => ({ body: copy.list.unexplained(w.count), alarm: true }));
    else if (w.kind === "role_conflict") notice("role", () => copy.list.roleConflict);
    else if (w.kind === "memo_conflict") notice("memo", () => copy.list.memoConflict);
    // ⚠️⚠️ D-168 — AN ALARM, AND THE ONLY ONE HERE THAT IS NOT ABOUT THE SERVER. The other
    // three report something wrong with what arrived; this reports something ordinary that
    // this product cannot support (§7.3.1 rule 1, D-045) and has never mentioned. Hannu
    // measured the cost of the silence on 2026-08-26: two browsers, one KEY, and the peer's
    // replies reaching only one of them with no error at either end.
    // ⭐⭐⭐ AND WHICH OF THE TWO, because the same evidence over two spans is two claims.
    // `watched` means this document read across the whole span and the other place wrote
    // while the person was here; `away` means the baseline came from §7.3.2's mark, which
    // has no clock, so the change may be days old. Both stay alarms — see `flow/roster.js`.
    else if (w.kind === "elsewhere")
      notice("elsewhere", () => ({
        body: w.span === "away" ? copy.list.elsewhereAway : copy.list.elsewhere,
        alarm: true,
      }));
  }
}

// ------------------------------------------------------------- §7.3 the chat list

/**
 * ⚠️ IT BUILDS THE LIST BEFORE IT SHOWS THE SCREEN, and that is not only about a
 * flash of empty panel. The entries come from `await`ed storage, so a screen shown
 * first is a screen that says "No conversations yet" to somebody who has some —
 * for one frame in development and for as long as a slow disk takes on the device
 * this product is aimed at. D-016's failure is a user believing their
 * conversations are gone; it does not need to be true for long to do its damage.
 */
async function openHome() {
  // §7.5.4: somebody who pressed Start and went back has nothing here yet, and an empty list with controls would say otherwise.
  if (isUnsaved() && session.roster.channels().length === 0 && !(await flow.loadInFlight(pairingStore(), { api }))) {
    if (await closeSession()) {
      here.empty = true;
      showGate();
    }
    return;
  }
  // ⚠️⚠️ §4.3's SECOND TIER IS MANDATORY, AND THIS IS THE DOOR IT STANDS IN. Every Kept
  // path that reaches a conversation list comes through here — the ordinary unlock, a
  // resumed pairing, a joiner who has just finished one — so one check covers all of
  // them, and `savePin` comes straight back to this function afterwards.
  if (session && !isGhost() && !session.pinRecord) {
    // ⚠️ RE-READ BEFORE DEMANDING, AND ONLY THEN. One browser can hold two tabs of the
    // same identity (§4.2), and the tab that did not choose the PIN would otherwise
    // demand a second one and write over the first. The read costs nothing on the
    // ordinary path because the ordinary path never reaches this branch twice.
    session.pinRecord = await readPinRecord();
  }
  /**
   * ⭐⭐⭐⭐ PROTOCOL §7.5.3 / D-200 — THE TIER IS STILL MANDATORY AND IT NOW HAS TWO
   * RIGHT ANSWERS. §4.3's second tier asks *can this person prove they are the owner*,
   * and a §7.5 record answers it as well as a PIN does. So the demand is conditioned on
   * NEITHER existing, which is the whole of what makes "remove my PIN" a deletion rather
   * than a new stored state — and what makes turning §7.5 off in a browser with no PIN
   * land back here, by this same line, with nothing to keep in step.
   */
  // ⛔ NOT IN A BROWSER THAT REMEMBERS (§7.5.4 rule 13): before the words are saved a forgotten PIN would have no way back at all,
  // and after it the PIN is offered once and not demanded.
  if (session && !isGhost() && !session.pinRecord && !session.quickOn && !session.remembered) {
    await showPinSet(openHome);
    return;
  }
  /**
   * §7.5's offer — Hannu's choice on 2026-09-12: *"right after they type their KEY, in
   * a later session"*.
   *
   * ⚠️⚠️ IT IS BELOW THE PIN GATE AND ABOVE THE LIST, AND BOTH EDGES MATTER. Above the
   * list, because an offer that arrived after the conversations were on screen would be
   * an interruption rather than an answer to the wait just paid for. Below the PIN,
   * because §4.3's second tier is mandatory and this one is not — asking a person to
   * choose between two secrets in one sitting is how neither gets read.
   *
   * ⚠️ AND NOT ON THE FIRST SESSION. `typedTheKey` is false on the way out of setup, so
   * somebody who has just written down eight words is not also asked about passkeys.
   */
  if (typedTheKey && (await quickOfferDue())) {
    typedTheKey = false;
    showQuickOffer();
    return;
  }
  forgetEnrolMaster();
  await watch(null); // this tab is displaying nothing; the leader can stop for it
  text("home-title", copy.list.title);
  // ⚠️ HERE AS WELL AS IN `paintCopy`, AND BOTH ARE NEEDED. `paintCopy` runs on a
  // language change; this runs when the state behind the label changes — turning the
  // feature off comes straight back to this function, and the label it left behind
  // would otherwise still offer to stop something that has stopped.
  paintQuickSetting();
  // D-200, and here for `paintQuickSetting`'s reason: turning §7.5 off comes straight back
  // to this function, and it is what decides whether the PIN may be removed at all.
  paintPinSetting();
  // D-139: `#create` is the floating button, so its name is an attribute.
  // ⚠️⚠️ D-191: AND NOW ALSO ITS TEXT. The note here used to end "a circle cannot hold a
  // sentence", which was true and was the wrong thing to conclude — the circle was the
  // part that could be changed. Both are written from ONE constant: the accessible name
  // and the visible name of a control must be the same words, or a person reading the
  // screen and a person hearing it are being told about two different buttons.
  // ⚠️ The `aria-label` STAYS even though the text alone would now name it. It is what
  // `probe-accessible-names` reads, and dropping it would make the name depend on
  // whether `openHome()` has run yet — which on the boot path it has not.
  paintListControls();
  $("create").setAttribute("aria-label", copy.list.start);
  text("create-label", copy.list.start);
  // ⚠️ ROUND 19'S SECOND DOOR, AND IT SAYS THE SAME SENTENCE ON PURPOSE. The ＋ and this
  // item are one act; two names for it would be two things to learn. See `index.html`.
  text("menu-create", copy.list.start);
  text("check", copy.nav.checkForChanges);
  // D-151: the previous answer belonged to the previous press.
  text("check-note", "");

  const quarantined = await session.quarantine.list();
  const entries = await quarantineFlow.withRestored(session.roster.channels(), quarantined);

  // The leader resolves another tab's announced channel hash to a roster entry
  // through this, so it is rebuilt whenever the list is.
  hashed.clear();
  for (const entry of entries) hashed.set(await rosters.rootHash(rootBytesOf(entry)), entry);
  if (session.tabs.isLeader) await syncStreams();

  const list = $("channels");
  list.replaceChildren();
  if (entries.length === 0) {
    const p = document.createElement("p");
    p.className = "note";
    p.textContent = copy.list.empty;
    list.append(p);
  }
  for (const entry of entries) {
    const b = document.createElement("button");

    // D-139 — WhatsApp's row: a round mark, the name, and a second line under it.
    //
    // ⚠️⚠️ THE MARK IS A MONOGRAM AND THERE IS NO PHOTOGRAPH BEHIND IT. That is a
    // property of this product rather than something not built yet: haamu has no
    // profile pictures, nothing about a person travels to the server, and a face on
    // this screen would be the first thing that did. WhatsApp shows a monogram
    // before a photograph is set, so the shape is faithful and the gap is honest.
    //
    // ⚠️ AND THE SECOND LINE IS THE ROLE, NOT A MESSAGE PREVIEW. WhatsApp puts the
    // last message there. Doing that here would paint plaintext from a conversation
    // onto the screen that is showing whenever the app is open and unlocked — which
    // is a decision about §7 and shoulder-surfing, not about layout, and it is not
    // one to make in a design pass. The role is what this list already knew.
    // ⚠️ TWO FORMATTERS AND ONE `Date`. `toLocaleTimeString()` on its own prints seconds,
    // which is noise in a list; the row wants the minute the conversation began and nothing
    // finer. `test/app-document.mjs` reads this line and requires BOTH calls, because a
    // sample argument is a claim about a call site and D-164 is what happens when it drifts.
    //
    // ⚠️⚠️ `hour: "numeric"` AND NOT `"2-digit"`, AND THAT IS A FINNISH DECISION. Both were
    // rendered before choosing: `2-digit` gives *klo 09.05*, and a Finnish clock is written
    // *klo 9.05* — the leading zero is not wrong, it is not what anybody writes. Nothing here
    // is a column, so there is no alignment to trade for it. English is unharmed either way.
    const began = new Date((entry.created ?? 0) * 1000);
    const name =
      entry.name ||
      copy.list.unnamedOn(
        began.toLocaleDateString(),
        began.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
      );

    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    // ⚠️ `[...name][0]` AND NOT `name[0]`. A JavaScript string is indexed by UTF-16
    // code unit, so `name[0]` on a name beginning with an emoji or any character
    // outside the basic plane yields half a surrogate pair and renders as `�`. The
    // spread iterates code points. A conversation may be called anything at all.
    avatar.textContent = [...name.trim()][0] ?? "";
    b.append(avatar);

    const meta = document.createElement("span");
    meta.className = "chatmeta";

    const title = document.createElement("span");
    title.className = "name";
    title.textContent = name;
    meta.append(title);
    if (entry.local) {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = copy.list.localOnly;
      title.append(tag);
    }

    const who = document.createElement("span");
    who.className = "who";
    who.textContent = entry.role === "I" ? copy.list.roleI : copy.list.roleJ;
    meta.append(who);

    b.append(meta);
    b.addEventListener("click", () => openConversation(entry));
    list.append(b);
  }

  // §7.3.2: a device unlocking with no local history has no high-water mark, and
  // that is exactly where the rollback aims. It cannot be closed — there is nothing
  // to compare against on a genuinely new device — so the client shows what the
  // blob asserts about ITSELF, and §7.3.2 requires that this be recorded as weak.
  const state = session.roster.freshness;
  if (state?.state === "unknown") {
    const r = session.roster.roster;
    const when = new Date((r.written_at ?? 0) * 1000).toLocaleDateString();
    text("home-note", copy.list.noHistory(when, r.channels.length));
  } else {
    text("home-note", "");
  }

  // D-130, on the screen somebody who has just unlocked in a new browser lands on.
  // ⚠️ It is counted rather than listed: the entries needing it are already on this
  // screen, and a second list of the same names beside them would be noise.
  const waiting = (await Promise.all(entries.map((e) => neverHeldHere(e)))).filter(Boolean).length;
  text("home-reconnect", waiting > 0 ? copy.chat.reconnect.some(waiting) : "");
  show("home-reconnect", waiting > 0);

  renderWarnings();
  await renderQuarantine();
  only("home");
}

/**
 * Where "back" goes, which is not the same place in the two modes.
 *
 * Kept mode has a list and everything returns to it. §7.6's mode has no list —
 * there is the one conversation if there is one, and the offer to start one if
 * there is not.
 */
async function backToStart() {
  if (!session) return showGate(); // it was closed under this screen: another tab upgraded the app, or deleted the chats
  if (!isGhost()) return openHome();
  const entry = await session.ghost.channel();
  if (!entry) return showGhostStart();
  return openConversation({ ...entry, rootBytes: b64uDecode(entry.root, "channel root") });
}

/**
 * What this device is showing, as one string, so that §7.3.3 case 5 can say whether
 * anything actually arrived (D-151).
 *
 * ⚠️ `generation` IS DELIBERATELY NOT IN IT. It moves every time a message is sent and
 * never because another device wrote the roster, so a check that found nothing would
 * report a change whenever the person had been talking. What CAN arrive from another
 * device is a channel added, renamed, verified or deleted, and §7.3.1a's wipe — which
 * empties `channels` and shows up as a change for that reason.
 */
async function listSignature() {
  const held = await session.quarantine.list();
  return JSON.stringify([
    session.roster.channels().map((c) => [c.root, c.name, c.role, c.verified]),
    held.length,
  ]);
}

// §7.3.3 case 5, and the interface must say plainly that it is a moment the server
// sees this user. That honesty is the section's own requirement.
//
// ⭐⭐ D-151 — IT SAID NOTHING WHEN IT WORKED. *"I have never noticed anything happening
// from pressing that?"* — because in the ordinary case nothing does: the roster comes
// back identical and `openHome()` redraws the same list. The only reply this control had
// was `access_rule` on a second press, so the person pressing it learned that it either
// does nothing or complains. Now all three replies go to one slot beneath it.
$("check").addEventListener("click", async () => {
  try {
    const before = await listSignature();
    await session.roster.check();
    await openHome();
    text("check-note", (await listSignature()) === before ? copy.nav.checked : copy.nav.checkedChanged);
  } catch (err) {
    text("check-note", describeIdentity(err));
  }
});

// ------------------------------------------------------------------ §6 the chat

/**
 * Open a conversation.
 *
 * ⚠️⚠️ `generation` COMES FROM THE ROSTER AND GOES BACK TO IT, and that is the
 * seam step 5 left open. §6.3 puts the session generation in the roster rather
 * than in session storage precisely because a device migration loses the session
 * store and keeps the roster: with the counter in the wrong place a restored
 * device restarts at generation 1, the peer treats the second migration as a
 * replay, and the channel is dead with no way to re-pair (§3's links are
 * single-use). `flow/message.js` awaits the callback before the message goes out.
 *
 * ⭐ A LOCAL-ONLY CHANNEL HAS NO ROSTER ENTRY TO WRITE TO (§7.3.1a's undo), so its
 * generation is carried in the quarantine record instead. It is the one case where
 * the counter is not in the roster, and it is sound for the same reason the
 * conversation itself is: nothing else will ever write to that channel again.
 */
function openChannelFor(entry) {
  const root = rootBytesOf(entry);
  return messageFlow.openChannel({
    api,
    backend: session.backend,
    scope: scopeOfRecords(),
    pickleKey: session.pickleKey,
    channelRoot: root,
    role: entry.role,
    generation: entry.generation ?? 0,
    onGeneration: async (g) => {
      // ⭐ GHOST MODE PUTS IT IN `sessionStorage` AND §7.6 NAMES IT SPECIFICALLY.
      // There is no roster, and leaving the counter in memory means an ordinary OS
      // page discard — the exact event `sessionStorage` was chosen to survive —
      // resets it below what the peer has already accepted, after which §6.3 rule 1
      // rejects everything this user sends, silently.
      if (isGhost()) {
        await session.ghost.setGeneration(g);
        return;
      }
      if (entry.local) return; // see the note above
      await session.roster.setGeneration(root, g);
      session.tabs.announce("roster", { id: TAB_ID });
    },
    // ⚠️ THE CRITICAL SECTION, ACROSS TABS (step 9). It makes a conflicting write
    // rare; what makes one SAFE is `storage/sessions.js` refusing a stale write,
    // and that holds with or without this.
    guard: (hash, fn) => session.tabs.withChannel(hash, fn),
  });
}

/**
 * Every sentence the conversation screen shows, put where it goes — the same idea as
 * `paintCopy()`, one screen down.
 *
 * ⚠️⚠️ IT IS A FUNCTION FOR D-152'S REASON RATHER THAN FOR TIDINESS. These lines have
 * to run again when the language changes, and the obvious way to do that is to copy
 * them into `RERENDER.chat` — which would be **two paths to one sentence, and two
 * paths to one sentence is two homes for one sentence.** D-157 found the last one of
 * those still standing months after the fact. One home, two callers.
 *
 * ⚠️ PAINT ONLY. `openConversation` does the rest — the channel, the log, the watch —
 * and none of it may move in here, because this is called on a conversation that is
 * already open and a second call must change nothing but what is written.
 */
function paintConversation(entry) {
  text("chat-name", entry.name || (isGhost() ? copy.chat.thisOne : copy.list.unnamed));
  text("chat-ttl", copy.chat.ttl);
  text("chat-local", entry.local ? copy.chat.localOnly : "");
  show("chat-local", Boolean(entry.local));
  $("text").placeholder = copy.chat.placeholder;
  // D-139: a circular icon button — see `.send` in `app.css` for why the shape is
  // load-bearing rather than decorative. Its name is an attribute for the same
  // reason `#create`'s is.
  $("send").setAttribute("aria-label", copy.chat.send);

  // ⚠️ THE GHOST BANNER STAYS ON THE CONVERSATION, not only on the screen that
  // offered the mode. §7.6's own warning is that the tab "returns looking exactly as
  // though the conversation should still be there, and it is gone" — a person who
  // chose this two hours ago has no other reminder of which mode they are in, and
  // the difference between the modes is what happens when they close the tab.
  text("chat-ghost", isGhost() ? copy.ghost.what : "");
  show("chat-ghost", isGhost());

  // Ghost mode has no list, so there is nowhere to go Back to, nothing a rename
  // would be written into, and deleting the one conversation IS ending the session.
  show("back-home", !isGhost());
  show("rename", !isGhost());
  text("rename", entry.name ? copy.nav.rename : copy.nav.giveName);
  show("delete", !isGhost());
  show("ghost-end", isGhost());
  text("ghost-end", copy.ghost.end);
}

async function openConversation(entry) {
  openEntry = entry;
  $("log").replaceChildren();
  await olm.initOlm();

  const hash = await rosters.rootHash(rootBytesOf(entry));

  if (isGhost()) {
    // The root's bytes, held for §7.8 step 2 — see `keysOf`. And `hashed`, because
    // `syncStreams` resolves a channel hash back to an entry through it in both
    // modes, and in this one there is exactly one row to put there.
    session.root = rootBytesOf(entry);
    hashed.clear();
    hashed.set(hash, entry);
    // §4.3's watcher, armed here rather than at the start of the session: before
    // there is a conversation there is nothing to cover, and the screen it would
    // cover is the one holding a single-use link the person is trying to send.
    //
    // ⚠️⚠️ ONE TIER, AND THE ABSENT `onLock` IS THE STATEMENT RATHER THAN AN OMISSION.
    // §7.6 has no phrase and no roster, so dropping the derived set here is not a lock
    // but a silent ending on a timer — D-073, found by building it. What this mode can
    // honestly do is cover, so it covers, and it goes on covering for as long as the tab
    // lives instead of stopping after one long window.
    lockWatch?.stop();
    lockWatch = lockFlow.watchIdleness({ onCover: coverDue });
  }

  // ⚠️ THIS TAB'S OWN CHANNEL OBJECT, AND IT EXISTS WHETHER OR NOT THIS TAB LEADS.
  // Sending is not the leader's job — the person types in whichever tab is in
  // front of them — so every tab needs one. Two objects for one channel in one
  // browser is fine and is the arrangement the guard and the conditional write are
  // written for: the stored record is the only state either of them shares.
  channel = openChannelFor(entry);

  paintConversation(entry);

  await renderLog(hash);
  await showConversationState(entry);
  only("chat");
  toNewest();
  await watch(hash);
  await reconnectAutomatically(entry, hash);
}

/** Conversations this tab is already reconnecting, so an open cannot send twice. */
const reconnecting = new Set();

/**
 * A conversation this browser holds but cannot receive on reconnects itself, by
 * sending one message — HANNU'S DESIGN, 2026-08-18.
 *
 * ⚠️⚠️ IT IS ON **OPEN**, NOT ON UNLOCK, AND THAT IS HIS WORDING DOING REAL WORK:
 * *"at the same time when it writes that notification"*. The notification is written
 * when a conversation is opened, so this sends one message per conversation the person
 * actually looks at — where reconnecting everything at unlock would send a burst of
 * traffic nobody asked for, to peers the person had no intention of contacting.
 *
 * ⭐⭐ AND IT REPAIRS A PROMISE THE ENDING ALREADY MAKES. `copy.ending.confirm` says the
 * conversations *"come back on this one when you type the KEY"* — true of the list, which
 * is server-held, and **false of being able to receive**, because §7.8 step 2 clears the
 * `conversation` store where the session state lives. Until now that sentence overstated
 * what typing the KEY restored. With this, it is true again.
 *
 * ⚠️⚠️ IT DOES NOT RECOVER ANYTHING ALREADY LOST, and no amount of care here could.
 * Messages the peer sent to the session that is gone were encrypted to it; §6.2's forward
 * secrecy is exactly the property that makes them unreadable. This stops the NEXT ones
 * being lost. The red lines for the old ones are still correct and still appear.
 *
 * ⚠️ A FAILED SEND LEAVES EVERYTHING AS IT WAS — no session, banner still up, and the
 * next open tries again. That is why nothing here is recorded as "done": the state that
 * says whether it worked is the session record itself, which is the only honest witness.
 */
async function reconnectAutomatically(entry, hash) {
  if (isGhost() || entry.local) return;
  if (reconnecting.has(hash)) return;
  // ⛔⛔ NEVER INTO A CONVERSATION THE PEER HAS CLOSED — PROTOCOL §6.3.1 rule 5 (D-172),
  // AND THE RULE WAS ALREADY WRITTEN FORTY LINES AWAY. `showConversationState` computes the banner as
  // `!closed && neverHeldHere(...)` and says why: advice to send a message cannot work
  // once the other end is gone. This function asked only the second half — so the app
  // could send, by itself, into a mailbox nobody will ever drain again, which is the
  // exact defect §6.7.1 was written to end.
  //
  // ⭐ AND THE PRODUCT ALREADY HOLDS THE PERSON TO THIS RULE: while closed the composer
  // is hidden AND disabled. The guard was on the human and not on the app.
  //
  // ⚠️⚠️ THIS LINE IS NO LONGER THE GUARANTEE, AND MUST NOT BE READ AS ONE. §6.7.1
  // rule 5 now lives in `flow/message.js`, at the single point where sending happens,
  // because D-172 was what two hand-written copies of one rule cost. What survives
  // here is an EARLY EXIT: it keeps this function from starting work — an Olm init, a
  // record load, a generation raise — that the send path would refuse at the end of.
  // Deleting it would change no outcome. Deleting the one in `sendOnce` would.
  if (await store.loadClosed(session.backend, scopeOfRecords(), rootBytesOf(entry))) return;
  if (!(await neverHeldHere(entry))) return;
  reconnecting.add(hash);
  try {
    await deliver(copy.chat.reconnect.sent);
    // The banner's condition is now false — re-ask rather than assume, because the
    // send is what changed it and a send that half-worked must not clear it.
    await showConversationState(entry);
  } catch {
    // ⚠️ SILENT ON PURPOSE, AND IT IS THE ONE PLACE IN THIS FILE THAT IS. The person
    // did not press anything; a red "not sent" line for an action they never took would
    // be a fault report about the app's own idea. The banner is still on screen, still
    // says what to do, and doing it by hand is the fallback.
  } finally {
    reconnecting.delete(hash);
  }
}

/**
 * Put the newest message on screen — AFTER the chat is the screen on show.
 *
 * ⚠️⚠️ `line()` ALREADY ASKS FOR THIS AND IT CANNOT WORK FROM `renderLog`. A
 * panel that is not on show is `display: none`, an element with no box has
 * `scrollHeight` 0, and assigning `scrollTop` to it is a no-op that does not
 * fail — measured, 40 messages: `scrollHeight 0, clientHeight 0, scrollTop 0`
 * while hidden, and `scrollHeight 3880, scrollTop 0` the moment it is shown. So
 * the whole history is drawn, every line of it asks to be scrolled to, and the
 * box arrives at the top anyway.
 *
 * ⭐⭐ AND THIS IS WHY IT WAS "NOT ALWAYS" — the part that had to be measured
 * rather than reasoned out. The box KEEPS the scroll offset it was left at
 * earlier in the same page life: traced at the instant the panel is revealed, on
 * a build with no scroll in it at all, it read 498px. So a conversation opened,
 * left and opened again looks right, because what is on screen is a LEFTOVER.
 * Reload the app and there is no leftover, and every conversation opens at its
 * oldest message — which is exactly the case Hannu reported, the OLD ones, the
 * ones he came back to.
 *
 * ⚠️ It is also why `browser-one-client.mjs` asserted this property and PASSED on
 * the broken build, and why the probe written to replace it passed on both builds
 * until it reloaded the page first. A stale offset that happens to be correct is
 * indistinguishable from a fix unless the measurement starts from a fresh page.
 */
function toNewest() {
  $("log").scrollTop = $("log").scrollHeight;
}

/**
 * §3.6.2's verification state and §6.7.1's closed marker, as this screen shows
 * them.
 *
 * ⚠️ THE UNVERIFIED BANNER IS QUIET ON PURPOSE, AND THAT IS A SECURITY DECISION.
 * The channel is end-to-end encrypted, it is not known to be intercepted, and the
 * overwhelmingly likely truth is that it is exactly who the person thinks. A
 * banner that shouted at every ordinary conversation would be trained away inside
 * a week — and then it would be worth nothing on the day it mattered. It states
 * one specific unproven thing, and offers the control that closes it.
 */
/**
 * D-130 — does this browser hold the conversation but none of the keys that read it?
 *
 * Opening the app in a different browser is §6.3's *"cleared storage, or device
 * migration"* reached by an act nobody would describe as one. The KEY recovers the
 * identity and the roster, which live on the server (§7.3); the Olm session state
 * and the message log are device-local and do not travel. The channel then works
 * in one direction only — this device can send, and everything the peer sends is
 * unreadable — until this device sends once and the peer adopts the new generation.
 *
 * ⚠️⚠️ THE GENERATION IS WHAT SEPARATES A MIGRATION FROM A NEW PAIRING, and without
 * it this would shout at every conversation the moment it was created. Both have an
 * empty session record. A channel nobody has sent on yet stands at generation 0 and
 * is simply new; a channel at 1 or more has had a session, and if this device holds
 * none of it then that session was somewhere else.
 *
 * ⭐ It clears itself: the first send writes a session into the record, so the
 * banner is gone the moment the thing it asks for has been done. Nothing has to
 * remember that it was dismissed, which is why there is no dismiss control.
 */
async function neverHeldHere(entry) {
  // Ghost mode keeps no roster and a local-only conversation is not on the server,
  // so neither can be reached by opening a second browser at all.
  if (isGhost() || entry.local) return false;
  if (!(entry.generation > 0)) return false;
  const { record } = await store.loadRecord(session.backend, scopeOfRecords(), rootBytesOf(entry));
  return Object.keys(record.sessions).length === 0;
}

async function showConversationState(entry) {
  const closed = await store.loadClosed(session.backend, scopeOfRecords(), rootBytesOf(entry));

  // ⚠️ NOT WHILE CLOSED. §6.7.1's banner says the other person has gone; inviting
  // a message to reconnect underneath it would be advice that cannot work.
  const reconnect = !closed && (await neverHeldHere(entry));
  show("chat-reconnect", reconnect);
  text("reconnect-what", copy.chat.reconnect.what);
  text("reconnect-why", copy.chat.reconnect.why);
  text("reconnect-cost", copy.chat.reconnect.cost);

  show("chat-closed", Boolean(closed));
  text("closed-what", copy.closing.theyLeft);
  text("closed-more", copy.closing.theyLeftWhat);
  text("closed-yours", copy.closing.yoursIsYours);
  text("closed-next", copy.closing.startAnother);

  // ⚠️ HIDDEN *AND* DISABLED. Hiding alone leaves a form a keypress can still
  // submit; disabling alone leaves a box that invites typing into a conversation
  // whose other end is gone.
  show("composer", !closed);
  $("send").disabled = Boolean(closed);
  $("text").disabled = Boolean(closed);

  const verified = Boolean(entry.verified);
  show("chat-unverified", !verified && !closed);
  // ⚠️⚠️ `unverified-more` IS DELETED ON THE TESTER ROUND'S EXPLICIT INSTRUCTION
  // (D-112). It read *"Nothing says anything is wrong, and it is encrypted either
  // way"* and Hannu's verdict was four words: **"Do not use this, confused
  // everyone."** Every clause was true; it opened with an abstract subject asserting
  // a negative, and a person reading "nothing says anything is wrong" on a security
  // banner does not leave reassured — they leave asking what would have to say it.
  // The obligations it carried are met by `unverified` below, which still refuses to
  // call the conversation insecure, and by `terms["six-digits"]`, which states
  // positively what the check is for.
  text("unverified-ask", copy.verification.ask);
  text("unverified-what", copy.verification.unverified);
  text("verify-now", copy.verification.check);
  text("keep-title", copy.keep.title);
  text("keep-what", copy.keep.what);
  text("keep-show", copy.keep.show);
  text("keep-not", copy.keep.notNow);
  await paintKeepCard(entry);
  text("chat-verified", verified ? copy.verification.verified : "");

  /**
   * §3.5's warning, which lives here rather than on the pairing screen because
   * "non-dismissable" is a claim about the channel's whole life.
   *
   * ⚠️⚠️ IT IS NOT HIDDEN BY `closed`, AND IT IS THE ONLY BANNER HERE THAT IS NOT.
   * The others describe a state of the conversation; this one describes how the
   * conversation was OBTAINED, and that does not stop being true when the other
   * end leaves. A closing notice from an interceptor is exactly the moment a
   * person re-reads the screen for what happened.
   *
   * ⚠️ AND IT IS NEVER `verified`-GATED EITHER. Comparing the digits afterwards is
   * the right thing to do and it does not un-happen the second claim: it says the
   * person on the far end is the one you meant, not that nobody else ever held
   * the link. §3.6.2's answer and §3.5's evidence are different facts.
   */
  show("chat-tripwire", Boolean(entry.tripwire));
  text("tripwire-alarm-title", copy.verification.tripwireTitle);
  prose("tripwire-alarm-what", copy.verification.tripwire);
}

/**
 * Store what a drain produced. Returns how many were new.
 *
 * ⚠️ It runs in the LEADER, for conversations it may not be displaying — which is
 * why storing and rendering are two functions now. §5.4.1's retrieval and deletion
 * are separate steps, so the same message can be handed over twice after an
 * interrupted run, and after a reload the staged-but-unacknowledged ones come back
 * a third way. Deduplicate on the id, seeded from what is already on disk.
 */
async function storeIncoming(hash, entry, messages) {
  try {
    return await keepIncoming(hash, entry, messages);
  } catch (err) {
    // ⛔ What could not be stored is not known either. The ids are noted before the write, so the next reading took the message for an old one,
    // reported it as stored, and the server deleted the only copy (01.01.2027). The store says what is known, at the next reading.
    seen.delete(hash);
    throw err;
  }
}

async function keepIncoming(hash, entry, messages) {
  const known = seen.get(hash) ?? new Set(await knownIds(hash));
  seen.set(hash, known);
  const root = entry ? rootBytesOf(entry) : null;

  /**
   * §6.7.1 rules 5 and 8, decided from the LAST relevant message in the batch
   * rather than from whether one of each appeared.
   *
   * ⚠️ RULE 8 IS NOT A COURTESY. A client of this protocol cannot send after
   * closing — it has destroyed the ratchet — so anything arriving afterwards is a
   * hostile or broken peer, and leaving *"they have left"* over a screen that is
   * receiving messages would be this client lying about what is in front of it.
   */
  let closes = null;

  let stored = 0;
  for (const m of messages) {
    if (known.has(m.msgId)) continue;
    known.add(m.msgId);

    if (m.payload?.kind === payloads.KIND_CLOSED) {
      // ⭐ IT IS NOT A MESSAGE AND MUST NOT BECOME ONE. There is no `text` field
      // to render (§6.7.1 forbids one), the sentence a person reads belongs to
      // this client, and a row in the log would expire in 24 hours (§6.6) while
      // the fact that the peer has gone does not.
      closes = true;
      stored++;
      continue;
    }

    /**
     * ⚠️⚠️ *"A LATER MESSAGE **FROM THAT PEER**"*, AND THIS READ "A LATER ANYTHING"
     * (D-165, outside review slice C #4). Rule 8 clears the marker because content is
     * arriving and *"showing 'they have left' over a screen that is receiving messages
     * would be the client lying about what is in front of it"* — a premise that needs
     * the message to have been READ. An item with no payload is one this device refused:
     * §5.4.2's stale generation, a replay, a tampered envelope. Nothing about it is
     * evidence the peer sent anything.
     *
     * ⛔ SO THE SERVER COULD UN-CLOSE A CLOSED CONVERSATION. Requeue an old ciphertext
     * under a fresh `msg_id`, the refusal stages, the marker is cleared, the composer
     * comes back — and the person types into a mailbox nobody will ever drain again.
     * That is §6.7.1's founding defect, reinstated by the one party the section assumes
     * is hostile. The red line is still drawn below; only the marker is left alone.
     */
    if (m.payload) closes = false;

    /**
     * ⚠️⚠️ D-191: THE ONE FIELD THAT SAYS *WHICH* CASE IT WAS, KEPT. `unreadable()` draws
     * one sentence for three causes, and `noteProblem` never saw any of them — it records
     * THROWN exceptions, and a refusal is an ordinary return value. So on 2026-09-05 the
     * panel read `problem     none` on a screen that was reporting a problem, and the
     * report could not be resolved to a branch afterwards by anybody, including me.
     *
     * ⭐ `protocol/payload.js` ALREADY COMPUTES IT. `detail` carries `version: 1` or
     * `version: 3` or `kind: …`, it travels in the staged record, and it was being thrown
     * away one line below this. The fix is not new evidence; it is not discarding the
     * evidence that was already in hand.
     *
     * ⚠️ ONLY THIS ONE OF THE FOUR. The others name themselves on screen in sentences
     * nobody could confuse, and `staleSession` is EXPECTED after a device migration —
     * recording it would print a fault in the panel for the thing D-130 established is
     * not damage. `tampered` is deliberately left out too: it has the one sentence in the
     * product that accuses the server, so a person reporting it is already unambiguous.
     */
    if (m.failure === messageFlow.UNSUPPORTED) {
      const which = String(m.detail ?? "").replace(/\s+/g, "");
      noteProblem({ reason: "unsupported", which: which || null });
    }

    await session.messages.append(hash, {
      dir: "in",
      msgId: m.msgId,
      firstSeen: epochs.nowSeconds(), // §6.6: FIRST RECEIPT, never `sent_at`
      sentAt: m.payload?.sentAt ?? null,
      generation: m.generation,
      text: m.payload ? m.payload.text : unreadable(m),
      failure: m.payload ? null : m.failure,
    });
    stored++;
  }

  if (root && closes === true) await store.markClosed(session.backend, scopeOfRecords(), root, epochs.nowSeconds());
  if (root && closes === false) await store.clearClosed(session.backend, scopeOfRecords(), root);
  return stored;
}

/**
 * §6.6 while haamu stays open. Until 01.01.2027 messages went only when it was opened, so a tab that nobody closed showed them for as long
 * as it stood there, and a browser that remembers has no lock that would close it.
 *
 * ⚠️ Only where the page is on the screen: a telephone freezes a page that leaves it, and with it whatever its store was doing (ARCHITECTURE.md §4.2.3).
 */
const EXPIRY_MS = 5 * 60 * 1000;
async function expireNow() {
  const going = session;
  if (!going || dormant || ghostInert || document.visibilityState !== "visible") return;
  const gone = await going.messages.sweep(epochs.nowSeconds());
  if (gone > 0 && session === going && watching) await renderLog(watching);
}
setInterval(() => void expireNow().catch(noteProblem), EXPIRY_MS);
document.addEventListener("visibilitychange", () => void expireNow().catch(noteProblem));

const knownIds = async (hash) => (await session.messages.list(hash)).map((m) => m.msgId).filter(Boolean);

/**
 * Draw the whole log from the store.
 *
 * ⚠️ FROM THE STORE, ALWAYS, AND NEVER FROM WHAT A NOTICE CARRIED. A follower and
 * a leader looking at one conversation have exactly one thing in common, and it is
 * this database — so redrawing from it is what makes two tabs agree, and appending
 * whatever arrived over `BroadcastChannel` is what would make them drift.
 */
/**
 * msgIds already drawn as a PROVISIONAL refusal line (§5.4.2, first drain).
 *
 * ⚠️ CLEARED WHENEVER THE LOG IS REDRAWN, and that is not bookkeeping — these lines are
 * drawn and never stored, so a redraw erases them from the screen. A set that survived it
 * would remember having said something the person can no longer see, and the refusal
 * would go quiet again until the message was finally staged. Forgetting here is what
 * makes the next drain redraw it.
 */
const refusedShown = new Set();

async function renderLog(hash) {
  const log = await session.messages.list(hash);
  seen.set(hash, new Set(log.map((m) => m.msgId).filter(Boolean)));
  refusedShown.clear();
  $("log").replaceChildren();
  for (const m of log) line(m.text, m.dir === "out" ? "mine" : m.failure ? "bad" : "theirs", stamp(m));
}

// ------------------------------------------- ARCHITECTURE §4.2.3, a blocked store

/**
 * Is the shared store failing to answer, and is there another client to blame?
 *
 * `null` means it is answering. Otherwise `true` if the census found another client of
 * this identity and `false` if it did not — two different true sentences, and guessing
 * between them is the thing this session was told off for.
 */
let storeHeldBySibling = null;

/**
 * `storage/db.js` timed an operation past `STORE_SLOW_MS` — §4.2.3.
 *
 * ⚠️⚠️ THE CENSUS IS ASKED RATHER THAN ASSUMED. Only another connection to this origin
 * can hold a transaction for seconds — this document is running, so its own operations
 * drain — but "another connection" and "another tab of this app" are not the same claim,
 * and a single tab meeting a genuinely slow disk must not be told a second one exists.
 * The census counts clients of this identity, which is the question, and it answers
 * `null` on a browser with no lock API — resolved to "cannot say" rather than to "yes".
 */
async function storeStalled(slow) {
  if (!slow) {
    if (storeHeldBySibling === null) return;
    storeHeldBySibling = null;
    showLiveState();
    return;
  }
  if (storeHeldBySibling !== null) return;
  // ⚠️ `session` may be unset: the store is opened inside `withIdentity` before the
  // session exists, and an operation can stall in that window. No census, no claim.
  storeHeldBySibling = ((await session?.tabs.census()) ?? 0) > 1;
  showLiveState();
}

/**
 * ⚠️ "checking" IS NOT AN ERROR, and saying so would be a lie about the design:
 * §5.3's stream is a notification and §5.4.1's drain is the delivery. A FOLLOWER is
 * not an error either — it has no stream because another tab of this browser is
 * holding the one connection §4.2 allows, and its messages are arriving all the
 * same.
 *
 * ⚠️⚠️ THE STORE COMES FIRST, ABOVE BOTH, AND THAT ORDER IS THE POINT OF §4.2.3. Every
 * line below describes the CONNECTION, and a blocked store is a conversation whose
 * connection is perfect and whose messages cannot be written down. Measured on a running
 * product: forty seconds with the message already fetched, this line reading "live"
 * throughout, and nothing else on the screen different from a quiet conversation.
 */
function showLiveState(state) {
  if (!watching) return;
  if (storeHeldBySibling !== null) {
    text("live", storeHeldBySibling ? copy.chat.storeHeld : copy.chat.storeBusy);
    $("live").className = "live polling";
    return;
  }
  const resolved = state ?? (streams.has(watching) ? streams.get(watching).live.state : null);
  if (!session?.tabs.isLeader && !streams.has(watching)) {
    text("live", copy.chat.otherTab);
    $("live").className = "live polling";
    return;
  }
  text(
    "live",
    resolved === liveFlow.LIVE ? copy.chat.live : resolved === liveFlow.CONNECTING ? copy.chat.connecting : copy.chat.polling
  );
  $("live").className = `live ${resolved ?? liveFlow.CONNECTING}`;
}

/**
 * D-139 — is this bubble the first of a run?
 *
 * ⚠️ THE COMPARISON IS "WHICH SIDE", NOT "WHICH CLASS". A failed message renders as
 * `bad` and sits on the left with the incoming ones, so comparing class names would
 * put a tail on the message after a failure and break a run that never broke.
 */
const sideOf = (el) => (el.classList.contains("mine") ? "mine" : "them");

function line(body, cls, when) {
  const el = document.createElement("div");
  el.className = `msg ${cls}`;
  // WhatsApp draws the little tail on the first bubble of a run and on no other,
  // which is what makes five messages from one person read as one turn. `.tail` also
  // carries the gap between runs — see `app.css`, where putting that gap on every
  // bubble instead is called out as the thing that would erase the grouping.
  //
  // ⚠️ THE EMPTY LOG IS A SEPARATE TEST AND NOT A FALLTHROUGH. With `sideOf(null)`
  // resolving to "them", the very first message of a conversation would match itself
  // and open the conversation with a tailless incoming bubble — the one bubble on
  // screen, and the only one that has nothing above it to be grouped with.
  const previous = $("log").lastElementChild;
  if (!previous || sideOf(el) !== sideOf(previous)) el.classList.add("tail");
  el.textContent = body;
  if (when) {
    const t = document.createElement("span");
    t.className = "when";
    t.textContent = when;
    el.append(t);
  }
  $("log").append(el);
  $("log").scrollTop = $("log").scrollHeight;
}

/**
 * ⚠️ §6.7 rule 2: `sent_at` is DISPLAY ONLY. It is the peer's clock, which may be
 * wrong or hostile — it must not order the history and it is not the input to
 * §6.6's timer. The order here is arrival order, which is the message store's key.
 */
const stamp = (m) => (m.sentAt ? new Date(m.sentAt * 1000).toLocaleTimeString() : "");

/**
 * Send `body` on the open conversation, store it, and draw it.
 *
 * ⚠️ SHARED BY THE COMPOSER AND THE AUTOMATIC RECONNECT BELOW, so the two cannot
 * drift. An automatic message that took a different path to the store would be a
 * second implementation of the one operation whose ordering §5.4.3a constrains.
 */
async function deliver(body) {
  const sent = await messageFlow.send(channel, body);
  // §6.6: "The sender starts its own timer when the message is sent, so the two
  // copies do not expire simultaneously" — which is honest and is in the copy.
  const hash = await rosters.rootHash(rootBytesOf(openEntry));
  const record = { dir: "out", firstSeen: epochs.nowSeconds(), sentAt: sent.sentAt, text: body };
  // ⛔ It has gone out. A browser that cannot store it, or read its own log below, must not make that "not sent": the person would send it again.
  await session.messages.append(hash, record).catch(noteProblem);
  line(body, "mine", stamp(record));
  // Any tab may send, so any tab may be the one with something new on disk.
  session.tabs.announce("messages", { id: TAB_ID, channel: hash });
  await paintKeepCard(openEntry).catch(noteProblem);
  // ⚠️ D-168 — SENDING IS A ROSTER WRITE WHENEVER §6.3's GENERATION MOVES, so this is one
  // of the two places a second device announces itself, and the person is on the chat
  // screen when it does. `#notices` sits above every screen for exactly this reason; what
  // was missing was anything draining the queue anywhere but the conversation list.
  renderWarnings();
}

/**
 * Round 19: *"if possible the enter so that I can make paragraphs and new lines."*
 *
 * ⚠️ THE FIELD HAD TO BECOME A `<textarea>` FIRST. An `<input>`'s value cannot contain
 * a newline at all, so no key binding would have helped — see the note in `index.html`.
 * `.msg` has carried `white-space: pre-wrap` since D-139, so what is typed with breaks
 * in it is already drawn with them.
 *
 * ⚠️ `isComposing` IS NOT OPTIONAL. Enter commits a candidate in an input method
 * editor; sending on it would post half a word and, worse, post it while the person is
 * still writing. It is a residual on a Finnish keyboard and a defect on a Japanese one.
 */
const fitComposer = () => {
  const t = $("text");
  // Collapse first, then measure: `scrollHeight` of a box that is already tall reports
  // the box, not the text, so growing without this shrinks nothing back.
  t.style.height = "auto";
  t.style.height = `${t.scrollHeight}px`;
};

$("text").addEventListener("input", fitComposer);
$("text").addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
  // On a phone, Enter is the only way to make a paragraph and the button is the only
  // way to send. On a keyboard it is WhatsApp Desktop's split: Enter sends, Shift+Enter
  // breaks the line — and the guard above is what leaves Shift+Enter alone.
  if (!TYPED_ON) return;
  e.preventDefault();
  $("composer").requestSubmit();
});

$("composer").addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = $("text").value.trim();
  if (!body || !channel) return;
  $("text").value = "";
  // ⚠️ AND BACK TO ONE LINE. Clearing the value does not undo the height this grew to,
  // so a sent paragraph would leave the composer standing four lines tall over an empty
  // field — and `max-height` would hold it there.
  fitComposer();
  $("send").disabled = true;
  try {
    await deliver(body);
  } catch (err) {
    // ⚠️ A CONFLICT REACHES HERE ONLY AFTER `flow/message.js` HAS GIVEN UP, which
    // means another tab has been writing to this channel without pause. Nothing was
    // sent, so pressing send again is the right answer and the right thing to say.
    // ⚠️⚠️ THE EXCEPTION DOES NOT REACH THE SCREEN, AND NEITHER DOES ENGLISH. This
    // line read `` `not sent: ${err?.reason ?? err?.message ?? err}` `` until
    // 2026-08-24: a hard-coded sentence and a raw implementation string, in a file
    // whose whole rule is that it types neither. `test/copy.mjs` passed the entire
    // time, because its pattern matched double-quoted, capitalised, twelve-character
    // strings — the shape of the four it caught when it was written.
    // ⛔⛔ THE WORDS GO BACK IN THE FIELD, AND UNTIL D-173 THEY WENT NOWHERE. `#text`
    // is cleared before the `await` above, so a send that failed left the sentence in
    // no field, no log and no record — while the line this writes says **"Try again"**
    // and the comment above says pressing send again is the right answer. It is, over
    // an empty box, and `if (!body) return` makes the press do nothing. The person's
    // only copy of what they wrote was their memory.
    //
    // ⚠️ ONLY IF THE BOX IS STILL EMPTY. A send is not instant, the composer is not
    // disabled while it runs, and somebody who has started the next sentence must not
    // have it overwritten by the one that failed.
    if ($("text").value === "") {
      $("text").value = body;
      fitComposer();
    }
    line(store.isConflict(err) ? copy.chat.busyElsewhere : copy.chat.notSent, "bad");
  } finally {
    $("send").disabled = false;
    $("text").focus();
  }
});

/** §5.4.2's distinct local states, in words rather than codes. */
function unreadable(m) {
  if (m.failure === messageFlow.UNSUPPORTED) return copy.chat.unsupported;
  if (m.failure === messageFlow.UNDECRYPTABLE) return copy.chat.undecryptable;
  if (m.failure === messageFlow.STALE_SESSION) return copy.chat.staleSession;
  if (m.failure === messageFlow.TAMPERED) return copy.chat.tampered;
  return copy.chat.unreadable(m.failure);
}

$("back-home").addEventListener("click", () => openHome());

// Feedback 14: a conversation has no name until one is given, so the control that
// gives it one may not be called "Rename" the first time.
$("rename").addEventListener("click", async () => {
  const name = prompt(copy.nav.namePrompt, openEntry.name ?? "");
  if (name === null) return;
  if (!openEntry.local) {
    try {
      await session.roster.renameChannel(rootBytesOf(openEntry), name);
    } catch (err) {
      // ⛔ D-173's third. The heading simply did not change, which reads as a control
      // that does not work rather than as a server that did not answer.
      return sayNothingChanged(err, "notrenamed", () => copy.nav.notRenamed);
    }
  }
  clearNotice("notrenamed");
  openEntry.name = name;
  text("chat-name", name || copy.list.unnamed);
  text("rename", name ? copy.nav.rename : copy.nav.giveName);
  session.tabs.announce("roster", { id: TAB_ID });
});

/**
 * §7.3.1a: deleting one conversation is permanent, with no undo, and it
 * propagates to every device. The confirmation says both of those, and it also
 * says the thing the section requires the product NOT to leave out — the roster
 * records forever that a conversation was deleted and on which day.
 */
/**
 * §6.7.1 — tell the other person this conversation has ended.
 *
 * ⚠️⚠️ IT RETURNS WHETHER IT WENT, AND EVERY CALLER USES THAT RATHER THAN
 * ASSUMING. One bounded attempt; a failure must not block or delay the removal,
 * because the person asked for something to be gone from their device and a
 * network error is not a reason to leave it there. What changes on failure is the
 * *sentence*, not the deletion: somebody who may need to warn a friend by other
 * means has to know which of the two happened.
 */
async function tellThemItEnded(entry) {
  try {
    await messageFlow.sendClosing(openChannelFor(entry));
    return true;
  } catch {
    return false;
  }
}

/**
 * Remove one conversation from this device and, in Kept mode, from every device.
 *
 * ⚠️ THE ORDER IS §6.7.1 RULE 1's: the notice needs the ratchet, and everything
 * below this line destroys it.
 *
 * ⚠️ AND THE DELIVERY STOPS BEFORE THE STORE IS EMPTIED, in every tab and not only
 * this one. A stream still running against a channel whose record has just been
 * deleted drains, finds no session, and writes a fresh record — resurrecting the
 * conversation this control just said was gone.
 */
async function removeConversation(entry, { tell = true } = {}) {
  const hash = await rosters.rootHash(rootBytesOf(entry));

  /*
    ⛔⛔⛔ THE COMMIT POINT COMES FIRST — PROTOCOL §6.7.1 RULE 1a (D-173), AND THIS
    BLOCK USED TO BE FOUR STEPS FURTHER DOWN.

    In Kept mode a conversation is removed by writing §7.3.1a's tombstone to the
    roster, and that write is an HTTP PUT that can be refused: §9.2's limit, a stale
    `if_match`, a 5xx, or no network at all. Nothing in this function caught it and
    nothing in `#delete` caught it either, so the throw landed in the middle —
    **after** the closing notice had gone and the stream had been stopped, and before
    anything local was removed. Measured, with the network up and only the roster PUT
    refused: the other person's screen said *"This conversation has ended"*, the
    conversation was still in the list here, and the person who pressed delete was
    told nothing at all.

    ⚠️ THE ALTERNATIVE WAS RULED OUT RATHER THAN OVERLOOKED. §6.7.1 rule 2 says a
    network error is not a reason to leave it on the device — but that rule is about
    the NOTICE. Removing locally without the tombstone is undone by the very next
    merge (§7.3.1 rule 1 drops only what a tombstone covers), which is
    `flow/quarantine.js`'s hole exactly: the conversation goes, the person believes
    it is gone, and it comes back. So the write is the commit, and a refusal
    abandons the whole act with nothing touched.

    ⚠️ Ghost mode and a local-only entry cannot fail this way — `sessionStorage` and
    the quarantine are both on this device — but they stay here so that all three
    modes have one commit point rather than two.

    ⚠️⚠️ THREE MODES, THREE BRANCHES. This read `if (entry.local) … else if (!isGhost())
    …` until 2026-08-24 — two branches for three cases, so Ghost mode fell off the end
    and removed nothing. The channel entry survived, `backToStart()` read it, and the
    conversation reopened: after a SAS mismatch, the conversation with the person who
    is not who they said they were, over the same root, ready for the next send to
    build a fresh session on it. ➡️ **A CONDITION WITH TWO BRANCHES AND THREE MODES
    SILENTLY DOES NOTHING IN THE THIRD**, and `!isGhost()` reads like a guard while
    behaving like a hole. Found by the 2026-08-24 outside review.
  */
  if (entry.local) await session.quarantine.forget(entry.root);
  else if (isGhost()) await session.ghost.removeChannel();
  else await session.roster.removeChannel(rootBytesOf(entry));

  // §6.7.1 rule 1: sent BEFORE the local teardown, which destroys the ratchet it
  // needs. Rule 1a puts the roster write above it and rule 1 still holds — the write
  // destroys nothing this needs.
  const told = tell ? await tellThemItEnded(entry) : null;

  // ⚠️⚠️ AWAITED BEFORE ANYTHING IS DELETED. The two lines below this empty the
  // stores; a drain still running against this channel finds no session, writes a
  // fresh one, and puts back the conversation this control has just told the person
  // is gone. See `syncStreams` for the rule.
  await streams.get(hash)?.live.stop();
  streams.delete(hash);
  session.tabs.announce("gone", { id: TAB_ID, channel: hash });

  // The mode-agnostic pair rather than `vault.*`: Ghost mode has no vault, and
  // this path is now reached from the SAS screen in both modes.
  await store.forgetChannel(session.backend, scopeOfRecords(), rootBytesOf(entry));
  await session.messages.forget(hash);
  seen.delete(hash);
  session.tabs.announce("roster", { id: TAB_ID });
  return told;
}

$("delete").addEventListener("click", async () => {
  const name = openEntry.name || copy.list.unnamed;
  if (!confirm(`${copy.deletion.confirmOne(name)}\n\n${copy.deletion.trace}\n\n${copy.closing.willTell}`)) return;
  let told;
  try {
    told = await removeConversation(openEntry, { tell: true });
  } catch (err) {
    // ⛔⛔ D-173. This `await` had nothing around it, and a refused roster write left
    // the person on a conversation they had just confirmed deleting, with no sentence
    // anywhere and `PUT /api/roster/…: Failed to fetch` in a console nobody has open.
    // ⚠️ THE SCREEN DOES NOT MOVE. Rule 1a means nothing was removed, so going home
    // would be the app agreeing that something happened.
    return sayNothingChanged(err, "notremoved", () => copy.deletion.notRemoved);
  }
  // ⭐ THE WAY A PERSON TAKES THIS PANEL DOWN IS TO SUCCEED AT THE THING IT IS ABOUT.
  // `#notices` carries no dismiss control (D-163's question, still open), so a panel
  // that outlived its own subject would sit above every screen saying a conversation
  // was not deleted next to a list it is no longer in.
  clearNotice("notremoved");
  await openHome();
  // ⚠️ SENT, NOT SEEN. §6.7.1 makes this one bounded attempt and the copy may not
  // promise more than it does.
  notice("closing", () => ({ body: told ? copy.closing.sent : copy.closing.notSent, alarm: told === false }));
});

// ------------------------------------------------------------------ §3 pairing

let steps = [];

/**
 * D-187. What `#step-say` last said, so that a step is announced when it ARRIVES and
 * not every time this function runs.
 *
 * ⚠️ `markStep` is called on ordinary event traffic and can be called with the step
 * that is already current. A live region announces on every content change, including
 * a change to the same words, so without this a person would hear "Finishing" over
 * and over while nothing at all was happening.
 */
let saidStep = null;

function setSteps(list, active) {
  steps = list;
  $("steps").replaceChildren();
  for (const s of list) {
    const li = document.createElement("li");
    li.textContent = s;
    $("steps").append(li);
  }
  // ⚠️ THE FIRST STEP IS NOT AN ANNOUNCEMENT, IT IS PART OF THE SCREEN. The screen is
  // arriving, `only()` has just moved the cursor onto it, and the reader is about to
  // read it top to bottom — the step is in there. Saying it a second time over that
  // is noise. Arm the guard with it, and speak only what comes AFTER.
  saidStep = active;
  text("step-say", "");
  markStep(active);
}

const markStep = (active) => {
  // D-187 finding 2, measured 2026-09-01: the list advanced from "waiting for your
  // friend to open it" to "finishing" — the friend had arrived and the pairing was
  // working — and nothing announced it, because no text changed and no panel was
  // swapped. This is the text change. `#step-say` is `role="status"`, so it is read
  // at the end of the current sentence rather than over the top of it.
  //
  // ⚠️ GUARDED ON `indexOf` FINDING THE STEP. `steps` holds the RENDERED STRINGS
  // (see `RERENDER.progress`, which is `null` for exactly this reason), so a lookup
  // that misses returns -1 — and announcing on -1 would speak a step that is not in
  // the list. If it misses, nothing is said, which is what the screen already does.
  const at = steps.indexOf(active);
  if (at >= 0 && active !== saidStep) {
    saidStep = active;
    text("step-say", active);
  }
  [...$("steps").children].forEach((li, i) => {
    const on = i === at;
    li.classList.toggle("on", on);
    // ⚠️ D-186. `.on` IS A COLOUR, AND A COLOUR IS NOT IN THE ACCESSIBILITY TREE.
    // Which of the three steps is the current one was carried by the highlight and
    // by nothing else, so a person who cannot see the highlight was told the steps
    // and never told where in them they were. `aria-current` is the same fact in the
    // place a screen reader reads.
    //
    // ⚠️ SET **AND REMOVED**. A list in which every step has been current at some
    // point and none has had the attribute taken away is worse than one with no
    // attribute at all: it says three things are current, which is false.
    if (on) li.setAttribute("aria-current", "step");
    else li.removeAttribute("aria-current");
  });
};

/**
 * Pairing produced a channel root. §7.3.3 case 2: this is one of the five
 * occasions the roster may be written, and it has to happen before the
 * conversation is usable — a root that is not in the roster is a conversation this
 * device forgets the moment the tab closes.
 *
 * ⛔ `flow/pair.js` CALLS IT, AS `keep`, BEFORE THE PAIRING LETS GO (§3.3 and §3.4, 0.9.36).
 * A write that fails here leaves the pairing unfinished and resumable. It is called again
 * when a pairing is carried on, so a chat that is already here is not written twice.
 */
async function keepChat(result) {
  // ⚠️ Only a VERIFIED tripwire is an alarm. The server sets its flag whenever a
  // second claim arrives, and it cannot do better — it has no key with which to
  // check one (§3.5). An unverified flag means somebody who watched `pairing_id`
  // go past forged a claim, which is a nuisance and not an interception.
  //
  // ⚠️⚠️ AND IT IS RECORDED, NOT MERELY SHOWN (§3.5, 0.9.22). Until this line the
  // evidence lived in `result` and died with the screen: every one of §3.6.2's
  // three answers called `show("tripwire", false)`, so the product's only
  // intrusion alarm was cleared by pressing a button the product itself offers —
  // including "not yet", which §3.6.2 expressly permits. It travels into the
  // channel write below and is merged by §7.3.1 rule 7 thereafter.
  const tripwire = Boolean(result.tripwire?.verified);

  /**
   * ⚠️ NO AUTOMATIC NAME, AND THAT IS FEEDBACK 14's REAL SUBJECT. Every channel
   * used to be created as `Paired 13/08/2026`, which is why the control beside it
   * said "Rename" — there was always a name to re-name, so the honest label could
   * never appear. **A placeholder written into the DATA is indistinguishable from
   * something the user chose**, and it also travels to their other devices through
   * the roster and takes a merge rule (§7.3.1 rule 4) with it.
   *
   * The date still appears — the list renders it beside "no name yet", from
   * `created`, which the roster already carries. It is presentation now, so
   * naming the conversation replaces it instead of competing with it.
   */
  const name = "";

  // ⭐ §7.6, AND THIS LINE IS GHOST MODE'S ACTUAL GUARANTEE. "Nothing is written to
  // the roster" is not a property of the storage layer — it is the property of not
  // executing the call below. §7.3.3 case 2 is one of the five occasions a roster
  // may be written, and this mode simply never reaches it: no `roster_id` is minted,
  // no blob is created, and the server is never told that this device holds a
  // conversation at all.
  if (isGhost()) {
    await session.ghost.setChannel({ root: result.channelRoot, role: result.role, name, tripwire });
  } else if (session.roster.channel(result.channelRoot)) {
    if (tripwire) await session.roster.setTripwire(result.channelRoot);
  } else {
    // §3.4.1c rule 6: `linkMemo` is written WITH the write that creates the channel and
    // never in one of its own — the same requirement, and the same reason, as §3.5's
    // `tripwire` beside it. A second write would leave a window in which the channel
    // exists and the identity cannot recognise the link that made it.
    await session.roster.addChannel({
      root: result.channelRoot,
      name,
      role: result.role,
      tripwire,
      linkMemo: result.linkMemo ?? null,
    });
    session.tabs.announce("roster", { id: TAB_ID });
  }
}

/** The pairing is finished and its chat is stored: show the six digits. */
async function succeed(result) {
  // §2.1.2 rule 4, and D-124: the link and its symbol are spent the moment this runs.
  clearPairingSurface();
  clearNotice("resume");
  if (quietly && !lookingAtPairings()) return; // the chat is in the list, and this person is in another one
  const entry = isGhost() ? await session.ghost.channel() : session.roster.channel(result.channelRoot);
  paired = { ...entry, rootBytes: result.channelRoot };

  /**
   * ⚠️⚠️ THE SCREEN COMES LAST, AND IT USED TO COME FIRST (D-165, outside review slice
   * C #2). §3.6.2's three answers all begin `const entry = paired ?? revisiting; if
   * (!entry) return backToStart()` — and `paired` is not assigned until the write
   * above resolves. So between the digits appearing and the roster write landing, all
   * three answers were no-ops against `null`.
   *
   * ⛔ THE ONE THAT MATTERS IS *"THIS IS NOT THE PERSON"*. A user who compares the
   * digits, sees a mismatch and presses it in that window gets `backToStart()` with no
   * deletion — and the write then completes and puts the channel in the roster anyway.
   * The window is a round trip, and the scenario in which somebody presses that button
   * is by construction one where the server is not on their side and can hold the
   * response open for as long as it likes.
   *
   * ⭐ AND A FAILED WRITE NOW NEVER SHOWS THE SCREEN AT ALL. `addChannel` throwing
   * lands in the caller's `failWith`, which is the honest place for it: a decision
   * screen offered over a channel that was not stored is a decision about nothing.
   */
  // §7.5.4 rule 20: the chat opens first, with a line on top of it until the digits are compared. §3.5's alarm stands there too.
  if (session.remembered) {
    const opening = paired;
    paired = null;
    return openConversation(opening);
  }
  showSas(result.sas);
  showPairingTripwire(Boolean(paired.tripwire));
  only("verify");
}

/**
 * §3.5's alarm on §3.6.2's screen — and it is a FUNCTION because that screen is
 * reached TWICE (D-167).
 *
 * ⛔⛔ THE SECOND ENTRANCE DID NOT HAVE IT. `succeed()` showed the panel inline after
 * pairing; `verify-now`, which is the same screen reached from inside a conversation,
 * showed the digits and no alarm — and that is the screen where somebody who answered
 * *"not yet"* finally decides. Hannu walked exactly that path on 2026-08-26, chose
 * "yes", and was never shown that a second party had held the invitation.
 *
 * ⭐ AND THE RULE WAS WRITTEN TWO LINES BELOW THE BRANCH THAT IGNORED IT: the comment
 * on `showSas` already said the screen *"is reached twice: right after pairing, and
 * again from inside a conversation whenever the person is finally able to ask."*
 * ➡️ D-165's lesson inside the code D-165 shipped, which is why the repair is a single
 * function and not a second copy of the same three lines.
 *
 * ⚠️ IT TAKES A VALUE AND ALWAYS SETS ONE. Showing without ever hiding would leave a
 * verified alarm standing over the NEXT pairing — and §3.5's own reasoning says a false
 * alarm is the worst outcome available: *"the one alarm this design has would become the
 * one thing users learn to dismiss."*
 */
function showPairingTripwire(on) {
  if (on) text("tripwire-body", copy.pairing.tripwire);
  show("tripwire", on);
}

/**
 * §3.6.2's screen, which is reached twice: right after pairing, and again from
 * inside a conversation whenever the person is finally able to ask.
 *
 * ⭐ THE SECOND ROUTE EXISTS BECAUSE THE DIGITS ARE RECOMPUTABLE. `d` derives from
 * the channel root (§3.6), which this device holds for the life of the
 * conversation — so "not yet" is a usable answer rather than a polite way of
 * saying never, and that is what makes removing the gate (D-081) honest rather
 * than a quiet weakening.
 */
function showSas(digits) {
  text("sas", digits.replace(/(\d{3})(\d{3})/, "$1 $2"));
  text("sas-ask", copy.pairing.sas);
  text("sas-how", copy.verification.how);
  // ⚠️ THREE PARAGRAPHS OF ADVICE ARE GONE FROM HERE AND THEIR WORDS ARE NOT (D-110). `sas-how` above is one line, and it is back since a chat
  // opens before this page (§7.5.4 rule 20): the chat is the one place where the digits must not be read out. The reasoning is in
  // `terms["six-digits"]`, which the sentence below marks.
  prose("sas-what", copy.pairing.sasWhat);
}

/**
 * The conversation this SAS screen is about, and where to go afterwards.
 *
 * `paired` is set by `succeed()` — a channel that has just been created and is not
 * open yet. `revisiting` is set by the in-chat control, where the conversation is
 * already on screen behind this panel.
 */
let paired = null;
let revisiting = null;

/** §3.6.2: the comparison was made and it passed. */
$("sas-ok").addEventListener("click", async () => {
  show("tripwire", false);
  const entry = paired ?? revisiting;
  paired = null;
  revisiting = null;
  if (!entry) return backToStart();
  // ⚠️ THE WRITE IS AWAITED BEFORE THE SCREEN CHANGES. It is a §7.3.3 case 2
  // roster write and it can fail — a conversation that showed "compared" and then
  // showed "not compared" on the next device would be the worst of both.
  try {
    if (isGhost()) await session.ghost.setVerified();
    else if (!entry.local) await session.roster.setVerified(rootBytesOf(entry));
    entry.verified = true;
  } catch (err) {
    text("sas-note", describeIdentity(err));
    return;
  }
  session?.tabs.announce("roster", { id: TAB_ID });
  await openConversation(entry);
});

/** §3.6.2: not now. Nothing is asserted, nothing is stored, the chat opens. */
$("sas-later").addEventListener("click", async () => {
  show("tripwire", false);
  const entry = paired ?? revisiting;
  paired = null;
  revisiting = null;
  if (entry) await openConversation(entry);
  else await backToStart();
});

/**
 * §3.6.2's third answer, which is not a state but a deletion.
 *
 * ⚠️ IT DOES NOT SEND §6.7.1's CLOSING NOTICE. The whole premise of pressing this
 * is that the other end is not the person it was meant for, and a courtesy message
 * to somebody you have just identified as an interceptor tells them their
 * interception worked and that you noticed. The channel simply stops.
 */
$("sas-wrong").addEventListener("click", async () => {
  const entry = paired ?? revisiting;
  if (!entry) return backToStart();
  if (!confirm(copy.pairing.wrongConfirm)) return;
  try {
    await removeConversation(entry, { tell: false });
  } catch (err) {
    // ⛔⛔⛔ THE ONE OF D-173'S THREE THAT MATTERS MOST. This is the control a person
    // presses having just decided the far end is NOT their friend, and a refused
    // roster write left them believing they had destroyed a conversation with an
    // interceptor. They had not, and nothing said so.
    return sayNothingChanged(err, "notremoved", () => copy.deletion.notRemovedWrong);
  }
  // ⚠️ AFTER THE REMOVAL, NOT BEFORE. These three lines stood above the `await` and
  // that is what made the failure unrecoverable as well as silent: `paired` and
  // `revisiting` were already `null`, so the verify screen the person was left
  // standing on no longer knew which conversation its three answers were about.
  clearNotice("notremoved");
  paired = null;
  revisiting = null;
  show("tripwire", false);
  await backToStart();
});

/**
 * §3's failures, as a person reads them.
 *
 * ⚠️⚠️ IT USED TO FALL BACK TO `err.message`, AND FEEDBACK 13 IS WHAT THAT LOOKS
 * LIKE FROM THE OUTSIDE: **"429 rate_limited"**, on screen, under "Pairing did not
 * complete". §9.2's limiter had worked exactly as designed and the product reported
 * it as a crash with an HTTP status in it.
 *
 * ➡️ **A lookup table keyed by an error code fails silently on the code nobody
 * thought of, and the fallback is where that failure becomes visible.** So there is
 * no longer a fallback to the exception: the sentence a person reads is always one
 * of ours, and whatever the machine said goes in the detail line underneath — which
 * is where `reason:` already lived, and which is read by testers and nobody else.
 */
function failWith(err) {
  noteProblem(err);

  // ⚠️ PRESSING CANCEL IS NOT AN INTERRUPTION. The cancel handlers delete the record and
  // the session and then leave this screen themselves. Without this line the abort fell into
  // `paused` below, whose offer read the record before it was gone, and the list then said
  // "The invite link is still good" about a link that the person had just cancelled.
  if (err?.reason === "cancelled" || err?.reason === "switching") return;

  // §7.5.4 rule 19: a pairing that went on by itself says how it ended on the list, not over the chat that is being read.
  if (quietly && shownScreen !== "progress") {
    clearPairingSurface();
    clearNotice("resume");
    if (!flow.endsThePairing(err)) return void offerToResume({ interrupted: true, failure: err?.reason ?? "" });
    return notice("pairing-over", () => copy.pairing.failure[err?.reason] ?? copy.pairing.failureUnknown);
  }

  // ⭐⭐⭐ FEEDBACK 17: IF THE INVITE LINK IS ON SCREEN AND THE PAIRING IS ONLY
  // INTERRUPTED, DO NOT TAKE THE PERSON OFF IT. Hannu lost his invite link to a
  // fourteen-second network drop — the pairing survived, rule 10 kept everything
  // needed, and the interface still swept the one thing he had to send somebody.
  //
  // ⚠️⚠️ `clearPairingSurface()` BELOW IS D-124 AND ITS REASON WAS *"the link on it is
  // dead"*. That was true when every exit from §3 was an ending. Rule 10 made some
  // exits survivable this morning and nothing asked this line whether it still
  // applied — the fourth time in one day that an old behaviour went wrong because
  // something changed WHO REACHES IT.
  //
  // ⚠️ `resume()` never re-emits the link, so a wipe here is permanent: there is no
  // later screen that can put it back. Staying is not a nicety, it is the only moment
  // the link exists.
  const paused = !flow.endsThePairing(err);
  const secretShown = !$("linkbox").classList.contains("hidden") || !$("codebox").classList.contains("hidden");
  if (paused && secretShown) {
    // ⚠️ D-169 — WHAT HAPPENED, NOT THE SENTENCE ABOUT IT. This handed `offerToResume`
    // a finished string, which is a sentence in whichever language was in force when it
    // was built and can never become the other one. D-152 made exactly this move inside
    // `flow/roster.js`: the reason travels, and the words are chosen where they are said.
    void offerToResume({ interrupted: true, failure: err?.reason ?? "" });
    return;
  }

  // D-124: this is an exit from the link screen too, and the link on it is dead.
  clearPairingSurface();
  only("failure");

  // ⚠️⚠️ NOT EVERY EXIT FROM §3 IS A FAILURE, AND THIS PANEL IS SHAPED LIKE ONE.
  //
  // ⭐⭐⭐ THE TEST IS `flow.endsThePairing`, WHICH IS THE SAME FUNCTION THAT DECIDES
  // WHETHER THE RECORD SURVIVES, AND FEEDBACK 16 IS WHY IT HAS TO BE. The first
  // version of this asked `err.reason === "still_waiting"` — the one non-terminal case
  // that existed on the day it was written. A dropped network is also non-terminal:
  // §3.4.1b rule 10 keeps the record, the pairing is completely recoverable, and this
  // panel announced "Pairing did not complete" in an alarm over the top of it. Hannu
  // took the network away for sixteen seconds, was told it had failed, and recovered
  // it anyway by working out what the screen had not told him.
  //
  // ➡️ **THE RECORD AND THE SCREEN WERE CLASSIFYING THE SAME ERROR BY DIFFERENT
  // RULES.** One classifier, two consumers, and neither may have its own copy of it.
  const waiting = err?.reason === "still_waiting";

  // ⚠️⚠️ §3.4.1c RULE 3 SAYS *"rather than reporting a failure"*, AND THE PANEL IS THE
  // REPORT. `own_link` is terminal — the record classifier is right about that, this
  // device genuinely cannot finish — so without this line it would arrive under
  // "Pairing did not complete", in the alarm colours this product reserves for telling
  // somebody they are being attacked, because they opened their own invite link on
  // their own second device. That was the D-174 screen, one step milder.
  //
  // ⭐ THE THIRD BRANCH IS WHY THIS IS A FUNCTION NOW. A fourth arm on the ternary that
  // feedback 16 already had to correct once is how the next case gets bolted on
  // wrongly; the reasons are listed where a reader can see all of them at once.
  // ⚠️ BOTH OF §3.4.1c's OUTCOMES, not just the one that normally lands here.
  // `own_channel` reaches this panel only when the roster could not produce the entry to
  // open — rare, and still not a failure: the heading is true of it either way, and an
  // alarm over "you already have this conversation" is the D-133 shape.
  const ownLink = err?.reason === "own_link" || err?.reason === "own_channel";
  text("failure-title", failureTitleFor({ ownLink, paused, waiting }));
  $("failure").classList.toggle("alarm", !paused && !ownLink);

  const written = copy.pairing.failure[err?.reason];
  text("failmsg", written ?? (paused ? copy.pairing.interruptedUnknown : copy.pairing.failureUnknown));
  text("failcode", detailOf(err));
  const leadsToList = session && !isGhost() && (paused || !isUnsaved() || session.roster.channels().length > 0);
  text("fail-back", leadsToList ? copy.nav.toConversations : copy.nav.toStart);

  // Rule 11 does not merely permit the offer here, it requires it: "it MUST stop
  // polling, keep the record, and present rule 2's carry-on offer". Without this the
  // person would have to LOCK and unlock again to reach the one button they want,
  // because `offerToResume` otherwise runs only at unlock.
  //
  // ⚠️ `interrupted: true` PICKS DIFFERENT SENTENCES. The unlock ones explain the
  // situation by naming its cause — "this browser closed" — which is false here and
  // was shown to Hannu on a browser that had not closed (feedback 16).
  if (paused) void offerToResume({ interrupted: true });
}

/**
 * Which heading the §3 exit panel wears.
 *
 *   ownLink   §3.4.1c rule 3 — not a failure, and the rule forbids reporting one
 *   !paused   an ending: `endsThePairing` said the record does not survive
 *   waiting   §3.4.1b rule 11 — nothing ran out, this page stopped watching
 *   else      rule 10 — the attempt broke and the pairing is still finishable
 */
function failureTitleFor({ ownLink, paused, waiting }) {
  if (ownLink) return copy.pairing.ownLinkTitle;
  if (!paused) return copy.pairing.failureTitle;
  return waiting ? copy.pairing.pausedTitle : copy.pairing.interruptedTitle;
}

/**
 * What the machine said, for the small print. Never a sentence, never a promise.
 *
 * ⚠️ THE LAST RESORT IS `name`, NOT `message`, AND THAT CHANGED ON 2026-08-13.
 * `MissingPrimitiveError`'s message is three lines citing `PROTOCOL.md §0.2` and
 * `client/curve/README.md`; `RosterFailure`'s cites §7.3.3. A detail line is small
 * print, not a licence to paste the repository at somebody — the same rule the
 * sentence above it follows.
 */
function detailOf(err) {
  const raw = err?.reason ?? (err?.status ? `${err.status} ${err.code ?? ""}`.trim() : err?.name ?? "");
  return raw ? `reason: ${raw}` : "";
}

$("fail-back").addEventListener("click", () => backToStart());

/**
 * Whether §2.1.2's symbol is currently drawn. Rule 3: it is drawn on REQUEST.
 *
 * ⚠️ It is a variable rather than a read of the panel's class, on purpose. A control
 * whose behaviour depends on reading back a class it set is one cascade collision away
 * from doing the opposite of what it says — which is D-104, where `classList.contains`
 * would have passed on a button that never rendered.
 */
let qrShown = false;

/**
 * §2.1.2 rule 4 — put away every rendering of a spent secret, in one place.
 *
 * ⚠️⚠️ THE RULE THIS IMPLEMENTS WAS HALF-PRESENT WHEN §2.1.2 WAS WRITTEN, AND WRITING
 * THE SECTION IS WHAT EXPOSED THAT (D-124). Rule 4 says the symbol goes "by the same
 * rule as the link's own text" — and the link's own text was cleared in exactly one
 * place, at the top of the next pairing. A pairing that SUCCEEDED, was cancelled or
 * failed left the spent link sitting in the DOM underneath the screen that replaced it,
 * for the life of the document.
 *
 * The secret is dead by then in every one of those paths (§3.4.1's DELETE has gone out,
 * or the handshake has completed and `L` derives nothing further), so this is hygiene
 * and not a leak — which is precisely why it had survived: nothing observable was ever
 * wrong. ⭐ A rule stated as "the same as X" is worth exactly what X is worth, and this
 * is the second time in this product that writing a specification sentence about an
 * existing rule found that the rule was narrower than the sentence.
 */
function clearPairingSurface() {
  text("link", "");
  text("code-text", "");
  $("code-spell").replaceChildren();
  hideQr();
}

/** Rule 4's other half: the pixels, and the buffer they were drawn into. */
function hideQr() {
  qrShown = false;
  show("qrbox", false);
  qrs.clear($("qr"));
  text("qr-what", "");
  text("qr-room", "");
  text("to-qr", copy.pairing.toQr);
}

let controller = null;

/**
 * The run in flight, so that switching to §2.2's code can WAIT for the pairing it
 * just aborted before painting over it.
 *
 * ⚠️ Without this the two screens race: `initiate` rejects on a microtask and paints
 * the failure panel, `runInitiate` paints the progress panel, and which one a person
 * ends up looking at depends on how long a `fetch` took to notice it was aborted.
 * `runInitiate` catches its own errors, so awaiting this always resolves.
 */
let pairingRun = null;

/**
 * D-203. Which of the two ways to send is the one with the accent.
 *
 * ⚠️ `navigator.share` IS ASKED FOR AND NEVER ASSUMED: desktop Firefox and Chrome on Linux
 * have none, and a button that does nothing is worse than no button.
 */
const canShare = typeof navigator.share === "function";
function paintSendRow() {
  show("share", canShare);
  text("share", copy.pairing.share);
  text("copy", canShare ? copy.pairing.copy : copy.pairing.copyLink);
  $("copy").classList.toggle("secondary", canShare);
}

/**
 * The friend waits for a page that may be closed, and the screen says so.
 *
 * ⚠️ AFTER A FEW SECONDS AND NOT AT ONCE. With the inviter's page open the answer comes
 * back within one, and an instruction that flashes past is worse than none.
 */
const FRIEND_AWAY_MS = 5000;
let awayTimer = null;
function friendAwaySoon() {
  clearTimeout(awayTimer);
  awayTimer = setTimeout(() => {
    text("away-title", copy.pairing.friendAway.title);
    text("away-body", copy.pairing.friendAway.body);
    show("friend-away");
  }, FRIEND_AWAY_MS);
}
function friendIsHere() {
  clearTimeout(awayTimer);
  show("friend-away", false);
}

/**
 * Is the pairing that runs one that nobody is looking at? In a browser that remembers it goes on by itself (§7.5.4 rule 19), behind the
 * list, and a line there leads to it.
 */
let quietly = false;
const lookingAtPairings = () => ["home", "progress"].includes(covering ? (behind ?? coveredFrom) : shownScreen);

/** Stop the pairing that is running. `switching`: its record stays, for the next one or the next opening. */
function stopPairing(reason) {
  controller?.abort(Object.assign(new Error(reason), { reason }));
}

/** Cancel the one that is out, and its link. `false` where the friend has this chat by now: then the run finishes and shows it. */
async function cancelPairing() {
  // ⚠️ THE REASON IS LOAD-BEARING (round 5). A plain `new Error("cancelled")` has the useless name "Error", and the diagnostics
  // panel then printed `problem  Error` on a device where the person had done nothing but change their mind. See `noteProblem`.
  stopPairing("cancelled");
  // §3.4.1: "On abandonment, send DELETE" — otherwise a claimable link stays alive
  // for its full lifetime, which since D-136 is a DAY rather than ten minutes. That
  // is what turned this from housekeeping into the thing the feature leans on.
  if ((await flow.abandon({ api, storage: pairingStore() })) === "too_late") return false;
  // §2.1.2 rule 4 / D-124, and this path is why the rule is worth having: the person
  // is looking at the link when they press cancel.
  clearPairingSurface();
  clearNotice("resume");
  return true;
}

/**
 * §3.4.1b rule 5: one pairing at a time. A second one ends the first and its link, so the person is asked before that, and not
 * where the link is the one that is being set up already. `false`: stay where you are.
 */
async function clearTheWay(link = null) {
  if (isGhost()) return true;
  if ((await flow.wouldReplace(pairingStore(), { api, link })) && !confirm(copy.pairing.second)) return false;
  if (!busyPairing) return true;
  const before = shownScreen;
  stopPairing("switching");
  await pairingRun?.catch(() => {});
  return shownScreen !== "verify" || before === "verify"; // the friend was faster, and that chat is on the screen now
}

/** "Start a new chat", from the list and from the menu. */
async function startAnother() {
  if (await clearTheWay()) pairingRun = runInitiate();
}

/** The name in the bar, on the page of a pairing: to the list, and the pairing goes on behind it. */
async function leaveRunning() {
  quietly = true;
  await openHome();
  await offerToResume();
}

/** Under a pairing that shows no link: the ways off this page, which has none of its own. */
function paintWaitRow({ cancel = false } = {}) {
  const chats = Boolean(session?.remembered) && session.roster.channels().length > 0;
  text("wait-list", copy.nav.toConversations);
  text("wait-cancel", copy.pairing.cancel);
  show("wait-list", chats);
  show("wait-cancel", cancel);
  show("wait-row", chats || cancel);
}

/** The page of a link that is being made. Painted before there is an identity too, so a press on Start answers at once. */
function paintMaking({ spoken = false } = {}) {
  // ⚠️ THE OFFER IS SUPERSEDED THE MOMENT A PAIRING STARTS BY ANY OTHER ROUTE. A
  // notice is a sibling of the panels, so `only()` does not touch it — a real-browser
  // probe caught the completed six digits sitting under a live "Carry on / Cancel
  // that invite link", where Cancel would have sent §3.4.1's DELETE for a pairing
  // that had already finished. Rule 5 replaces the record here anyway.
  clearNotice("resume");
  clearNotice("not-durable");
  show("linkbox", false);
  show("codebox", false);
  clearPairingSurface();
  // ⚠️ SET HERE AND NOT IN THE STATIC BLOCK, BECAUSE THEY DEPEND ON THE MODE. Ghost
  // cannot resume (§3.4.1b rule 2), so it keeps the old "keep this tab open" warning
  // while Kept now says the opposite. A string chosen once at load could only have
  // been right for one of them.
  text("progress-title", spoken ? copy.pairing.title : copy.pairing.sendTitle);
  show("steps");
  show("friend-away", false);
  text("link-keep", isGhost() ? copy.pairing.keepOpen.ghost : "");
  show("link-keep", isGhost());
  const keeps = copy.pairing.code.keep;
  text("code-keep", isGhost() ? keeps.ghost : session?.remembered ? keeps.remembered : keeps.kept);
  text("link-once", copy.pairing.linkIsOnce);
  paintSendRow();
  text("cancel", copy.pairing.cancelLink);
  // ⚠️ THE FIRST STEP SAID *"Doing the work the server asks for"* — a true
  // description of §9.1's proof-of-work and nothing a person can use (feedback
  // 11). A progress step says what the wait is FOR, not what the machine is doing.
  const preparing = spoken ? copy.pairing.code.step : copy.pairing.step.preparing;
  setSteps([preparing, copy.pairing.waiting, copy.pairing.step.finishing], preparing);
  paintWaitRow();
}

/** The link is there: the box with it, and the one step that is left. */
function showLink(link) {
  text("link", link);
  text("wait-title", copy.pairing.waiting);
  text("wait-body", copy.pairing.comeBack);
  // The box below the link says the one step that is left, so the list steps aside.
  show("steps", false);
  show("linkbox");
  markStep(copy.pairing.waiting);
}

function friendCame() {
  markStep(copy.pairing.step.finishing);
  text("wait-title", copy.pairing.step.finishing);
  text("wait-body", "");
}

async function runInitiate({ as = "link" } = {}) {
  const spoken = as === "code";
  quietly = false;
  paintMaking({ spoken });
  only("progress");
  controller = new AbortController();
  busyPairing = true;
  // D-085 and feedback 2 — see `measurements.link`. The clock starts here because
  // this is when the person starts waiting.
  const startedAt = performance.now();
  try {
    const result = await flow.initiate({
      api,
      origin: location.origin,
      as,
      storage: pairingStore(),
      // §3.4.1c rule 5 — the invite memo goes down BEFORE the offer is published, and a
      // refusal abandons the creation. `flow/pair.js` owns that ordering; this passes
      // it the thing to write into.
      links: linksFor(),
      keep: keepChat,
      signal: controller.signal,
      onEvent: (e) => {
        // §9.1's search, on its own clock — see `measurements`. It is the only
        // part of "making the link" that can be tens of seconds, so it is the
        // only part worth a row of its own.
        if (e.type === "proof") measurements.proof = { ms: e.ms, bits: e.bits };
        if (e.type === "link") {
          measurements.link = { ms: Math.round(performance.now() - startedAt), what: "making it" };
          showLink(e.link);
        }
        if (e.type === "code") {
          // ⚠️ LABELLED APART FROM THE LINK'S, like the joiner's is. It is the same
          // §9.1 search and the same round trips, but a row that read "making it"
          // for both would let a code's number answer a question about a link.
          measurements.link = { ms: Math.round(performance.now() - startedAt), what: "making a code" };
          showCode(e.code);
          show("codebox");
          markStep(copy.pairing.waiting);
        }
        if (e.type === "claimed") friendCame();
        if (e.type === "not_durable") warnNotDurable();
      },
    });
    await succeed(result);
  } catch (err) {
    // ⚠️ SWITCHING TO A CODE ABORTS THIS RUN ON PURPOSE AND MUST NOT PAINT A
    // FAILURE, however briefly. `noteProblem` already refuses to record it; this is
    // the other half, and without it a person who pressed a button we offered them
    // sees "Pairing did not complete" flash past on the way to the thing they asked
    // for.
    failWith(err);
  } finally {
    busyPairing = false;
  }
}

/**
 * §2.2's code and §2.2b's spelling, rendered.
 *
 * ⚠️ EVERY NODE IS BUILT WITH `createElement`. `require-trusted-types-for 'script'`
 * is on this page and `innerHTML` does not degrade under it — it throws and takes
 * the screen down (2026-08-12, in writing, wrongly). `textContent` on a created
 * element is not a sink and is the whole of what is needed here.
 */
function showCode(spoken) {
  text("code-text", codes.format(spoken));
  const host = $("code-spell");
  host.replaceChildren();
  for (const group of codes.spell(spoken)) {
    const line = document.createElement("div");
    line.textContent = group.join(" ");
    host.append(line);
  }
}

/** The friend's page. Painted before there is an identity too, as `paintMaking` is. */
function paintJoining() {
  // Same reason as `runInitiate` — and this is the route the probe came in on, since
  // opening your own link is now a resumption rather than a join.
  clearNotice("resume");
  text("progress-title", copy.invited.title);
  show("steps");
  show("linkbox", false);
  show("codebox", false);
  friendIsHere();
  const { checking, claiming, waitingOther, done } = copy.pairing.step;
  setSteps([checking, claiming, waitingOther, done], checking);
  paintWaitRow();
}

async function runJoin(fragment) {
  // §2.1's strip, SECOND. `takeLinkFromUrl` did it at the read, which is what the
  // section actually asks for; this line stays because it costs nothing and it is
  // the one that covers a link reaching here by some route that did not come
  // through the address bar. It must never be the only one again — see the note on
  // `takeLinkFromUrl` for what "only one" cost.
  history.replaceState(null, "", location.pathname);

  quietly = false;
  paintJoining();
  only("progress");
  controller = new AbortController();
  busyPairing = true;
  const startedAt = performance.now();
  try {
    const result = await flow.join({
      api,
      link: fragment,
      storage: pairingStore(),
      signal: controller.signal,
      // §3.4.1c rule 1: consulted before any claim and before §3.5's judgement.
      links: linksFor(),
      keep: keepChat,
      onEvent: (e) => {
        if (e.type === "claimed") {
          // ⚠️ LABELLED, BECAUSE IT IS NOT THE SAME QUANTITY AS THE INITIATOR'S.
          // This side does no proof-of-work, so it is milliseconds where the other
          // is seconds — and an unlabelled row would let somebody copy a joiner's
          // 21 ms in answer to a question about a four-second wait.
          measurements.link = { ms: Math.round(performance.now() - startedAt), what: "opening it" };
          markStep(copy.pairing.step.waitingOther);
          friendAwaySoon();
        }
        if (e.type === "revealed") {
          friendIsHere();
          markStep(copy.pairing.step.done);
        }
        if (e.type === "not_durable") warnNotDurable();
      },
    });
    await succeed(result);
  } catch (err) {
    // §3.4.1c rule 2: *"SHOULD open the conversation it already has"*. This is not a
    // failure and must not be painted as one — the person followed an invite link that
    // already did its work, and the honest answer is the conversation it made.
    //
    // ⚠️ THE NOTICE IS NOT OPTIONAL. Without it the screen simply changes and the
    // person is left to guess why the invite link did nothing; D-163's whole lesson is
    // that a thing which happens without a sentence reads as a thing that did not
    // happen. It goes up BEFORE the open, so it survives onto the conversation.
    //
    // ⚠️ AND IT FALLS THROUGH IF THE ENTRY IS NOT THERE. `own_channel` is raised from a
    // memo the roster holds, so the channel is there by construction — but a
    // construction is not a guarantee, and `openConversation(undefined)` is a blank
    // screen where a sentence belongs.
    const already = err?.reason === "own_channel" ? entryByRoot(err.root) : null;
    if (already) {
      notice("ownlink", () => copy.pairing.failure.own_channel);
      await openConversation(already);
      return;
    }
    failWith(err);
  } finally {
    friendIsHere();
    busyPairing = false;
  }
}

/**
 * A roster entry by its encoded root, ready for `openConversation`.
 *
 * ⚠️ `channels()` ALREADY ATTACHES `rootBytes`, which every caller of
 * `openConversation` has otherwise had to decode for itself. Ghost mode has no
 * roster and no list, so it has nothing to look in — and §3.4.1c rule 8 means it
 * never asks.
 */
function entryByRoot(root) {
  if (!root || isGhost() || !session?.roster) return null;
  try {
    return session.roster.channels().find((c) => c.root === root) ?? null;
  } catch {
    // ⚠️ `channels()` REFUSES ON A ROSTER THAT IS NOT OPEN, and this runs inside a
    // `catch`. A throw from here escapes as an unhandled rejection and takes the screen
    // with it — over a lock that landed mid-join, which is a race and not a fault.
    // Answering `null` sends the caller to the panel, which is the honest second-best.
    return null;
  }
}

// ⚠️ Wrapped rather than passed directly: a listener is called with the click
// event, and `runInitiate` now takes options. `{ as }` off a PointerEvent is
// `undefined` and would default correctly today — which is exactly the kind of
// accident that stops being correct the first time an option gains a truthy default.
$("create").addEventListener("click", () => void startAnother());

// The same act from the bar's menu, for the person who does not find a floating button.
// ⚠️ THE HANDLER IS DUPLICATED RATHER THAN THE CLICK FORWARDED. `$("create").click()`
// from here would work today and would silently acquire whatever `#create` gains later
// — a hidden state, a confirmation — without this path being considered.
$("menu-create").addEventListener("click", () => {
  // ⛔ HIDDEN **AND** REFUSED, over the same set. Hiding it is the honest interface;
  // refusing it is the guard, because a hidden control is one `classList` change away
  // from being a live one and this project has already learned that a rule stated at a
  // single call site is not a rule.
  if (GATED.has(shownScreen) || dormant || ghostInert) return;
  if (!session) return void startHere();
  void startAnother();
});

/**
 * §4.3's cover, raised because a person asked for it rather than because a clock did.
 *
 * ⚠️⚠️ IT REFUSES ON THE SAME FOUR CONDITIONS `barMode` HIDES IT ON, and the duplication
 * is the rule this file learned the hard way: hiding a control is the interface and
 * refusing it is the guard, because a hidden control is one `classList` change away from
 * a live one. The screen must be one a cover can put back, a PIN must exist, and the
 * watcher must be armed — a cover raised over a stopped watcher would never be lifted by
 * the tier that owns the flag.
 *
 * ⭐ THE ORDER IS FLAG FIRST, SCREEN SECOND, and `cover()` returning false is what
 * stops a double cover. Painting first and then failing to set the flag would leave a
 * covered screen the watcher believes is uncovered — so it would raise a second cover
 * over it moments later and `coveredFrom` would already have been spent on the first,
 * which is the way back becoming the way here.
 */
$("cover-now").addEventListener("click", () => {
  closeMenu();
  if (!COVERABLE.has(shownScreen)) return;
  // ⛔ THE SAME QUESTION THE BAR ASKED, ASKED AGAIN. The menu is a window in which the
  // state it was painted from can change, and a cover nothing can lift is a lockout.
  if (!coverCanBeLifted()) return;
  if (!lockWatch?.cover()) return;
  coverNow(lockFlow.MANUAL);
});

// ------------------------------------------- §2.1, a link that arrives after boot

/**
 * ⚠️⚠️ THIS LISTENER IS FEEDBACK 7, AND THE BUG IT CLOSES IS ONE LINE FURTHER DOWN
 * THIS FILE: `if (location.hash.slice(1)) pendingJoin = location.href` **runs once,
 * at boot, and nothing ever looked again.**
 *
 * Pasting a link into the address bar of a tab that is already on `/c` changes only
 * the fragment. That is a same-document navigation: the browser fires `hashchange`,
 * does not reload, does not re-run a module — and the app sat there. Opening a NEW
 * tab worked, and pressing any link first worked, which is exactly what made it
 * present as a mystery rather than as a bug. Both of those are full loads.
 *
 * ⭐ `history.replaceState` does NOT fire `hashchange`, so §2.1's strip in `runJoin`
 * cannot re-enter this. That is a property of the platform rather than of the code
 * here, which is why it is written down: it is the kind of thing a later refactor
 * to `location.hash = ""` would break silently, and the loop it would make is one
 * that re-joins a spent link forever.
 */
window.addEventListener("hashchange", () => {
  const link = takeLinkFromUrl();
  if (!link) return;
  void followLink(link);
});

/**
 * §2.1: read the link out of the address bar and strip it IN THE SAME ACT.
 *
 * ⚠️⚠️ THE STRIP USED TO LIVE IN `runJoin`, AND THAT IS TOO LATE BY MINUTES. Reading
 * happens at boot; `runJoin` does not start until the person has unlocked — or
 * CREATED — a KEY, which is eight words to write down and an Argon2 to wait through.
 * `L` sat in the address bar, in the current history entry, and in reach of any
 * screenshot or session restore for that whole time. Found by the 2026-08-24 outside
 * review as its only I1 break, and the exposure is longest for a first-time user,
 * who is the person least able to notice it.
 *
 * ⚠️ THE TWO EARLY RETURNS IN `followLink` LEFT IT THERE TOO — busy pairing, and no
 * session yet. Stripping AT THE READ is what makes those unreachable as leaks,
 * rather than each of them having to remember.
 *
 * ⭐ `history.replaceState` does NOT fire `hashchange`, so this cannot re-enter the
 * listener above. That is a property of the platform rather than of this code, which
 * is why it is written down in both places: a later refactor to `location.hash = ""`
 * would make a loop that re-joins a spent link forever.
 */
function takeLinkFromUrl() {
  if (!location.hash.slice(1)) return null;
  const link = location.href;
  history.replaceState(null, "", location.pathname);
  return link;
}

/** A pairing is running in this document, so a second link has nowhere to go. */
let busyPairing = false;

/**
 * Open a link, from wherever it arrived — the address bar, the paste field, or the
 * document this tab was opened with.
 *
 * ⚠️ IT MUST NOT INTERRUPT A PAIRING IN PROGRESS. §3 gives one document one pairing
 * session at a time, and `flow/pair.js` keeps the in-flight record under a single
 * key — a second `join` starting on top of the first would overwrite the record for
 * a session that is still live, which is §3.4.1's abandonment with no DELETE.
 */
async function followLink(link) {
  if (covering && session?.mode === "kept") {
    pendingJoin = link; // §7.5.4 rule 15: the PIN first. `coverLifted` follows it.
    return;
  }
  if (busyPairing && !quietly) {
    notice("linkbusy", () => copy.openLink.busy);
    return;
  }
  if (!session) {
    pendingJoin = link;
    showArrival();
    return;
  }
  if (dormant) {
    // The chats are open in another tab, and a link is an instruction to this one (§4.2.2 rule 3).
    pendingJoin = link;
    return useThisTab();
  }
  // §7.6 holds one conversation per tab, so a link arriving in a tab that already
  // has one is told where it can go rather than silently ignored.
  if (isGhost()) {
    if (ghostInert) return;
    if (await session.ghost.channel()) {
      notice("ghostbusy", () => copy.ghost.linkElsewhere);
      await backToStart();
      return;
    }
  }
  if (await clearTheWay(link)) pairingRun = runJoin(link);
}

/**
 * §2.1's link, pasted rather than navigated to — feedback 11's *"neutral page"*.
 *
 * ⭐ IT IS THE BETTER OF THE TWO ROUTES AND NOT ONLY THE MORE DISCOVERABLE ONE.
 * Typing a link into the address bar hands the secret to the browser's own history
 * and its omnibox suggestions, where §2.1's `history.replaceState` cannot reach it —
 * that strip removes the fragment from the page's entry, not from what the user
 * typed. A field on the page never enters that store at all.
 */
let pasteReturn = "gate";

function openPasteLink(from) {
  pasteReturn = from;
  $("paste-link").value = "";
  text("paste-note", "");
  only("paste");
  $("paste-link").focus();
}

$("go-paste").addEventListener("click", () => openPasteLink("gate"));
$("home-paste").addEventListener("click", () => openPasteLink("home"));
const leavePaste = () => (pasteReturn === "home" ? openHome() : showGate());
$("paste-back").addEventListener("click", leavePaste);

/**
 * Why a pasted link is checked before it is used, and navigation is not.
 *
 * ⚠️⚠️ THE ORIGIN CHECK IS THE ONE THAT MATTERS AND IT IS NOT COSMETIC.
 * `pairing.parseLink` accepts anything with a fragment, so a link belonging to a
 * DIFFERENT deployment of this protocol would be turned into a `pairing_id` and
 * claimed **against this server** — which tells this server about a pairing meant
 * for another one, and burns the friend's link doing it. A browser navigating to a
 * link cannot make that mistake, because it goes to the host in the link. A field
 * on this page can, and that is the whole price of having one.
 *
 * The other two answers are ordinary: a fragment that was cut off in transit is
 * §2.1's known failure and deserves its own sentence, and anything else is not a
 * link at all.
 *
 * ⚠️ SINCE §2.2 THIS FIELD ALSO TAKES A SPOKEN CODE, and the branch is on the SHAPE
 * of the string rather than on whether it parses. A code with one character misheard
 * is not link-shaped, so routing on validity would send it down the link path and
 * answer it with a complaint about a missing `#` — to the one person in this product
 * who is holding a telephone rather than a screen. The origin check does not apply
 * to a code and cannot: a code names no host, which is the point of it.
 */
/**
 * What is wrong with what was pasted, or `null` if nothing is.
 *
 * ⚠️⚠️ IT RETURNS `keep` AS WELL AS A SENTENCE, AND THAT SECOND FIELD IS §2.1.1's MUST
 * MEETING §2.2's TELEPHONE (D-165). The rule is *"it MUST clear the field as soon as
 * the value is read"*, and its reason is stated: *"an `<input>` value is a live copy of
 * `L` that survives every screen change."* The one string in this function that is
 * provably NOT a live copy of anything is a code SHORTER than §2.2's sixteen
 * characters — it cannot be a complete secret, and it is the only case where the
 * person is still mid-typing. Losing that to a typo would mean asking a friend on a
 * telephone to read sixteen characters out again, which is the failure this route
 * exists to avoid. Everything else goes, including a code that is too LONG: a superset
 * of a secret is a secret.
 */
function linkProblem(typed) {
  const no = (note, keep = false) => ({ note, keep });
  if (!typed) return no(copy.openLink.notALink);
  if (typed.includes("/") || typed.includes(":")) {
    let url = null;
    try {
      url = new URL(typed);
    } catch {
      // A link pasted without its scheme — some chat clients strip it on copy.
      try {
        url = new URL(`https://${typed}`);
      } catch {
        url = null;
      }
    }
    if (!url) return no(copy.openLink.notALink);
    if (url.origin !== location.origin) return no(copy.openLink.wrongSite);
    if (!url.hash.slice(1)) return no(copy.openLink.noSecret);
    return null;
  }
  if (typed.startsWith("#")) return typed.slice(1) ? null : no(copy.openLink.noSecret);

  // §2.2. The count comes from `normalise`, so dashes, spaces and lower case are
  // already gone and never reach the arithmetic the person is shown.
  const chars = codes.normalise(typed).length;
  if (chars === codes.CODE_CHARS) return null;
  return chars < codes.CODE_CHARS
    ? no(copy.openLink.codeShort(chars), true)
    : no(copy.openLink.codeLong(chars));
}

$("paste-go").addEventListener("click", async () => {
  const typed = $("paste-link").value.trim();
  const problem = linkProblem(typed);
  // ⚠️⚠️ OUT OF THE FIELD BEFORE ANYTHING ELSE HAPPENS — AND FOR TWO YEARS THAT MEANT
  // "BEFORE ANYTHING ELSE ON THE PATH THAT WORKED" (D-165, outside review slice C #7).
  // §2.1.1 says the field MUST be cleared as soon as the value is READ, and the value
  // is read on the line above. The rejection returned first, so a link kept its `L` in
  // a live `<input>` for the rest of the document's life — and the rejection §2.1.1
  // spends its OTHER bullet on, a valid link belonging to a different deployment, is
  // exactly the one that left a real secret sitting there. ⭐ The comment stating the
  // rule was already here; it was one branch below the branch that broke it.
  if (!problem?.keep) $("paste-link").value = "";
  if (problem) {
    text("paste-note", problem.note);
    return;
  }
  await followLink(typed);
});

/**
 * ⚠️ THE SHEET IS THE PHONE'S AND SO IS THE LIST OF APPLICATIONS IN IT. This page learns
 * nothing about which one was chosen, and it hands over what Copy would: the same link.
 */
$("share").addEventListener("click", async () => {
  const url = $("link").textContent;
  if (!url) return;
  try {
    await navigator.share({ text: copy.pairing.shareText, url });
  } catch (err) {
    // Closing the sheet is an answer. Anything else leaves the person without a sent
    // link, so the other way is taken for them and says "Copied" on its own button.
    if (err?.name !== "AbortError") $("copy").click();
  }
});

$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("link").textContent);
    text("copy", copy.pairing.copied);
  } catch {
    text("copy", copy.pairing.copyManually);
  }
});

const cancelHere = async () => {
  if (await cancelPairing()) await backToStart();
};
$("cancel").addEventListener("click", cancelHere);
$("wait-cancel").addEventListener("click", cancelHere);
$("wait-list").addEventListener("click", () => void leaveRunning());

$("copy-code").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("code-text").textContent);
    text("copy-code", copy.pairing.copied);
  } catch {
    text("copy-code", copy.pairing.copyManually);
  }
});

$("cancel-code").addEventListener("click", cancelHere);

/**
 * §2.1.2's symbol, drawn on request (rule 3) and put away again by the same control.
 *
 * ⭐ THIS HANDLER RESTARTS NOTHING, WHICH IS THE WHOLE DIFFERENCE FROM `to-code` BELOW.
 * The symbol draws the link already on the screen, so there is no abort, no DELETE, no
 * second `pairing_id` and no new secret — §2.1.2's opening paragraph is this line of
 * code. It is also why this control sits above that one.
 *
 * ⚠️ IT READS THE LINK OUT OF THE DOM RATHER THAN KEEPING A COPY. `#link` holds it
 * already; a module variable holding the same secret would be a second thing that has
 * to be cleared, and D-124 is what happens when one of those is missed.
 *
 * ⚠️ Drawing is guarded on there being a link to draw. The control is inside `#linkbox`
 * so it cannot normally be reached before one exists — but `encode("")` would produce a
 * perfectly scannable symbol of nothing, and a person pointing a camera at that gets no
 * error, just a phone that does nothing.
 */
$("to-qr").addEventListener("click", () => {
  if (qrShown) return hideQr();
  const link = $("link").textContent;
  if (!link) return;
  qrs.draw($("qr"), qrs.encode(link));
  text("qr-what", copy.pairing.qr.what);
  text("qr-room", copy.pairing.qr.room);
  show("qrbox");
  text("to-qr", copy.pairing.qr.hide);
  qrShown = true;
});

/**
 * D-117: the second layer, for the person who has just found out that no link will
 * reach their friend.
 *
 * ⚠️⚠️ `flow.abandon` IS CALLED BEFORE THE FIRST `await` AND THAT ORDER IS THE WHOLE
 * CORRECTNESS OF THIS HANDLER. `abandon` reads the in-flight record on its first
 * synchronous line, and `initiate`'s own `finally` clears that record the moment the
 * abort propagates — which happens on the microtask after this function suspends. One
 * `await` above this line and the DELETE has nothing to send, leaving a claimable
 * pairing alive for its full lifetime — a day since D-136 — with nobody able to
 * complete it. §3.4.1.
 *
 * ⚠️ The abandoned link may already have been sent to somebody, so the notice says
 * that it stops working rather than saying nothing.
 */
$("to-code").addEventListener("click", async () => {
  if (!confirm(copy.pairing.toCodeConfirm)) return;
  stopPairing("switching");
  const deleted = flow.abandon({ api, storage: pairingStore() });

  await pairingRun?.catch(() => {});
  if ((await deleted.catch(() => {})) === "too_late") return; // the friend opened the link after all
  pairingRun = runInitiate({ as: "code" });
  await pairingRun;
});

// ⚠️ §3.4.1's abandonment DELETE CANNOT BE SENT FROM `pagehide`, and pretending
// otherwise would be worse than leaving it out: `sendBeacon` is POST-only, and a
// `fetch` from an unloading page is not delivered reliably on mobile — which is
// the case that matters, because iOS discarding the page is the whole reason
// §3.4.1 exists. What covers it is the record in `sessionStorage`: a page that
// comes back finds the in-flight session and can offer to end it.
//
// ⚠️ IT OFFERS RATHER THAN DOING IT. A link that was already sent to somebody dies
// silently otherwise, and the person who receives it gets §3.4.1's "there is no
// pairing session at this link any more" for a reload they may not remember doing.
async function offerToAbandon() {
  // D-165: §3.4.1b rule 6 follows rule 4 — an expired record owes a `DELETE` before it goes.
  const held = await flow.loadInFlight(pairingStore(), { api });
  if (!held) return;

  // ⚠️⚠️ THE SENTENCE WAS WRITTEN FOR ONE ROLE AND SHOWN TO BOTH (feedback 16). It
  // said *"a pairing link created in this tab was never finished"* — and
  // `flow/pair.js` writes this record for the JOINER too, who created nothing and
  // merely opened somebody else's link. That is a message arriving at a person it
  // is not about, which is exactly how it read to the first person who saw it.
  const initiator = held.role === pairings.ROLE_INITIATOR;
  notice("inflight", () => ({
    body: initiator ? copy.pairing.inflight.made : copy.pairing.inflight.opened,
    actions: [
      {
        buttons: [
          {
            label: initiator ? copy.pairing.inflight.cancel : copy.pairing.inflight.forget,
            onClick: async () => {
              await flow.abandon({ api, storage: pairingStore() }).catch(() => {});
              clearNotice("inflight");
            },
          },
        ],
      },
    ],
  }));
}

/**
 * §3.4.1b rule 7, offered — the other half of the notice above, and the reason that
 * one now says only what Ghost mode can honestly say.
 *
 * ⚠️⚠️ THIS CANNOT RUN AT BOOT AND THAT IS THE WHOLE DIFFERENCE. `offerToAbandon`
 * reads `sessionStorage`, which is legible to any document at any time — it runs at
 * top level for exactly that reason. The record this reads is sealed under
 * `local_key`, which derives from a memory-only `K_master` (§4.1), so it does not
 * exist until a phrase has been typed. Unlock is not a convenient moment to offer
 * resumption; it is the FIRST moment the record can be read at all (§3.4.1b rule 3).
 *
 * ⚠️ `pairingStore()` IS `undefined` IN GHOST MODE AND THE OFFER IS THEN NOT MADE.
 * Rule 2: "the interface MUST NOT offer resumption in Ghost — an offer that silently
 * does nothing is worse than the absence of the feature."
 *
 * ⚠️ THE SECOND BUTTON SENDS §3.4.1's DELETE AND THE FIRST DOES NOT. Rule 6 makes
 * that DELETE a MUST when the person declines; carrying on is not declining.
 */
async function offerToResume({ interrupted = false, failure = null } = {}) {
  const storage = pairingStore();
  if (!storage) return;
  // D-165: §3.4.1b rule 6 follows rule 4 — an expired record owes a `DELETE` before it goes.
  const held = await flow.loadInFlight(storage, { api });
  if (!held) return;

  const initiator = held.role === pairings.ROLE_INITIATOR;
  // ⚠️ THREE SITUATIONS NOW, BECAUSE THERE ARE THREE CALLERS, AND EACH KNOWS SOMETHING
  // THE OTHERS DO NOT. At unlock the browser really did close. From `failWith` it did
  // not — feedback 16. And when the invite link is still on screen (`failure`), the
  // reassurance is redundant: the person can SEE the link, so the notice needs to say
  // only what happened and offer the two buttons.
  // And a fourth in a browser that remembers: nothing closed and nothing stopped, haamu is waiting behind the list (§7.5.4 rule 19).
  const goesOn = Boolean(session?.remembered) && !interrupted;
  const said = () =>
    goesOn
      ? initiator
        ? copy.pairing.pausedTitle
        : copy.pairing.step.waitingOther
      : failure !== null
      ? (copy.pairing.failure[failure] ?? copy.pairing.interruptedUnknown)
      : interrupted
        ? initiator
          ? copy.pairing.resume.interruptedMade
          : copy.pairing.resume.interruptedOpened
        : initiator
          ? copy.pairing.resume.made
          : copy.pairing.resume.opened;
  notice("resume", () => ({
    body: said(),
    actions: [
      {
        buttons: [
          {
            label: copy.pairing.resume.go,
            onClick: () => {
              clearNotice("resume");
              if (!busyPairing) return void (pairingRun = runResume());
              quietly = false; // it is going on already, and this only brings its page to the front
              only("progress");
            },
          },
          // An answered pairing (§3.3, 0.9.36) is not offered for cancelling: the friend may have the chat.
          ...(held.peer
            ? []
            : [
                {
                  label: initiator ? copy.pairing.inflight.cancel : copy.pairing.inflight.forget,
                  onClick: async () => {
                    await cancelPairing().catch(() => {});
                    clearNotice("resume");
                    if (isUnsaved() && shownScreen === "home") await openHome(); // with no chat either, that is the front page
                  },
                },
              ]),
        ],
      },
    ],
  }));
}

/**
 * Carry the pairing on, on the same screen a fresh one uses.
 *
 * ⚠️ THE STEPS START AT THE WAIT, because that is where a resumption starts. The
 * initiator's §9.1 search and the joiner's claim are both behind it — showing
 * "Preparing the invite link…" over a link that was published yesterday would
 * be the interface describing work it is not doing.
 *
 * ⚠️ `null` IS NOT A FAILURE AND MUST NOT PAINT ONE. `flow.resume` returns it when
 * there was nothing to carry on after all — a record whose expiry passed while the
 * notice sat on screen (rule 4), or a joiner whose claim never landed. The person
 * goes back to the list, having been told nothing alarming about a link nobody
 * touched.
 *
 * In a browser that remembers (§7.5.4 rule 19) nobody pressed anything to come here: with `quiet` it runs behind the list, and a
 * link that nobody has opened is shown again, because the person may have closed haamu before sending it.
 */
async function runResume({ quiet = false } = {}) {
  quietly = quiet;
  const byItself = Boolean(session?.remembered);
  const held = byItself ? await flow.loadInFlight(pairingStore(), { api }) : null;
  const joining = held?.role === pairings.ROLE_JOINER;
  if (byItself && joining) paintJoining();
  else if (byItself) paintMaking({ spoken: held?.spoken });
  else {
    show("linkbox", false);
    show("codebox", false);
    show("steps");
    friendIsHere();
    text("progress-title", copy.pairing.title);
  }
  const { waitingOther, done } = copy.pairing.step;
  setSteps([copy.pairing.waiting, waitingOther, done], joining ? waitingOther : copy.pairing.waiting);
  paintWaitRow({ cancel: Boolean(held) && !held.peer });
  if (quiet) await offerToResume();
  else only("progress");
  controller = new AbortController();
  busyPairing = true;
  try {
    const result = await flow.resume({
      api,
      storage: pairingStore(),
      links: linksFor(),
      keep: keepChat,
      signal: controller.signal,
      origin: byItself ? location.origin : null,
      onEvent: (e) => {
        if (e.type === "link") {
          showLink(e.link);
          paintWaitRow(); // the box has its own way to cancel
        }
        if (e.type === "claimed") markStep(waitingOther);
        if (e.type === "claimed" && !joining) friendCame();
        if (e.type === "revealed") markStep(done);
        if (e.type === "not_durable") warnNotDurable();
      },
    });
    if (!result && joining) {
      // The link was opened here and never answered the server: the same link again, which is still good.
      busyPairing = false;
      return void (await runJoin(pairings.buildLink(location.origin, held.linkSecret)));
    }
    if (!result) {
      clearNotice("resume");
      if (!quietly) await backToStart();
      return;
    }
    await succeed(result);
  } catch (err) {
    failWith(err);
  } finally {
    busyPairing = false;
  }
}

// -------------------------------------------- §7.8 and §7.3.1a, as controls

// ⚠️ TWO ENDINGS, TWO CONFIRMATIONS, AND THE SECOND SAYS MORE. §7.8 step 5 clears
// the whole origin, which takes §7.3.2's high-water mark with it — the most
// thorough ending manufactures the precondition for the roster rollback, and the
// control MUST say so.
// ⚠️⚠️ D-163 — THE GENTLE CONTROL, AND IT IS DELIBERATELY NOT BEHIND A CONFIRMATION.
// The two below ask because they destroy something. This one drops the keys and touches
// no store, so the worst it can cost is one Argon2id — and a dialog in front of it would
// make the three controls look like three degrees of the same act, which is exactly the
// reading D-163 exists to break.
//
// ⚠️ NO GHOST GUARD HERE, and it is structural rather than forgotten: this button lives
// inside `#home`, and Ghost mode has no list, so the screen it sits on never appears in
// that mode. `test/app-document.mjs` asserts that placement, because the day it moves is
// the day `lockNow` starts covering with a sentence about idleness.
$("lock-now").addEventListener("click", () => void lockNow(lockFlow.MANUAL));

$("end-here").addEventListener("click", async () => {
  if (!confirm(`${copy.ending.confirm}\n\n${copy.ending.needsPhrase}`)) return;
  await endHere({ thorough: false });
});

$("end-clear").addEventListener("click", async () => {
  // §7.5.4 rule 18: it takes everything in this browser, and one of those things may be somebody's only copy.
  const besides = (await unsavedBesides()) ? [copy.ending.unsaved.other] : [];
  if (!confirm([copy.ending.confirm, copy.ending.thoroughConfirm, ...besides].join("\n\n"))) return;
  await endHere({ thorough: true });
});

$("end-unsaved").addEventListener("click", () => void deleteHere());
$("other-key").addEventListener("click", () => void closeForKey(""));

// ----------------------------------------------------------- §7.6, as controls

// ⚠️ IT CAN FAIL, AND THE ONE WAY IT FAILS DESERVES A SENTENCE. This mode's whole
// store is `sessionStorage`, and a browser that refuses it — some privacy
// configurations do — cannot run the mode at all. Unhandled, that is a dead link on
// the gate and an unhandled rejection in the console. `flow/ending.js` treats a
// refusing `sessionStorage` as survivable because by then there is nothing left to
// lose; here there is everything, so it is a refusal rather than a shrug.
const goGhost = async () => {
  try {
    await enterGhost();
  } catch (err) {
    session = null;
    // ⚠️⚠️ THE PANEL GETS IT AS WELL AS THE SCREEN, WHICH IT DID NOT UNTIL 2026-09-02.
    // `failcode` below is ON THE SCREEN; the copy control takes `#diag-body` and
    // nothing else, so a refusal recorded only there is a refusal that can be read and
    // cannot be sent — and this screen is a dead end, so there is no later moment at
    // which the panel could learn about it.
    noteProblem(err);
    await haltWith(copy.ghost.noStore);
    // ⚠️ `detailOf`, NOT `err.message` (D-165, outside review slice C #11). §12 keeps
    // exceptions off the screen, and every other `failcode` on this page already used
    // it — this one path put a browser's own `DOMException` prose there, in English,
    // underneath a Finnish sentence. See `failWith`: the fallback to the exception was
    // removed there for feedback 13 and this call site was never part of that sweep.
    text("failcode", detailOf(err));
  }
};

$("go-ghost").addEventListener("click", goGhost);

// ⚠️ "BACK" HAS TO UNDO `openGhost`, not merely navigate away from it. Reaching
// this screen minted a session id and a pickle key into `sessionStorage`, and a tab
// that visited the mode and left must not still be a Ghost tab afterwards — the
// boot path below resumes on what it finds. It is safe on `#ghost` and on `#pin-set`
// while `showPinSet` finds no chat, and ONLY there: before there is one to lose.
async function leaveGhost() {
  const going = session;
  session = null;
  if (going?.mode === "ghost") {
    going.tabs.close();
    await going.ghost.discard();
  }
  await lookHere(hinted() ? undefined : FIRST_VISIT_MS).then((found) => found.master?.fill(0));
  showGate();
}
$("ghost-back").addEventListener("click", () => void leaveGhost());

// Same wrapping as `create`, and for the same reason — and `pairingRun` must be set
// on every route into a pairing, or "my friend cannot open a link" has nothing to
// wait for and races the screen it is replacing.
$("ghost-start").addEventListener("click", () => {
  pairingRun = runInitiate();
});

/**
 * §7.6's one control, and §7.8's preamble about where §6.7.1's notice goes.
 *
 * ⚠️⚠️ IN THIS MODE ENDING THE SESSION *IS* REMOVING THE CONVERSATION — there is no
 * roster and no other copy — so the notice is owed, and it has to leave **before**
 * §7.8 step 1 stops the writers and step 2 destroys the key that would encrypt it.
 * In Kept mode the same control owes nothing: the conversation is still in the
 * roster and comes back with the phrase.
 */
const endGhostHere = async () => {
  if (!confirm(`${copy.ghost.endConfirm}\n\n${copy.closing.willTell}`)) return;
  const entry = await session?.ghost?.channel?.();
  if (entry) await tellThemItEnded({ ...entry, rootBytes: b64uDecode(entry.root, "channel root") });
  await endHere({ thorough: false });
};

$("ghost-end").addEventListener("click", endGhostHere);
$("covered-end").addEventListener("click", endGhostHere);

// §4.3's cover, lifted — with the PIN since the second tier was built. It drops
// nothing, so there is nothing to restore; the watcher never stopped, and `uncovered()`
// is what tells it the person is present again.
$("uncover").addEventListener("click", () => void liftCover());

// ⚠️ THE WAY OUT OF A FORGOTTEN PIN, IN THE MODE THAT HAS ONE. It is the same lock the
// list screen's control runs and it carries the same sentence, because it is the same
// act: the person asked for the KEY. ⛔ NOT `WRONG_PIN` — nothing was mistyped, and that
// sentence tells somebody their device was in another pair of hands.
// In a browser that remembers, it does not make the browser forget: this person only does not remember the PIN.
$("covered-key").addEventListener("click", () =>
  session?.remembered ? void closeForKey(lockSaid(lockFlow.MANUAL)) : void lockNow(lockFlow.MANUAL)
);
$("covered-quick").addEventListener("click", () => void liftCoverWithQuick());

// §4.3's second tier, chosen. `savePin` returns to whatever asked for it.
$("pin-set-go").addEventListener("click", () => void savePin());

// ⚠️ `showPinSet` hides this control where there is no way back, which is what keeps
// "mandatory" true on the first pass.
function leavePinSet() {
  pinAfter = null;
  return pinBack?.();
}
$("pin-set-cancel").addEventListener("click", () => void leavePinSet());

// The list screen's control. It changes a PIN and deletes nothing, which is why it sits
// with the lock rather than with the two endings under it.
$("change-pin").addEventListener("click", () => void showPinSet(openHome));

// ARCHITECTURE §4.2.2 rule 2. Nothing is ended and nothing is cleared: the two tabs
// swap which of them is the client, and every conversation is in the store they share.
$("use-here").addEventListener("click", () => void useThisTab());

/**
 * §7.8 for a duplicated tab, and for that tab ALONE.
 *
 * ⚠️⚠️ NO BROADCAST, AND THE OMISSION IS THE POINT. This document holds a stray copy
 * of `sessionStorage` that no other client can reach, so removing it is strictly
 * good — but `announceEnd` would also end the tab the person is actually using, on
 * a screen that has just told them that other tab is the one that works. §7.8's
 * requirement to reach every client belongs to the ending control in the live
 * session; this is a copy taking itself out of the count.
 */
$("dup-end").addEventListener("click", async () => {
  const going = session;
  if (!going) return;
  await endings.endSession({
    client: null,
    keys: keysOf(going),
    mode: going.mode,
    stopDelivery: async () => {
      await stopEverything();
    },
    prepareStorage: () => planFor(going, { thorough: false }),
    clearStorage: (prepared) => clearFor(going, { thorough: false, prepared }),
    navigate: (to) => location.replace(to),
  });
});

const openPanic = () => {
  $("panic-phrase").value = "";
  text("panic-note", "");
  only("panic");
  $("panic-phrase").focus();
};

$("go-panic").addEventListener("click", openPanic);
$("go-panic-home").addEventListener("click", openPanic);
const leavePanic = () => (session?.mode === "kept" ? only("home") : showGate());
$("panic-back").addEventListener("click", leavePanic);

$("panic-go").addEventListener("click", async () => {
  const typed = $("panic-phrase").value;
  if (!typed.trim()) return;
  $("panic-go").disabled = true;
  text("panic-note", copy.unlock.working);
  let result;
  try {
    result = await runPanicWipe(typed);
  } catch (err) {
    text("panic-note", describeIdentity(err));
    return;
  } finally {
    $("panic-go").disabled = false;
  }
  $("panic-phrase").value = "";
  if (result.onlyHere) {
    await openMine();
    if (session) await deleteHere();
    return;
  }
  // ⚠️ AND THEN THIS DEVICE ENDS TOO. A wipe that left the conversations on screen
  // here would be the one device it certainly reached still showing them.
  //
  // ⚠️ WHICH IS ALSO WHY THE COUNT IS SHOWN ON ONE PATH AND NOT THE OTHER, and the
  // asymmetry is deliberate rather than forgotten. Ending navigates to §7.8.1's
  // page, whose wording is fixed by the census and carries nothing else — so a
  // session that wipes reads the count nowhere. §7.3.1a's own scenario is the
  // browser with no session, which stays here and has a screen to read it on. The
  // fact both paths need is on the CONFIRMATION, before anything happens, where it
  // is a promise rather than a report.
  if (session) await endHere({ thorough: false });
  else {
    only("failure");
    text("failure-title", copy.panic.control);
    text("fail-back", copy.nav.toStart);
    text("failmsg", [copy.panic.done, result.cleared && copy.panic.cleared, describeTelling(result), copy.panic.reach].filter(Boolean).join(" "));
    text("failcode", "");
  }
});

/** §6.7.1's count, or the sentence for when not one of them went. */
function describeTelling({ told, of }) {
  if (of === 0) return "";
  return told === 0 ? copy.panic.toldNone : copy.panic.told(told, of);
}

// -------------------------------------------------------- §3.6.2, from the chat

/**
 * The six digits again, on demand, from inside the conversation.
 *
 * ⭐ THIS CONTROL IS WHAT MAKES "NOT YET" AN HONEST ANSWER (D-081). The SAS is
 * `HKDF(R, "lpm-sas-v1", 4)` and `R` is the channel root, which this device holds
 * for the life of the conversation — so the check is not a moment that passes, it
 * is a thing that can be done whenever the two people are finally able to talk.
 * Without this, removing the gate would have been a quiet weakening rather than a
 * decision.
 */
$("verify-now").addEventListener("click", async () => {
  if (!openEntry) return;
  revisiting = openEntry;
  showSas(await pairings.shortAuthString(rootBytesOf(openEntry)));
  // Where the chat opened before anybody saw the digits (§7.5.4 rule 20), this is their first time on the screen.
  if (!session.remembered) text("sas-ask", copy.verification.checkLater);
  // ⚠️⚠️ D-167 — THE EVIDENCE COMES FROM THE CHANNEL HERE, not from a pairing result.
  // There is no `result` on this path: the pairing happened at some earlier moment, in
  // some earlier session, possibly on another device. §7.3.1 rule 7 is what carried the
  // flag to this entry, and reading it back off the entry is the whole point of having
  // recorded it (0.9.22) rather than shown it.
  showPairingTripwire(Boolean(openEntry.tripwire));
  only("verify");
});

// ------------------------------------------------- D-085, the timings a tester reads

/**
 * What this device cost, in numbers somebody can read out loud.
 *
 * ⚠️⚠️ IT GOES NOWHERE, AND THAT IS THE DESIGN RATHER THAN A MISSING FEATURE. A
 * product whose claim is that the server learns nothing does not acquire a
 * telemetry channel to answer a performance question. The person holding the
 * device reads the numbers and types them to us, which is slower and is the only
 * version of this that is consistent with everything else here.
 *
 * ⚠️ Nothing in it is derived from a secret: an elapsed time, a WASM heap size, a
 * boolean about which implementation of X25519 got installed, and the user agent
 * the browser already sends on every request.
 */
/**
 * ⚠️⚠️ `link` IS FEEDBACK 2, AND IT IS THE ROW THAT WAS MISSING WHEN THE NUMBERS
 * FIRST GOT USED IN ANGER. Hannu watched "Preparing the link…" sit there for four
 * or five seconds, opened this panel, and every figure in it was healthy: *"so the
 * waiting is some other lag than what can be measured in that timing."* He was
 * right, and the panel had nothing to say because it measured the two things that
 * happen at BOOT and the wait he was looking at happens on a button press.
 *
 * ⭐ MEASURED, NOT GUESSED — headless Chrome in this container, §9.1 at the
 * production twenty bits, eight runs: **322 ms, 3651, 1628, 2305, 693, 2197, 620,
 * 1155.** That is one number with an eleven-fold spread, and it is not noise: a
 * proof-of-work solve is a search for a nonce, so its cost is a **geometric random
 * variable** with an unbounded tail. Half of all attempts finish inside the mean
 * and a few per cent take four times it, forever, on every device. Hannu's machine
 * derives an Argon2id key in 380 ms where this container needs far longer, so his
 * mean is well under a second and his tail is exactly the "twice, 4-5 seconds" he
 * saw.
 *
 * ➡️ **A wait whose distribution has a long tail cannot be explained by a
 * measurement of the typical case**, which is why the row records the last one
 * rather than an average. The number a person reads out after a slow wait is the
 * slow one.
 *
 * ⚠️⚠️ ROUND 5 SPLIT THE PROOF-OF-WORK OUT OF IT, because the row as one number
 * could not answer the question it was asked. `link 30329 ms, making it` covers a
 * key generation, a commitment, `GET /api/pow`, §9.1's search and a `POST` — and
 * "which of those was the thirty seconds" is exactly what somebody reading it
 * needs and could not get. **A total is a diagnosis only when it has one
 * plausible cause**, and this one has five.
 */
const BOOTED_AT = performance.now();
const measurements = { fallback: null, boot: null, link: null, proof: null, problem: null };

/**
 * The machine name of the last thing that went wrong, for the diagnostics line.
 *
 * ⚠️⚠️ IT EXISTS BECAUSE REMOVING `err.message` FROM THE SCREEN REMOVED THE ONLY
 * WAY A TESTER COULD SAY *WHICH* FAILURE THEY HIT. "Something went wrong, and this
 * device could not say what" is the right sentence for a user and a dead end for
 * the person trying to reproduce it — and the tester round is next. D-085 already
 * decided where that belongs: on the panel the tester reads out, never in a
 * telemetry call and never in the sentence.
 *
 * ⚠️ THE MESSAGE IS NOT RECORDED, ONLY THE NAME. `MissingPrimitiveError`'s message
 * cites `PROTOCOL.md §0.2` and `client/curve/README.md`; `RosterFailure`'s cites
 * §7.3.3. Those strings are the thing this change exists to keep off the screen,
 * and the panel is a screen.
 *
 * ⚠️⚠️ IT ALSO RECORDS *WHEN*, AND ROUND 5 IS WHY. The row printed a bare name
 * that never expired and never counted, so a failure recovered from twenty
 * minutes earlier still read as `problem  Error` on a screen where everything was
 * working. Hannu sent that panel with the note *"all was working… maybe that
 * error was just carried forward from something earlier"* — he had to reason his
 * own way out of a line the product stated flatly, and the only way to clear it
 * was to reload the page.
 *
 * ➡️ **A DIAGNOSTIC WITH NO TIME ON IT IS READ AS THE PRESENT TENSE.** The row
 * now says how long ago and how many, so "old and recovered" and "happening now"
 * stop looking identical — which is the entire job of the panel.
 *
 * ⚠️ `Error` IS ALSO NOT A NAME. It is what `err.name` gives for any plain
 * `new Error(...)`, so it identified nothing; the reasons this client raises now
 * carry an explicit `reason` (`pow_cancelled`, `pow_exhausted`, …) and this
 * records `unnamed` for whatever still does not, which at least says *which*
 * kind of gap it is.
 */
function noteProblem(err) {
  let name = err?.reason ?? (err?.status ? `${err.status} ${err.code ?? ""}`.trim() : err?.name);
  // ⚠️ D-170 — WHICH RECORD, WHEN THE REASON ALONE DOES NOT SAY. Hannu's Firefox
  // panel read `OperationError ×1` and there was no route from it to a record; the
  // reason is the fix for that, and `which` is what makes the next report name the
  // row. It carries nothing of the record's CONTENTS, only which one.
  // ⚠️ It was documented here as "`hwm` or `sent`" and that stopped being true on
  // 2026-09-02, when §0.2's stop began passing the curves it is missing. The field is
  // whatever narrows the reason, and the rule that matters is the one below it: a
  // NAME, never prose, because this row is now something a person can copy and send.
  if (typeof err?.which === "string" && err.which) name = `${name}/${err.which}`;
  // ⚠️⚠️ CHANGING YOUR MIND IS NOT A PROBLEM. Cancelling a pairing and abandoning
  // a link both unwind by throwing, because that is how you stop work that is
  // already running — but an exception used as control flow is not a fault, and
  // recording it as one is how a person who pressed a button they were offered
  // ends up reading that their device has an error.
  // ⭐ `switching` joins them for the same reason one step further on: pressing
  // "my friend cannot open a link" aborts a perfectly healthy pairing on purpose.
  if (name === "cancelled" || name === "switching" || name === "pow_cancelled" || name === "AbortError") {
    return;
  }
  // "Error" is the default name of every un-subclassed exception in JavaScript.
  // Printing it tells a reader that something threw, which they knew.
  if (!name || name === "Error") name = "unnamed";
  measurements.problem = {
    name,
    at: performance.now(),
    count: (measurements.problem?.name === name ? measurements.problem.count : 0) + 1,
  };
}

/**
 * The `problem` row: what, how long ago, and how many.
 *
 * "none" has to keep meaning nothing has gone wrong at all — a tester reading
 * "none" and a tester reading "unnamed ×1, 22 min ago" are in different
 * situations and the panel must not blur them.
 */
function describeProblem() {
  const p = measurements.problem;
  if (!p) return "none";
  const ago = Math.round((performance.now() - p.at) / 1000);
  const when = ago < 90 ? `${ago} s ago` : `${Math.round(ago / 60)} min ago`;
  return `${p.name} ×${p.count}, ${when}`;
}

/**
 * ⭐⭐ WHICH BUILD IS THIS PERSON RUNNING? Nothing on this screen could answer that
 * until round 19, and the cost of not being able to was an entire evening: a pairing
 * fix was deployed, hash-verified on the server and reported as done; the tester tried
 * it, it failed, he said so, and I believed him. It had worked. His phone had restored
 * a backgrounded tab without re-fetching, so he was running the previous client against
 * the new server. Neither of us could see that, so we both reasoned about the wrong code.
 *
 * ⚠️⚠️ "VERIFIED ON THE SERVER" IS NOT "THE USER IS RUNNING IT", AND ONLY THE PAGE CAN
 * CLOSE THAT GAP. `curl` from anywhere else opens a fresh connection with no cache, no
 * service worker and no restored tab — it proves what the server holds and says nothing
 * whatever about the document someone is looking at. So the comparison is made HERE, by
 * the document itself: the stamp compiled into the running code, against the same file
 * fetched fresh. A mismatch is the page telling on itself.
 *
 * ⚠️ THE THREE ANSWERS MUST STAY THREE. "current", "stale" and "could not ask" are
 * different situations, and an unreachable server rendered as "current" would rebuild
 * the very fault this exists to remove.
 *
 * This is the only request in the client made for a reader rather than for the
 * protocol. It is same-origin, one static file, sent only when the panel is opened,
 * carries no identifier and stores nothing.
 */
let servedBuild = { state: "unasked" };

async function askServedBuild() {
  // ⚠️⚠️ A TIMEOUT, BECAUSE THE FIRST FIELD USE OF THIS PANEL HUNG ON THIS LINE.
  // Hannu read `build 9b61457b8a287bd1, asking the server` on a browser that was in
  // the middle of losing its network: `fetch` neither resolved nor rejected, so the
  // panel sat in its opening state and told him nothing. **The one moment this line
  // is worth reading is a moment when the network is sick**, which is the same moment
  // a request is most likely to hang rather than fail — so "no answer yet" has to
  // become "no answer" by itself, and quickly.
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 4000);
  try {
    const res = await fetch("/app/build.js", { cache: "no-store", signal: stop.signal });
    const stamp = res.ok ? /"([0-9a-f]{16})"/.exec(await res.text())?.[1] : null;
    servedBuild = stamp ? { state: "known", stamp } : { state: "failed" };
  } catch {
    servedBuild = { state: "failed" };
  } finally {
    clearTimeout(timer);
  }
}

function buildLine() {
  // ⚠️ FOUR SENTENCES THAT LIVED HERE UNTIL 2026-08-24 AND SHOULD NEVER HAVE. They are
  // read by a person — Hannu read one of them off his own screen, which is why
  // `askServedBuild` above has a timeout — and they were English in both languages.
  const b = copy.diagnostics.build;
  if (servedBuild.state === "unasked") return b.asking(BUILD); // at most 4 s — see askServedBuild
  if (servedBuild.state === "failed") return b.failed(BUILD);
  if (servedBuild.stamp === BUILD) return b.current(BUILD);
  return b.stale(BUILD, servedBuild.stamp);
}

function renderDiagnostics() {
  const argon = argon2.lastRun();
  const lines = [
    // First on purpose: if this line says OLD, every number under it describes
    // code the server has already replaced.
    `build       ${buildLine()}`,
    `boot        ${measurements.boot === null ? "—" : `${measurements.boot} ms`}`,
    `key         ${argon ? `${argon.ms} ms, ${argon.heapMiB} MiB` : copy.diagnostics.notDerived}`,
    `link        ${measurements.link === null ? "—" : `${measurements.link.ms} ms, ${measurements.link.what}`}`,
    // Only the side that MAKES a link does §9.1's work, so "—" on this row is
    // the joiner's correct answer and not a missing measurement.
    `proof       ${measurements.proof === null ? "—" : copy.diagnostics.proofAt(measurements.proof.ms, measurements.proof.bits)}`,
    `problem     ${describeProblem()}`,
    `curve       ${measurements.fallback === null ? "—" : measurements.fallback ? "WASM fallback" : "WebCrypto"}`,
    `screen      ${window.innerWidth}×${window.innerHeight}`,
    `browser     ${navigator.userAgent}`,
  ];
  // ⛔⛔ THE SELECTION SURVIVES THE RE-RENDER, AND IT DID NOT UNTIL `probe-diag-copy`
  // PRESSED THE BUTTON IN A BROWSER THAT SAYS NO.
  //
  // The panel is drawn twice on every open: once immediately, and again when
  // `askServedBuild` answers — up to four seconds later, and it takes the FULL four on
  // a sick network, which is the network this panel is opened on. The refusal path
  // below selects the readout and tells the person to copy it themselves. Writing
  // `textContent` destroys every node the selection is anchored in, so the second draw
  // silently took the selection away and left that sentence standing over nothing.
  //
  // ➡️ **A screen that tells somebody to act on what they can see owes them the
  // seeing for as long as the sentence is up.** Restored only when the selection was
  // the WHOLE readout — that is the one this code made; a person who has picked out a
  // single row picked it on purpose and it is not ours to widen.
  const selection = window.getSelection();
  const ours = selection?.toString() !== "" && selection?.toString() === $("diag-body").textContent;
  text("diag-body", lines.join("\n"));
  if (ours) selectTheReadout();
}

/**
 * The nine rows, selected whole, for a browser that would not take them itself.
 *
 * ⚠️ IT IS NOT A CONVENIENCE. "Select it and copy" is two gestures on a telephone held
 * in one hand, at the end of a session that has already gone wrong, by somebody who is
 * doing us a favour. This leaves one.
 */
function selectTheReadout() {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents($("diag-body"));
  selection.removeAllRanges();
  selection.addRange(range);
}

$("diag-toggle").addEventListener("click", () => {
  const showing = $("diag").classList.contains("hidden");
  if (showing) {
    // Asked afresh on every open rather than cached: the interesting case is a page
    // that has been sitting open across a deploy, which is exactly when a remembered
    // answer would be the wrong one.
    servedBuild = { state: "unasked" };
    renderDiagnostics();
    // The control says what it does again, not what it did last time. A panel reopened
    // an hour later must not still be reading "Copied" over numbers nobody has copied.
    sayOfTheCopy(copy.diagnostics.copy);
    askServedBuild().then(() => {
      if (!$("diag").classList.contains("hidden")) renderDiagnostics();
    });
  }
  show("diag", showing);
  text("diag-toggle", showing ? copy.diagnostics.hide : copy.diagnostics.show);
});

/**
 * ⚠️ THE LABEL GOES BACK BY ITSELF, AND THE SECOND PRESS IS WHY. "Copied" that never
 * expires answers the first press and then silently swallows every one after it — a
 * person whose paste went into the wrong app presses again, reads the same word that
 * was already there, and cannot tell whether anything happened. Read at fire time so
 * the sentence comes back in whatever language `copy-language.js` has since installed.
 *
 * ⛔⛔ ONLY THE CONFIRMATION FADES, AND THE DIFFERENCE IS WHAT THE SENTENCE IS FOR.
 * "Copied" reports something that is over. `copyManually` is an INSTRUCTION, standing
 * above a selection this code has just made and is asking the person to act on — and
 * four seconds is nothing to somebody hunting for a context menu on a telephone with
 * one hand. Taking that sentence away on a timer would leave the selection lit and
 * nothing on the screen saying why. It goes when the panel is next opened, which is
 * the moment the person has moved on.
 */
let copyLabelTimer = null;
function sayOfTheCopy(label) {
  clearTimeout(copyLabelTimer);
  text("diag-copy", label);
  if (label === copy.diagnostics.copied) {
    copyLabelTimer = setTimeout(() => text("diag-copy", copy.diagnostics.copy), 4000);
  }
}

/**
 * ⭐⭐ D-085's PANEL, MADE SENDABLE BY THE PERSON AND STILL NOT BY THE PRODUCT.
 *
 * ⚠️⚠️ IT COPIES `#diag-body` AND BUILDS NOTHING OF ITS OWN. The temptation here is a
 * nicer report — a wall clock, a header naming the app, a field the panel does not
 * show — and every one of those breaks the promise in `diagnostics.note`, which says
 * this is on screen so you can read it. A clipboard holding more than the screen is a
 * person sending what they never saw. If a fact is worth sending it becomes a ROW,
 * where `renderDiagnostics` puts it in front of them first.
 *
 * ⚠️ THE REFUSAL PATH SELECTS RATHER THAN INSTRUCTS. Firefox and a locked-down
 * configuration both refuse `writeText`, and this panel's whole reason for existing is
 * an unreproduced Firefox failure — so the one browser most likely to need it is the
 * one most likely to say no. "Select it and copy" is an instruction to do a fiddly
 * thing on a telephone with one hand; selecting the nine lines for them leaves a
 * single gesture, which is the difference between a report arriving and not.
 */
$("diag-copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("diag-body").textContent);
    sayOfTheCopy(copy.diagnostics.copied);
  } catch {
    selectTheReadout();
    sayOfTheCopy(copy.diagnostics.copyManually);
  }
});

// ---------------------------------------------------------------------- boot

// §7.8 step 0. Armed at BOOT and not at the ending: a handler registered during an
// ending is a handler the restored document may not have. A build measured to
// return from the back/forward cache brings the whole heap with it.
endings.armBfcacheDefence();

/**
 * ⛔⛔ AND IT RUNS BEFORE §0.2's STOP BELOW, WHICH IT DID NOT UNTIL 2026-09-02.
 *
 * The rule above says the language is settled BEFORE A SENTENCE IS WRITTEN INTO the
 * document, and one screen was written before it: the feature-detection halt painted
 * `copy.primitives.missing` while `copy.js` was still holding English, so the browser
 * that cannot run this product at all was told so in the wrong language — on the one
 * screen a person can never get past to find the language control.
 *
 * ⚠️ IT ALSO LEFT THE DIAGNOSTICS FOOTER BLANK, which is what turned a wording fault
 * into a reporting one. `paintCopy` is what puts a label on "Show timings", and until
 * it has run there is no control to press: the panel recording WHY the boot stopped
 * sat under an unlabelled button on the only screen where it was the whole report.
 *
 * ➡️ **The earliest thing that can paint has to be later than the paint.** Moving
 * these four lines up is the whole fix; nothing between here and where they used to
 * be writes to the screen at all.
 */
/**
 * D-159 — the language this document is in, settled before a sentence is written
 * into it, and settled ONCE.
 *
 * ⚠️⚠️ THE ORDER OF THESE THREE LINES IS THE WHOLE OF IT. `setLanguage` rewrites the
 * objects `ui/copy.js` exports; `paintCopy` reads them. Reversed, the page would be
 * painted in English and then hold Finnish nobody had asked it to show — which is
 * not a flash, it is a hundred and twenty sentences that never change.
 *
 * ⭐ `setLanguage("en")` IS FREE, and that matters because most visitors are English:
 * `copy-language.js` returns at its own first line when the language it is asked for
 * is the one it is already holding, so nothing is walked and nothing is copied.
 *
 * ⚠️⚠️ AND `langs.apply` IS CALLED HERE EVEN THOUGH `app/lang-boot.js` HAS ALREADY
 * STAMPED THE SAME VALUE ON THE SAME ELEMENT. It is not a second opinion, it is the
 * opposite: the sentences and the `<html lang>` attribute now come from ONE variable
 * in one statement pair, so they cannot disagree. If the two implementations of the
 * decision ever drifted apart — the thing `test/lang.mjs`'s 576 cases exist to catch
 * — the failure without this line is a page whose sentences are Finnish and whose
 * `lang` says English: a screen reader reading Finnish aloud in an English voice, and
 * a browser offering to translate a page that is already translated. With this line
 * the drift is a flash of the gloss instead, which is visible and harmless.
 */
const openedIn = langs.resolve();
setLanguage(openedIn);
langs.apply(openedIn);
paintCopy();

// ⚠️⚠️ §0.2's FEATURE DETECTION, FIRST, FOR THE REASON THE SECTION STATES ITSELF:
// "The client MUST feature-detect at startup and fall back to a WASM
// implementation. This fallback is not optional — it is the difference between
// working and not working on a meaningful share of devices."
//
// A browser with X25519 and Ed25519 in WebCrypto pays one key generation for this
// and downloads nothing. A browser without them gets `client/curve/` installed
// underneath the same two modules and never learns the difference (D-075).
//
// ⚠️ A browser that has neither is told SO, HERE — and not at the moment somebody
// presses "pair", by which point they have sent a link to a friend and are
// watching a screen that can never finish.
{
  const primitives = await ensurePrimitives();
  measurements.fallback = Boolean(primitives.fallback); // D-085
  if (!primitives.complete) {
    only("failure");
    text("failmsg", `${copy.primitives.missing} ${copy.primitives.what}`);
    // The algorithm name goes here rather than in the message: the person reading
    // it cannot act on "X25519", and the tester who can already looks at this line.
    text("failcode", primitives.reason ?? "");
    // ⚠️⚠️ AND THE PANEL, FOR THE SAME REASON THE GHOST HALT ABOVE NOW DOES — but this
    // is the one that matters to the friend round. An unusual browser on an old
    // telephone is exactly who reaches this line, and this is the earliest and most
    // final stop in the product: the person cannot get anywhere else to produce a
    // second reading, so whatever the panel holds here is the whole report.
    //
    // ⚠️ A NAME, NEVER `primitives.reason`. That string is prose and quotes the
    // browser's own exception back — `noteProblem`'s header is explicit that the panel
    // records names and not messages, and the copy control means the panel is now a
    // thing that gets SENT. The screen keeps the sentence; the row keeps the name.
    //
    // ⭐ The two shapes are worth telling apart: `fallback: false` here means
    // `client/curve/` itself would not load (WASM refused, or the network went while
    // it was being asked for), and `fallback: true` means it loaded and the browser
    // still has neither. `which` carries what is actually missing.
    const missing = new Error(`§0.2: ${primitives.reason ?? "a primitive is unavailable"}`);
    missing.reason = primitives.fallback ? "curve_missing_after_fallback" : "curve_fallback_unloadable";
    missing.which = [!primitives.x25519 && "x25519", !primitives.ed25519 && "ed25519"]
      .filter(Boolean)
      .join("+");
    noteProblem(missing);
    // Nothing below this line may run. Every path in this app leads to a key
    // agreement or a signature, so there is no reduced mode to offer.
    throw missing;
  }
}

// ⚠️ THE ARGON2 MODULE IS INSTALLED INTO §7.2's SEAM HERE AND NOWHERE ELSE.
// `protocol/passphrase.js` deliberately holds a named error rather than a stub, so
// that a build which forgot this fails loudly at the first unlock instead of
// deriving something that is not `K_master`.
await argon2.initArgon2();
passphrase.installArgon2id(argon2.argon2id);

/**
 * Every sentence this document shows, put where it goes — ONE BLOCK, and after
 * 2026-08-13 there is nothing left in `index.html` for it to compete with.
 *
 * ⚠️⚠️ EIGHTEEN SENTENCES USED TO LIVE IN THE HTML INSTEAD, and the first person
 * to use this product tripped over exactly those: every *"this reads badly / I do
 * not understand this / that is the wrong word"* complaint pointed at one of them,
 * while the strings in `ui/copy.js` drew a different and milder one — *true, but it
 * does not tell me enough.* ➡️ **A central copy file is not a filing convention,
 * it is a review gate**, and nothing failed when eighteen sentences walked past
 * it. `test/copy.mjs` now reads `index.html` and fails on any text this module did
 * not produce, so the next interface step cannot repeat it quietly.
 *
 * ⭐⭐ IT IS A FUNCTION SINCE D-159, AND THE CALL BELOW IS THE ONLY ONE AT BOOT. It
 * used to be a hundred and twenty statements at module top level, which was fine
 * while the product had one language: a sentence written once is a sentence for the
 * life of the document. `ui/copy-language.js` makes the copy objects MUTABLE, so
 * every one of these lines is now a rendering of whatever `ui/copy.js` says AT THE
 * MOMENT IT RUNS — and the language control has to be able to run them again.
 *
 * ⚠️ NOTHING WITH AN EFFECT BEYOND THE SCREEN MAY GO IN HERE. It is called once at
 * boot and once per press of the language control, and a second call must be
 * indistinguishable from the first. `markTheme()` is inside it because the tick is
 * drawn from `theme.js`'s own answer rather than from anything this function knows;
 * `offerToAbandon()` and the `location.hash` read are outside it, below, because
 * they are steps rather than paint. See `rerender()` for the screens whose text this
 * function does NOT own.
 */
function paintCopy() {
  // The gate — D-083's plain-language opening, rewritten for the tester round
  // (D-110) and now carrying the disclosures for KEY, invite link and server.
  //
  // ⚠️ `gate-no-reset` IS GONE AND ITS FACT IS NOT. It printed *"There is no account,
  // no email address and no way to reset the passphrase"* under these paragraphs, and
  // the second of them now ends *"We do not have it, and we cannot help you if you
  // lose it"* — the same warning, in words a person feels rather than parses. Hannu
  // found the duplication himself while rewriting the page around it, which is D-107's
  // class caught by a reader for the second round running.
  text("gate-title", copy.start.title);
  text("gate-promise", copy.start.promise);
  text("gate-shared", copy.start.shared);
  text("how-title", copy.product.title);
  prose("how-what", copy.product.what);
  prose("how-server-read", copy.server.cannotRead);
  text("how-server-gone", copy.server.whenItGoes);
  prose("how-server-meta", copy.server.metadata);
  text("how-ghost-title", copy.ghost.title);
  text("how-ghost", copy.ghost.offerWhat);
  text("how-back", howFrom ? copy.notices.close : copy.nav.toStart);
  text("menu-how", copy.product.title);
  text("how-more", copy.product.more);
  $("how-more").href = document.documentElement.lang === "fi" ? "/fi/how" : "/how";
  text("go-panic", copy.panic.fromGate);
  text("go-panic-home", copy.panic.fromGate);

  // §2.1's link, pasted rather than navigated to — feedback 7 and 11.
  text("go-paste", copy.openLink.control);
  text("home-paste", copy.openLink.control);
  text("paste-title", copy.openLink.title);
  text("paste-what", copy.openLink.what);
  text("paste-go", copy.openLink.open);
  text("paste-back", copy.nav.cancel);
  text("paste-or-code", copy.openLink.orCode);
  $("paste-link").placeholder = copy.openLink.placeholder;

  // §2.1.2's control. The panel's own two lines are written when it is opened rather than
  // here, so that `hideQr` clearing them is the same operation as never having drawn it.
  text("to-qr", copy.pairing.toQr);

  // §2.2's code screen. Static text; the code itself and its spelling are rendered by
  // `showCode` when §3.1's offer has been accepted.
  text("to-code", copy.pairing.toCode);
  text("code-was-link", copy.pairing.code.replacedLink);
  text("code-once", copy.pairing.code.isOnce);
  text("code-spelling", copy.pairing.code.spelling);
  text("copy-code", copy.pairing.code.copy);
  text("cancel-code", copy.pairing.cancel);

  // §7.4 — choosing, writing down, and typing back (three screens since D-084).
  text("enter-ask", copy.unlock.ask);
  text("unlock", copy.nav.open);
  text("back-gate", copy.nav.toStart);
  $("phrase-in").placeholder = copy.unlock.placeholder;
  text("working-why", copy.unlock.why);

  // D-139's app bar. ⚠️ `aria-label` RATHER THAN `text()` FOR THE THREE GLYPH
  // CONTROLS: writing a sentence into a 2.75rem circle would replace the arrow, the
  // dots and the plus with clipped words. `text()` and this are not interchangeable
  // here, and the two failures look nothing alike — one is a silent accessibility
  // hole, the other is a visibly broken button.
  $("bar-back").setAttribute("aria-label", copy.menu.back);
  $("bar-menu").setAttribute("aria-label", copy.menu.more);
  text("menu-theme-label", copy.menu.appearance);
  text("theme-system", copy.menu.system);
  text("theme-light", copy.menu.light);
  text("theme-dark", copy.menu.dark);
  markTheme();

  // D-159's language control. ⚠️ ITS OWN LABEL IS IN HERE, WHICH IS THE ONE SENTENCE
  // THAT MUST SURVIVE THE SWITCH ITSELF: a person who has just pressed the wrong one
  // needs to find this menu again in a language they cannot read, and "Kieli" under a
  // tick they can see is what makes that possible. The two options are deliberately
  // NOT translated — see `copy.menu.english`.
  text("menu-lang-label", copy.menu.language);
  text("lang-en", copy.menu.english);
  text("lang-fi", copy.menu.finnish);
  markLanguage();

  // ── D-187: the seven screens that had no heading ────────────────────────────
  // ⚠️ THESE ARE ALSO THE SCREENS' ACCESSIBLE NAMES. Each `<section>` carries
  // `aria-labelledby` pointing at its own heading, which turns it into a named
  // region — so `only()`'s focus move (D-186) finally announces WHICH screen has
  // arrived instead of landing on an unnamed container. One string, seen and heard.
  text("enter-title", copy.unlock.title);
  // ⚠️ §7.5's shortcut, painted whether or not it is shown. `paintQuickEntry` decides
  // visibility from what is in the store; a label painted only when visible would be
  // stale in the other language the first time the store said yes.
  text("quick-go", copy.quick.use);
  // D-200's two further homes for the same act, painted here for the same reason. ⚠️ The
  // cover's is the one label that is NOT the same constant — see `coverQuickLabel`.
  text("gate-quick-go", copy.quick.use);
  text("covered-quick", coverQuickLabel());
  text("progress-title", copy.pairing.title);
  text("verify-title", copy.verification.title);

  // The list and the chat.
  text("home-title", copy.list.title);
  text("check", copy.nav.checkForChanges);
  text("back-home", copy.nav.toConversations);
  text("delete", copy.nav.delete);
  text("lock-now", copy.lock.control);
  text("lock-note", copy.lock.controlNote);
  // ⚠️ D-200's control is painted by `paintPinSetting` and NOT here, for the reason
  // written about §7.5's below: whether it may be shown at all depends on the session,
  // and a label painted here would be a second writer of the same element.
  paintPinSetting();
  // ⚠️ §7.5's control is painted by `paintQuickSetting` rather than here, because its
  // label is one of two sentences and which one depends on the session. What this file
  // must not do is paint a default here and correct it there — a control that says the
  // wrong thing for one frame is a control somebody can press in that frame.
  paintQuickSetting();
  // ⚠️ PAINTED HERE AND NOT IN `barMode`, WHICH ONLY DECIDES WHETHER IT IS SHOWN. This
  // entry appears on the conversation as well as the list, and the conversation's
  // repaint on a language change does not run `openHome`; a label painted where it is
  // shown would stay in the old language on exactly one of the two screens.
  text("cover-now", copy.pin.coverNow);
  text("save-words", copy.keep.menu);
  text("choose-pin", copy.pin.title);
  paintListControls();
  text("end-here", copy.ending.control);
  text("end-clear", copy.ending.thoroughControl);

  // §7.3.1a's panic action.
  text("panic-title", copy.panic.control);
  text("panic-reach", copy.panic.reach);
  text("panic-other", copy.panic.otherSide);
  text("panic-keeps", copy.panic.keeps);
  text("panic-survives", copy.panic.survives);
  text("panic-ask", copy.panic.ask);
  text("panic-go", copy.panic.control);
  text("panic-back", copy.nav.cancel);
  $("panic-phrase").placeholder = copy.panic.placeholder;

  // §7.6 — the gate, and the server sentences feedback 3/4/5/7 asked for.
  text("ghost-title", copy.ghost.title);
  text("ghost-back", copy.nav.toStart);
  prose("ghost-server-read", copy.server.cannotRead);
  text("ghost-server-gone", copy.server.whenItGoes);
  text("ghost-server-adds", copy.server.ghostAdds);
  prose("ghost-server-meta", copy.server.metadata);
  prose("server-read", copy.server.cannotRead);
  text("server-gone", copy.server.whenItGoes);
  prose("server-meta", copy.server.metadata);
  text("dup-title", copy.ghost.duplicatedTitle);

  // §3 — pairing, and §3.6.2's three answers.
  text("cancel", copy.pairing.cancelLink);
  paintSendRow();
  text("sas-ok", copy.pairing.answer.verified);
  text("sas-later", copy.pairing.answer.later);
  text("sas-wrong", copy.pairing.answer.wrong);
  text("tripwire-title", copy.pairing.tripwireTitle);
  text("failure-title", copy.pairing.failureTitle);
  text("fail-back", copy.nav.toStart);

  // D-085's timings.
  text("diag-toggle", copy.diagnostics.show);
  text("diag-note", copy.diagnostics.note);
  text("diag-copy", copy.diagnostics.copy);
}


// The link is held here and followed inside `withIdentity` — see the note there.
// ⚠️ `takeLinkFromUrl` STRIPS AS IT READS (§2.1). It is not `location.href` any more,
// and the difference is minutes of a live pairing secret in the address bar.
pendingJoin = takeLinkFromUrl();

// ⚠️ NOT AWAITED, AND IT IS AT TOP LEVEL: this is a notice, not a step. It reads
// `sessionStorage` before anything is unlocked, which is all it can reach here —
// §3.4.1b's sealed record needs `local_key` and is therefore offered after unlock.
void offerToAbandon();

// ⚠️⚠️ A GHOST SESSION RESUMES BEFORE THE GATE IS EVER SHOWN, AND §7.6 IS WHY. The
// mode's storage rule exists so that the root, the role, the generation and the Olm
// state survive an "accidental reload" — a rule that is satisfied byte for byte and
// delivers nothing if the app then greets the person with a sign-in screen for an
// identity they deliberately do not have. This document either IS a Ghost session
// or it is not, and its own `sessionStorage` is the only thing that knows.
if (await ghostFlow.resumable({})) {
  await enterGhost();
} else {
  // The chats of this browser, if it holds the KEY itself (§7.5.4), or the front page: with a link it is about the link (feedback 3).
  await arrive();
}

// D-085: how long everything above this line took, on the device it took it on.
measurements.boot = Math.round(performance.now() - BOOTED_AT);
