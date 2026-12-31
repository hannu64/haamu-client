// The rules `app/app.js` and `app/ended.js` have BECAUSE THEY TOUCH THE DOCUMENT —
// the address bar, the history entry, the tab's title.
//
// ⚠️⚠️ WHY THIS FILE EXISTS AT ALL. These rules had no home. `flow/*.js` never touches
// the document by design, so the flow suites cannot reach them; `copy.mjs` is about
// sentences; the `e2e-*` suites need a server and are exempted in the published tree,
// so a guard placed there would not run for the person who clones the public
// repository and types `./test.sh`. The 2026-08-24 outside review found two defects in
// exactly this gap — §2.1's strip and the ending page's title — and neither had a
// branch any sample reached.
//
// ⭐ EVERY CHECK HERE IS A SOURCE RULE, AND EACH ONE IS WRITTEN AS THE RULE RATHER
// THAN AS THE SHAPE OF THE BUG THAT PROMPTED IT. The same review found `copy.mjs`
// passing while `app.js` printed a raw exception, because that guard's pattern
// matched the four strings that were found when it was written — capitalised, double
// quoted, twelve characters — and not the rule it is labelled with. A guard that
// tests a shape tests the last bug. A guard that tests the rule tests the next one.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { check, equal, section, done } from "./harness.mjs";

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

/**
 * Source with comments removed.
 *
 * ⚠️ FOR CODE RULES ONLY. `copy.mjs` deliberately does NOT do this, because a `//`
 * inside a sentence is prose and a regex that does not know the difference deletes
 * the rest of the line. Nothing checked here is prose: `location.href` and
 * `document.title` do not appear in anything a person reads.
 */
const code = (rel) =>
  read(rel)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

// ═══════════════════════════════════════ §2.1 — the invite link and the address bar

section("§2.1 — the link is stripped in the same act as it is read");

{
  const src = code("../app/app.js");

  /**
   * ⚠️⚠️ THE RULE, NOT THE LINE. §2.1 says strip the fragment the moment it is read.
   * Until 2026-08-24 the strip lived in `runJoin`, which does not run until the
   * person has unlocked or CREATED a KEY — eight words to write down and an Argon2
   * to wait through — so `L` stayed in the address bar and the history entry for
   * minutes. Two early returns in `followLink` left it there indefinitely.
   *
   * So the rule is about WHERE THE READ IS, not about where a `replaceState` is:
   * the document's URL may be read in exactly one function, and that function
   * strips. Anything else that wants the link takes it from there.
   */
  const reads = [...src.matchAll(/location\.(href|hash)/g)].map((m) => m[0]);

  // The one function allowed to read it, isolated by brace depth from its opening.
  const start = src.indexOf("function takeLinkFromUrl()");
  check("`takeLinkFromUrl` exists — §2.1's read is a named act", start !== -1);

  let i = src.indexOf("{", start);
  let depth = 0;
  let end = i;
  do {
    if (src[end] === "{") depth++;
    else if (src[end] === "}") depth--;
    end++;
  } while (depth > 0 && end < src.length);
  const allowed = src.slice(start, end);

  const outside = reads.length - [...allowed.matchAll(/location\.(href|hash)/g)].length;
  equal(
    "⭐⭐ `app/app.js` reads the document's URL in ONE place and nowhere else",
    outside,
    0
  );

  check(
    "⭐⭐ and that one place strips before it returns the link",
    /location\.href[\s\S]*history\.replaceState[\s\S]*return link/.test(allowed)
  );

  /**
   * ⚠️ THE OTHER DIRECTION, WHICH IS HOW A RULE LIKE THIS ROTS. A `takeLinkFromUrl`
   * that nothing calls would satisfy every check above. The review found precisely
   * that shape one file over: `copy.product.endedTitle` is defined in both languages
   * and read by nothing, and the copy suites passed because being DEFINED was all
   * they asked. Being called is the half that matters.
   */
  const calls = [...src.matchAll(/takeLinkFromUrl\(\)/g)].length;
  check(`⭐ and it is CALLED — ${calls - 1} site(s) besides its own definition`, calls >= 3);
}

// ═══════════════════════════════════════════ §7.8 — the page the ending lands on

section("the ending page speaks the language the person was just reading (D-159)");

{
  const endedJs = code("../app/ended.js");
  const endedHtml = read("../app/ended.html");
  const copySrc = read("../src/ui/copy.js");
  const fiSrc = read("../src/ui/copy.fi.js");

  /**
   * ⚠️ THE TAB'S TITLE IS COPY, AND IT IS THE ONE PIECE OF THIS PAGE THAT LIVES IN
   * THE HTML. `ended.html` ships `<title>haamu — ended</title>` so the tab says
   * something before the module runs; `copy.product.endedTitle` exists in both
   * languages for what it says afterwards. Nothing joined them until 2026-08-24, so
   * a Finn who ended a session read the panels in Finnish under an English tab.
   */
  check("`product.endedTitle` is defined in English", /endedTitle:/.test(copySrc));
  check("`product.endedTitle` is translated", /"product\.endedTitle"/.test(fiSrc));
  check(
    "⭐⭐ and `ended.js` ASSIGNS it — defined is not the same as used",
    /document\.title\s*=\s*copy\.product\.endedTitle/.test(endedJs)
  );

  /**
   * ⚠️⚠️ A GLOSS THAT EXPLAINS A FINNISH WORD IS A TAUTOLOGY TO A FINN, and
   * `index.html` hides it on `html[lang="fi"]` for exactly that reason. `ended.html`
   * carried the same sentence with no such rule and nobody saw it, because the only
   * way to reach this page is to end a session and mean it.
   */
  const glossed = /class="gloss"/.test(endedHtml);
  check(
    "⭐ any masthead gloss on the ending page is hidden for Finnish, as on `index.html`",
    !glossed || /\[lang="fi"\][^{]*\.gloss|\.gloss[^{]*\[lang="fi"\]/.test(read("../app/ended.css"))
  );
}

// ═══════════════════════════════════ §3.5 — the one alarm, and why it cannot be dismissed

section("§3.5 — the tripwire is recorded on the channel, not held on a screen");

{
  const src = code("../app/app.js");
  const html = read("../app/index.html");
  const flowRoster = code("../src/flow/roster.js");
  const flowGhost = code("../src/flow/ghost.js");

  /**
   * ⚠️⚠️ THE RULE IS "RECORDED", NOT "SHOWN", AND UNTIL 0.9.22 ONLY THE SECOND HALF
   * EXISTED. §3.5 has always required a *"prominent, non-dismissable warning naming
   * the channel"*. The client showed one on the pairing screen and then every one of
   * §3.6.2's three answers called `show("tripwire", false)` — so the product's only
   * intrusion alarm was cleared by pressing a button the product itself offers,
   * including *"not yet"*, which §3.6.2 expressly permits. Nothing was written down.
   *
   * So the rule tested here is about WHERE THE EVIDENCE GOES: the act that creates
   * the channel carries it, because a second write is a window in which the channel
   * exists and its alarm does not.
   */
  for (const [what, needle] of [
    ["the roster channel", /addChannel\(\{[^}]*tripwire/],
    ["the Ghost channel", /setChannel\(\{[^}]*tripwire/],
  ]) {
    check(`⭐⭐ ${what} is created carrying §3.5's evidence`, needle.test(src));
  }

  /**
   * ⚠️ AND IT IS THE **VERIFIED** FLAG THAT IS RECORDED. The server raises `tripwire`
   * whenever a second claim arrives and cannot do better — it has no key to check one
   * with. An unverified flag means somebody who watched `pairing_id` go past forged a
   * claim: a nuisance, not an interception. Recording that one would put a permanent
   * alarm on an untouched channel at the choice of anyone who can see a request line,
   * which §3.5 spends a paragraph saying must never happen.
   */
  check(
    "⭐⭐⭐ and what is recorded is the VERIFIED flag, never the bare one",
    /tripwire\s*=\s*Boolean\(result\.tripwire\?\.verified\)/.test(src)
  );

  /**
   * ⚠️⚠️ NON-DISMISSABLE, TESTED AS THE ABSENCE OF EVERY WAY TO DISMISS IT rather than
   * as the presence of today's code. Three separate things would each defeat it, and a
   * check that looked only at the render call would miss two of them.
   */
  /**
   * ⚠️⚠️ TO THE SEMICOLON, NOT TO THE FIRST `)`. This read `[^)]*\)` for one round and
   * a mutation walked straight through it: the argument is `Boolean(entry.tripwire)`,
   * so the first closing parenthesis is INSIDE it, and the pattern stopped there —
   * `&& !verified` appended afterwards was never in the text being checked. The
   * mutation passed, which is the only reason this is right now.
   * ➡️ A pattern that cannot span a nested construct silently checks a prefix.
   */
  const clears = [...src.matchAll(/show\("chat-tripwire"[^;]*;/g)].map((m) => m[0]);
  equal("⚠️ the chat alarm is rendered in exactly one place", clears.length, 1);
  check(
    "⭐⭐ and that place reads the CHANNEL's stored evidence",
    /entry\.tripwire/.test(clears[0] ?? "")
  );
  check(
    "⭐⭐⭐ it is not gated on `verified` — comparing digits does not un-hold a link",
    !/verified/.test(clears[0] ?? "")
  );
  check(
    "⭐⭐ nor on `closed` — how a conversation was OBTAINED outlives the other end leaving",
    !/closed/.test(clears[0] ?? "")
  );

  /**
   * ⚠️ THE STORAGE SIDE OF THE SAME RULE. `setVerified` has no inverse for §3.6.2's
   * reason and `setTripwire` has none for §7.3.1 rule 7's; an assignment of `false`
   * anywhere but the creation default would be an un-marking that survives on one
   * device and is undone by the next merge — worse than not offering it at all.
   */
  /**
   * ⚠️ THE DESTRUCTURING DEFAULT `{ tripwire = false }` IS NOT A CLEARING PATH and an
   * earlier version of this check could not tell the two apart — it read the creation
   * signature as the defect. What is forbidden is writing `false` over a STORED value,
   * which in this codebase can only be a property assignment, a literal in an object
   * being persisted, or a delete. A parameter default has neither a dot nor a colon
   * in front of it, which is what separates them.
   */
  const CLEARS = [
    /\.tripwire\s*=\s*(?:false|0|null|undefined)/g, //   entry.tripwire = false
    /tripwire\s*:\s*(?:false|0|null|undefined)/g, //      { tripwire: false }
    /delete\s+[\w.]*\.tripwire/g, //                     delete c.tripwire
  ];
  for (const [file, src2] of [["flow/roster.js", flowRoster], ["flow/ghost.js", flowGhost]]) {
    const falses = CLEARS.flatMap((re) => [...src2.matchAll(re)].map((m) => m[0]));
    equal(`⭐⭐ \`${file}\` has no path that clears the evidence`, falses.join(" | "), "");
  }

  // ⚠️ AND THE PATTERNS ARE ALIVE. Three regexes that matched nothing anywhere would
  // pass the two checks above on an empty file, which is the way an absence-check rots.
  const canary = "x.tripwire = false; ({ tripwire: null }); delete y.tripwire;";
  equal(
    "⚠️ each clearing pattern still recognises the thing it forbids",
    CLEARS.filter((re) => new RegExp(re.source).test(canary)).length,
    CLEARS.length
  );
  check("and it has a path that sets it", /setTripwire/.test(flowRoster) && /setTripwire/.test(flowGhost));

  /**
   * ⚠️ IT IS AN `alarm`, AND THAT IS A CLAIM ABOUT EVERY OTHER BANNER. `chat-unverified`
   * is deliberately quiet because it appears on every ordinary conversation, and an
   * alarm shown everywhere is an alarm trained away before the day it matters. This one
   * appears only where a second holder of the invite link is a measured fact.
   */
  const el = html.match(/<div id="chat-tripwire"[^>]*>/)?.[0] ?? "";
  check("⭐⭐ the chat alarm exists and is styled as an alarm", /class="[^"]*\balarm\b/.test(el));
  check("⚠️ and it starts hidden, like every other banner", /\bhidden\b/.test(el));
}

// ============================= §7.8 step 2a, and the wiring the flow test cannot see

section("§7.8 step 2a — every ending in `app/app.js` hands the plan across the wipe (D-162)");

{
  /* ⚠️⚠️ THE FLOW SUITE PROVES THE ORDER AND CANNOT PROVE THE WIRING. `test/ending.mjs`
   * passes `prepareStorage` itself, so it goes on passing while `app/app.js` quietly
   * stops passing one — and then step 3 receives no plan, rebuilds it from a key step 2
   * has already zeroed, and deletes nothing. That is the defect D-162 fixed, arriving
   * by the one route the flow test is blind to. The rule is therefore stated where the
   * call sites live: an ending that clears storage must also prepare it.
   */
  const app = read("../app/app.js");
  const CALL = "endings.endSession({";
  const sites = app.split(CALL).slice(1).map((rest) => rest.split("\n  });")[0]);

  // ⭐ The guard on the guard, first: a split that stopped matching would leave an
  // empty list, and `every()` on nothing is true — the check would pass by finding
  // no call sites at all, which is precisely how this file's §2.1 rule once failed.
  equal("⚠️ the ending call sites are found at all, and there are three of them", sites.length, 3);

  equal(
    "⛔⛔ every ending that clears storage also prepares it while the key is still live",
    sites.filter((b) => !/\bprepareStorage\s*:/.test(b)).length,
    0
  );
  check(
    "⭐ and each one hands what it prepared to the clear, rather than dropping it",
    sites.every((b) => /clearStorage\s*:\s*\(?\s*prepared/.test(b)),
    `${sites.length} call sites pass the prepared plan through`
  );
  check(
    "⚠️ `clearFor` spends the prepared plan on the ordinary ending",
    /vault\.endSession\(prepared\)/.test(app),
    "the ordinary branch consumes it"
  );
  check(
    "⚠️ and `planFor` is what builds it, from the vault rather than by hand",
    /async function planFor\b[^]*?vault\.planEnding\(\)/.test(app),
    "planFor delegates to the vault"
  );

  // ⭐ The guard on the guard, second: every pattern above must still recognise the
  // thing it forbids, or a rename turns all four into checks that nothing matches.
  check(
    "⚠️⚠️ each pattern still matches the construct it is written about",
    /\bprepareStorage\s*:/.test("prepareStorage: () => planFor(x, {})") &&
      /clearStorage\s*:\s*\(?\s*prepared/.test("clearStorage: (prepared) => clearFor(x, {})") &&
      !/clearStorage\s*:\s*\(?\s*prepared/.test("clearStorage: () => clearFor(x, {})"),
    "and refuses the pre-D-162 form of the same line"
  );
}

// ═══════════════════════════ §4.3 — the lock, as a control that keeps what it locks

section("§4.3 — the lock is reachable, and locking still deletes nothing (D-163)");

{
  /* ⚠️⚠️ THE MECHANISM WAS NEVER THE PROBLEM. `lockNow` has always dropped the derived
   * keys and touched no store — it was specified, implemented, tested and honestly
   * worded, and it could only be reached by leaving the tab alone for 30 minutes. So
   * every guard in this suite was satisfied while the product offered a person exactly
   * two ways to put their KEY away, both of which delete their messages.
   *
   * ⭐ THE CLASS IS "A MECHANISM WITH NO CONTROL", and it is invisible to a review that
   * reads code: an absent button has no string to check, no branch to cover and no line
   * to read. It is D-151's missing sentence one level up — **the defect is the absence**
   * — and the only place it can be caught is a rule that asks whether the thing is
   * REACHABLE, which is a question about the document.
   */
  const html = read("../app/index.html");
  const app = read("../app/app.js");
  const appCode = code("../app/app.js");

  const home = html.split('<section id="home"')[1]?.split("</section>")[0] ?? "";
  check("⚠️ the home section is found at all, or nothing below means anything", home.length > 500, `${home.length} characters`);

  check(
    "⭐⭐⭐ §4.3's lock has a control, and it is on the screen the endings are on",
    /id="lock-now"/.test(home) && /id="lock-note"/.test(home),
    "both the button and its note are inside #home"
  );

  // ⚠️ Kept mode only, and it is the PLACEMENT that guarantees it rather than a check in
  // the handler: Ghost mode has no list, so `#home` never appears in it. The day this
  // button moves to a screen Ghost can reach, `lockNow` starts covering with a sentence
  // about idleness that nobody's clock produced.
  check(
    "⚠️⚠️ and it is inside `#home` rather than loose in the document, which is what keeps it out of Ghost mode",
    html.includes('id="lock-now"') && home.includes('id="lock-now"'),
    "the only occurrence is the one inside #home"
  );

  /* ⛔⛔⛔ A SCREEN THAT STANDS IN FRONT OF SOMETHING MAY NOT HAVE A DOOR IN THE BAR.
   *
   * ⚠️⚠️ THIS WAS SHIPPED-SHAPED AND NO TEST COULD SEE IT. `#menu-create` runs
   * `runInitiate()` and `barMode` showed it on every screen that was not the
   * conversation — so on §4.3's cover, one tap on the menu started a pairing and put the
   * app back on screen with no PIN typed, and on `#pin-set` the same tap walked past a
   * step the product requires of everybody. It was found by taking a picture of the
   * screen and looking at the corner of it.
   *
   * ⭐ THE RULE IS CHECKED IN BOTH PLACES BECAUSE IT IS ENFORCED IN BOTH: hidden, so the
   * interface is honest, and refused, so a `classList` change somewhere else cannot make
   * it live again.
   */
  check(
    "⛔⛔ the gated screens are §4.3's cover and the PIN screen",
    /const GATED = new Set\(\["covered", "pin-set"\]\)/.test(appCode),
    "GATED names both"
  );
  check(
    "⛔ and the bar withholds the 'start a conversation' door on them",
    /show\("menu-home", !chat && !gated\)/.test(appCode),
    "menu-home is hidden while gated"
  );
  check(
    "⛔⛔ and the control itself refuses, so hiding it is not the only defence",
    /\$\("menu-create"\)\.addEventListener\([^]*?if \(GATED\.has\(shownScreen\)\) return;/.test(appCode),
    "menu-create returns early on a gated screen"
  );

  /* The name in the bar leads to the first view (30.12.2026). It is a third door in the bar,
   * so it has to know every screen, and it must be shut where the other two are.
   */
  {
    const table = appCode.match(/const BRAND_LEADS = \{([^]*?)\n\};/)[1];
    const leads = new Map([...table.matchAll(/^  "?([a-z-]+)"?: (.*)$/gm)].map((m) => [m[1], m[2]]));
    const screens = [...appCode.match(/const SCREENS = \[([^]*?)\n\];/)[1].matchAll(/"([a-z-]+)"/g)].map((m) => m[1]);
    equal("the name in the bar says for every screen where it leads", [...leads.keys()].sort().join(), [...screens].sort().join());
    for (const id of ["covered", "working", "progress", "verify", "duplicate", "dormant"])
      check(`⛔ and on #${id} it leads nowhere`, /^null,/.test(leads.get(id) ?? ""), leads.get(id));
    check(
      "⛔⛔ and on the PIN screen it leads only where the screen itself offers a way back",
      /const brandLeads = \(id\) => \(id === "pin-set" && !pinBack \? null : BRAND_LEADS\[id\]\);/.test(appCode) &&
        /show\("pin-set-cancel", Boolean\(pinBack\)\);/.test(appCode) &&
        /pinBack = isGhost\(\) && !\(await session\.ghost\.channel\(\)\) \? leaveGhost : null;/.test(appCode),
      "with a PIN: back to the list; in a Ghost session with no chat: back to the start; else none"
    );
    check(
      "⛔ and a plain press never loads the page again, which would lose an invite link or an open KEY",
      /\$\("bar-home"\)\.addEventListener\("click", \(e\) => \{[^}]*e\.preventDefault\(\);/.test(appCode),
      "bar-home prevents the navigation"
    );
  }

  /* ============================== §4.3's cover, raised on demand (Hannu, 2026-09-07)
   *
   * *"Should there be a button that makes the PIN cover active immediately so that the
   * user does not have to wait but the page immediately asks for the PIN to show
   * content."*
   *
   * ⛔⛔ THE FIRST THING CHECKED IS THAT IT CANNOT REACH THE SCREENS `GATED` EXISTS TO
   * PROTECT. A control that raises a cover is the one control whose whole job is to
   * navigate INTO a gate — so the danger is not the gate, it is `#pin-set`, where one tap
   * would skip the step the product requires of everybody, and the cover itself, where a
   * second cover would spend `coveredFrom` on the first.
   */
  check(
    "⭐ `COVERABLE` names the two screens a cover can put back",
    /const COVERABLE = new Set\(\["home", "chat"\]\)/.test(appCode),
    "COVERABLE names home and chat"
  );
  check(
    "⛔⛔⛔ and it is disjoint from `GATED` — no cover may be raised over a cover",
    !/const COVERABLE = new Set\(\[[^\]]*"(covered|pin-set)"/.test(appCode),
    "COVERABLE ∩ GATED = ∅"
  );
  /**
   * ⛔⛔⛔ THESE TWO PINNED `session?.pinRecord` AND BOTH WENT RED THE DAY §4.3 GREW A
   * SECOND ANSWER — which is the guard doing its job and the wording doing its worst.
   * The rule was never "a PIN exists". It is **"a cover that is raised can be lifted"**,
   * and the three places that ask it now ask one function, so they cannot disagree.
   */
  check(
    "⚠️ the entry is offered only where a cover could be lifted, and the watcher is armed",
    /show\("menu-cover", COVERABLE\.has\(id\) && coverCanBeLifted\(\) && Boolean\(lockWatch\) && !lockWatch\.stopped\)/.test(appCode),
    "menu-cover has all three conditions"
  );
  check(
    "⛔⛔ and the control itself refuses on the same conditions, not only the bar",
    /\$\("cover-now"\)\.addEventListener\([^]*?if \(!COVERABLE\.has\(shownScreen\)\) return;[^]*?if \(!coverCanBeLifted\(\)\) return;/.test(appCode),
    "cover-now returns early off a coverable screen and with nothing to lift a cover"
  );
  check(
    "⛔⛔⛔ and all three ask ONE function, so they cannot drift apart again",
    (appCode.match(/coverCanBeLifted\(\)/g) ?? []).length === 4 &&
      /function coverCanBeLifted\(\) \{\s*return Boolean\(session\?\.pinRecord\) \|\| Boolean\(session\?\.quickOn\);/.test(appCode),
    "one definition and three askers — a condition repeated is one rule until the day it is two"
  );
  check(
    "⭐⭐ the watcher's flag is set BEFORE the screen is painted, and false stops it",
    /if \(!lockWatch\?\.cover\(\)\) return;\n\s*coverNow\(lockFlow\.MANUAL\);/.test(appCode),
    "cover() gates coverNow(MANUAL)"
  );
  check(
    "⚠️ and the cover screen says the person asked, rather than reporting a threshold",
    /\[lockFlow\.MANUAL\]: copy\.lock\.coveredManual/.test(appCode),
    "coverSaid maps MANUAL"
  );
  check(
    "⚠️ its label is painted with the other static labels, so both screens follow the language",
    /text\("cover-now", copy\.pin\.coverNow\)/.test(appCode),
    "cover-now is painted from copy"
  );
  check(
    "⭐ the PIN lead is rendered by `prose`, so D-110's threshold disclosure is a control",
    /prose\("pin-set-lead", copy\.pin\.lead\)/.test(appCode),
    "#pin-set-lead goes through prose()"
  );
  // ⚠️ `prose()` APPENDS THE PANEL AS A SIBLING OF THE PARAGRAPH, so its host may not be
  // a `<p>` — the parser closes one before a `<div>` can open inside it, and the panel
  // would land outside the lead entirely. The same fault `#covered-what` had.
  check(
    "⛔ and its host can hold a block child, which a `<p>` cannot",
    /<div id="pin-set-lead"/.test(html),
    "#pin-set-lead is a div"
  );
  check(
    "⛔⛔ and the lift button names what is behind THIS cover, not always a conversation",
    /text\("uncover", coveredFrom === "chat" \? copy\.lock\.show : copy\.lock\.showList\)/.test(appCode),
    "#uncover's label is chosen from coveredFrom"
  );

  /* ============ a refusal may not outlive its subject (Hannu, 2026-09-12) ============
   *
   * He mistyped the confirmation, was told the PINs did not match, corrected both rows,
   * and the message stayed. It was true when it was written and false about the screen
   * he was looking at, and nothing re-examined it until the next press of Save.
   *
   * ⭐ THE RULE, WRITTEN AS A RULE: a message that describes the contents of an input
   * is retracted when those contents change. It is NOT "clear the mismatch warning" —
   * `savePin` refuses on two counts and the other one leaves both rows standing, so a
   * guard naming the mismatch would pass while the length refusal went stale.
   *
   * ⚠️ RETRACTION IS NOT VALIDATION. The comparison still happens only on the press;
   * typing must never be able to report success, because a PIN that is correct so far
   * is not a PIN that is correct.
   */
  check(
    "⭐ the boxes can carry an edit hook, fired on every event that changes their contents",
    /function paintPinBoxes\(id, count, onEdit = null\)/.test(appCode) &&
      (appCode.match(/onEdit\?\.\(\)/g) ?? []).length === 2,
    "paintPinBoxes takes onEdit and calls it from both input and paste"
  );
  check(
    "⛔ and the PIN screen uses it to retract its refusal, on BOTH rows",
    /paintPinBoxes\("pin-set-boxes", pinFlow\.PIN_MAX, forgetRefusal\)/.test(appCode) &&
      /paintPinBoxes\("pin-set-confirm", pinFlow\.PIN_MAX, forgetRefusal\)/.test(appCode) &&
      /const forgetRefusal = \(\) => text\("pin-set-note", ""\)/.test(appCode),
    "both pin-set rows retract #pin-set-note"
  );
  check(
    "⛔⛔ but the cover's row does NOT — its note carries the attempts left, and it is never contradicted",
    /paintPinBoxes\("covered-boxes", [^)]*\);/.test(appCode) &&
      !/paintPinBoxes\("covered-boxes",[^)]*,[^)]*,/.test(appCode),
    "covered-boxes is painted without an edit hook"
  );
  check(
    "⛔⛔⛔ and typing still cannot decide the answer — the comparison stays on the press",
    /async function savePin\(\)[^]*?if \(chosen !== again\) \{/.test(appCode),
    "savePin still compares the two rows itself"
  );

  check(
    "⭐ it is wired to the lock, and it says the person asked",
    /\$\("lock-now"\)\.addEventListener\([^]*?lockNow\(lockFlow\.MANUAL\)/.test(appCode),
    "lock-now → lockNow(lockFlow.MANUAL)"
  );

  check(
    "⚠️ and both its sentences come from `ui/copy.js`, like every other sentence on the screen",
    /text\("lock-now", copy\.lock\.control\)/.test(appCode) && /text\("lock-note", copy\.lock\.controlNote\)/.test(appCode),
    "label and note are painted from copy"
  );

  /* ⛔⛔⛔ THE PROPERTY THE CONTROL PROMISES, ASSERTED AGAINST THE CODE THAT KEEPS IT.
   *
   * `copy.lock.controlNote` says *"Nothing is deleted. Your messages stay on this browser
   * and open again when you type your KEY."* That is true because `lockNow` drops keys and
   * closes handles and never reaches a store — and it is one line away from being false.
   * A future ending-shaped refactor that routed the lock through `clearFor` would leave the
   * note on screen, still rendered, still reviewed, and lying.
   *
   * ⚠️ `db.close()` is deliberately NOT forbidden. Closing a database is not clearing one,
   * and a pattern that could not tell them apart would ban the correct line.
   */
  const CLEARS = /endSession|clearEverything|clearFor\(|endHere\(|deleteAll|\.clear\(/;
  const body = app.split("async function lockNow(reason) {")[1]?.split("\n}")[0] ?? "";
  check("⚠️ `lockNow`'s body is found, and it is the whole function", body.includes('only("enter")'), `${body.length} characters`);
  equal(
    "⛔⛔⛔ locking clears no store — this is the whole difference between a lock and an ending",
    (body.match(CLEARS) ?? []).join(""),
    "",
    "`copy.lock.controlNote` promises nothing is deleted. If a lock ever clears a store, " +
      "that sentence becomes a lie on a screen nobody re-reads. See D-163."
  );

  // ⭐ The guard on the guard: the pattern has to still recognise a clear, or the check
  // above is an absence that passes because it can no longer match anything.
  check(
    "⚠️⚠️ and the pattern still recognises a clear where one really happens",
    CLEARS.test(app.split("async function clearFor(")[1]?.split("\n}")[0] ?? "") && !CLEARS.test("locked.db.close();"),
    "`clearFor` matches; `db.close()` correctly does not"
  );
}

// ═══════════════ D-164 — the other end of the sample contract: what is really passed

section("the two sentences that print a date are really given one, and the one that also prints a time is given that (D-164, D-184)");

{
  /* ⛔⛔ THE SAMPLE TABLE CLAIMS `list.unnamedOn` AND `list.noHistory` ARE HANDED A DATE, and
   * `test/copy.mjs` now enforces that the samples ARE dates. That is one end of a contract
   * with two ends: a sample table is a claim about the CALL SITE, and a claim about a call
   * site is worth nothing unless the call site is read.
   *
   * ⭐ The defect it closes is not hypothetical — it is the one that happened backwards.
   * `SAMPLES` said "Pixel 6", the call site said `toLocaleDateString()`, and for as long as
   * both stood apart the Finnish translated a device name that no user has ever been shown.
   * Either end alone would have gone on being self-consistent.
   */
  const app = code("../app/app.js");
  // ⚠️ `[^)]*` CANNOT SPAN A NESTED PAREN, and both call sites contain one —
  // `new Date((entry.created ?? 0) * 1000)`. A pattern written with it matches nothing here
  // and passes the day somebody deletes the call. `[\s\S]{0,80}?` is lazy and paren-blind,
  // which is what this needs; the canary below is what proves it did not become permissive.
  //
  // ⭐ D-184 PUT A SECOND ARGUMENT AT THE FIRST CALL SITE, so the pattern now has to read
  // both. `began` is a `Date` built one line above the call, which no `new Date(` inside the
  // call can stand in for — the pattern therefore looks for the construction AND for the two
  // formatters, in order, within the call.
  const CALLS = [
    [
      "list.unnamedOn",
      /const began = new Date\([\s\S]{0,80}?copy\.list\.unnamedOn\([\s\S]{0,200}?\.toLocaleDateString\(\)[\s\S]{0,200}?\.toLocaleTimeString\(/,
    ],
    ["list.noHistory", /const when = new Date\([\s\S]{0,80}?\.toLocaleDateString\(\);[\s\S]{0,200}?copy\.list\.noHistory\(when,/],
  ];
  for (const [path, pattern] of CALLS)
    check(
      `⭐⭐ \`${path}\` is rendered with a formatted date, which is what its sample must be`,
      pattern.test(app),
      pattern.source.slice(0, 60)
    );

  // ⚠️ The guard on the guard: a pattern this specific rots into a check that matches
  // nothing the moment somebody reformats the line, and then it passes forever.
  check(
    "⚠️⚠️ and the patterns still refuse a call site that passes something else",
    !CALLS[0][1].test("copy.list.unnamedOn(entry.deviceName)") &&
      !CALLS[0][1].test(
        "const began = new Date((entry.created ?? 0) * 1000);\ncopy.list.unnamedOn(began.toLocaleDateString());"
      ) &&
      !CALLS[1][1].test("const when = entry.device; text('home-note', copy.list.noHistory(when, 2));"),
    "a device-shaped argument is refused at either call site, and so is a date with no time"
  );
}

// ═══════════════ the 2026-08-24 outside review, second pass — slices B and C (D-165)
//
// ⭐⭐ FIVE OF THESE SEVEN FIXES WERE A RULE ALREADY WRITTEN IN A COMMENT AND APPLIED
// ONE BRANCH, ONE FUNCTION OR ONE SCREEN TOO LATE. `paste-go` carried the words *"out
// of the field before anything else happens"* below the return that skipped it;
// `stopEverything` cleared six references and not the map holding every channel root;
// one `failcode` in seventeen put a browser's own prose on screen. ➡️ **A rule that
// lives in a comment is enforced only where somebody remembered it.** So each one
// leaves here as an executable rule instead.

/** Everything between a header and the first terminator at column 0. */
const bodyAfter = (src, header, terminator) => {
  const i = src.indexOf(header);
  if (i < 0) return "";
  const rest = src.slice(i + header.length);
  const j = rest.indexOf(terminator);
  return j < 0 ? "" : rest.slice(0, j);
};

/**
 * ⛔⛔⛔ D-167 — §3.6.2's SCREEN IS REACHED TWICE AND ONLY ONE ENTRANCE CARRIED THE ALARM.
 *
 * `succeed()` showed §3.5's panel inline after pairing. `verify-now` — the same screen,
 * reached from inside a conversation, which is where somebody who answered *"not yet"*
 * finally decides — showed the digits and no alarm. Hannu walked that path on 2026-08-26
 * with a conversation whose invitation a second party had demonstrably held, chose "yes",
 * and was shown nothing.
 *
 * ⭐ The rule was written TWO LINES BELOW the branch that ignored it: `showSas`'s own
 * comment says the screen *"is reached twice: right after pairing, and again from inside
 * a conversation whenever the person is finally able to ask."*
 *
 * So the rule tested here is about ENTRANCES, not about one function: every path onto
 * that screen decides the alarm from a value, through the one helper — which is also why
 * a bare `show("tripwire")` may not come back. Showing without ever hiding would leave a
 * verified alarm standing over the NEXT pairing, and §3.5 says a false alarm is the worst
 * outcome available.
 */
section("⛔⛔ D-167 — both entrances to §3.6.2's screen decide §3.5's alarm");

{
  const src = code("../app/app.js");
  const entrances = [
    ["after pairing", bodyAfter(src, "async function succeed(result) {", "\n}\n")],
    ["from inside the conversation", bodyAfter(src, '$("verify-now").addEventListener("click", async () => {', "\n});")],
  ];

  for (const [where, body] of entrances) {
    // ⭐ The guard on the guard: a rename would leave an empty body and pass by vacancy.
    check(
      `⚠️ the entrance ${where} is found, and it is the one that shows the digits`,
      body.includes("showSas(") && body.includes('only("verify")'),
      `${body.length} characters`
    );
    check(`⛔⛔ ${where}: the alarm is decided from a value`, /showPairingTripwire\(/.test(body), where);
  }

  // ⚠️ AND IT IS THE CHANNEL'S FLAG ON THE SECOND ENTRANCE, not a pairing result — there
  // is no result on that path. §7.3.1 rule 7 carried the flag there, possibly from another
  // device, and reading it back off the entry is the point of having recorded it.
  const revisit = bodyAfter(src, '$("verify-now").addEventListener("click", async () => {', "\n});");
  check(
    "⭐⭐ and the second entrance reads it off the CHANNEL, which is where rule 7 put it",
    /showPairingTripwire\(Boolean\(openEntry\.tripwire\)\)/.test(revisit),
    revisit.trim().split("\n").pop()
  );

  // ⛔ A show with no value is the shape that cannot hide: it made the alarm sticky for
  // the rest of the session, which is a FALSE alarm on the next, clean pairing.
  const bare = [...src.matchAll(/show\("tripwire"\s*\)/g)];
  equal("⛔⛔ no `show(\"tripwire\")` without a value — showing must be able to hide", bare.length, 0);
  check(
    "⚠️ the detector tells a bare show from one with a value",
    /show\("tripwire"\s*\)/.test('show("tripwire");') && !/show\("tripwire"\s*\)/.test('show("tripwire", on);'),
    "canary"
  );
}

/**
 * ⛔⛔⛔ D-168 — THE QUEUE EXISTED, THE SENTENCE DID NOT, AND THE DRAIN WAS ON THE WRONG
 * SCREEN.
 *
 * `flow/roster.js` has raised warnings for §7.3.2's mismatch and §7.3.1a's vanishing
 * since they were written, and `#notices` has sat ABOVE the screens since it was built —
 * its own comment in `index.html` says these are *"things that happened to this device,
 * not steps in a flow, and a person must not have to navigate to find them"*. And the one
 * caller of `takeWarnings()` was `openHome()`.
 *
 * ⭐ THAT COST NOTHING UNTIL D-168, because every earlier warning is about a roster the
 * person fetched by pressing something on that very screen. `elsewhere` is not: the roster
 * write that meets another device is §6.3's generation moving, which happens while the
 * person is IN a conversation, sending and receiving. A notice drained only on the list is
 * a notice that waits for the person to stop doing the thing it is about.
 *
 * So the rule tested here is about DRAIN POINTS, not about one function — the same shape
 * as D-167's entrances one section above, found the same way, one day later.
 */
section("⛔⛔ D-168 — the roster's warnings are drained where the person actually is");

{
  const src = code("../app/app.js");

  const drains = [
    ["the conversation list", bodyAfter(src, "async function openHome() {", "\n}\n")],
    ["a message sent", bodyAfter(src, "async function deliver(body) {", "\n}\n")],
    ["a message arriving", bodyAfter(src, "onMessages: async (messages) => {", "\n      },")],
  ];

  for (const [where, body] of drains) {
    // ⭐ The guard on the guard: a rename would leave an empty body and pass by vacancy.
    check(`⚠️ the path for ${where} is found`, body.length > 40, `${body.length} characters`);
    check(`⛔⛔ ${where}: the queue is drained here`, /renderWarnings\(\)/.test(body), where);
  }

  // ⚠️⚠️ AND ON THE ARRIVAL PATH IT IS BEFORE THE EARLY RETURN, which is exactly the
  // "one branch too late" fault this whole file exists for. §7.3.1 rule 3 takes the
  // maximum generation, so a drain that stored NOTHING may still have written the roster
  // and met the other device; a `renderWarnings()` below `if (stored === 0) return` would
  // be silent in precisely that case.
  const arriving = bodyAfter(src, "onMessages: async (messages) => {", "\n      },");
  check(
    "⛔⛔ and it drains before the early return, not after it",
    arriving.indexOf("renderWarnings()") >= 0 &&
      arriving.indexOf("renderWarnings()") < arriving.indexOf("if (stored === 0) return"),
    arriving.trim().split("\n").slice(0, 3).join(" / ")
  );

  // ⚠️ §7.6 HAS NO ROSTER AT ALL, and both new drain points run in Ghost mode. The old
  // single caller could not reach it — `openHome()` is Kept-only — so moving the drain
  // moved this from unreachable to reachable, and `session.roster` is genuinely absent
  // there rather than empty.
  const render = bodyAfter(src, "function renderWarnings() {", "\n}\n");
  check(
    "⚠️⚠️ and `renderWarnings` survives a mode that has no roster",
    /if \(!session\?\.roster\) return;/.test(render),
    render.trim().split("\n")[0]
  );

  // ⛔ The sentence itself is a copy lookup like its four neighbours. `copy.mjs` forbids
  // app.js typing prose at all; what this adds is that the branch EXISTS, since a warning
  // kind with no branch is silently dropped by the `else if` chain — and that it is LOUD.
  //
  // ⚠️⚠️ THE FIRST VERSION OF THIS CHECK ASKED THE WHOLE FUNCTION FOR `alarm: true` AND
  // PASSED WITH THE ALARM REMOVED, because two neighbouring branches carry one. That is
  // D-165's fault class in the instrument written to close it: a guard whose SCOPE is
  // wider than the thing it is guarding is answered by something else. It reads the one
  // line now, and the canary below is what says so.
  //
  // ⚠️⚠️ AND IT READ EXACTLY ONE LINE UNTIL 2026-08-29, WHEN THE SPAN FIX SPENT THAT
  // PRECONDITION. The branch grew to four lines to choose its sentence, and this check
  // failed with the alarm sitting right there — the same shape D-174 met twice: a test
  // written against the old FORM rather than the old PROPERTY. The property is "this
  // branch, and no neighbour, raises the alarm", so the slice now runs from the branch to
  // the next `else if`, which is exactly as narrow as the line was and does not care how
  // the branch is formatted.
  const branchOf = (text) => {
    const from = text.indexOf('w.kind === "elsewhere"');
    if (from === -1) return "";
    const rest = text.slice(from);
    const next = rest.indexOf("else if (");
    return next === -1 ? rest : rest.slice(0, next);
  };
  const branch = branchOf(render);
  check(
    "⛔⛔ 'elsewhere' has a branch, and it says it out loud rather than quietly",
    /copy\.list\.elsewhere/.test(branch) && /alarm: true/.test(branch),
    branch.trim().split("\n")[0]
  );
  // ⭐ The canary runs the SAME slicer over a version with the alarm removed and a
  // neighbour that has one — which is the arrangement that fooled the first version.
  const unalarmed =
    'else if (w.kind === "elsewhere") notice("elsewhere", copy.list.elsewhere);\n' +
    '    else if (w.kind === "other") notice("other", { alarm: true });';
  check(
    "⚠️⚠️ and the check reads THAT branch — a neighbour's alarm does not answer for it",
    !/alarm: true/.test(branchOf(unalarmed)) && /alarm: true/.test(branch),
    "canary"
  );

  // ⚠️⚠️ AND §4.2.2's DORMANT DOCUMENT STOPS BEING A WITNESS. `probe-elsewhere-tabs.mjs`
  // measured the notice firing on a same-browser takeover, where the sentence would have
  // named a browser and a device for the tab next door — a case §4.2.2 has already handled,
  // with a control. `showDormant()` is the one funnel every path into dormancy goes through,
  // which is why the call belongs there and not at each of them.
  const dormantBody = bodyAfter(src, "async function showDormant() {", "\n}\n");
  check("⚠️ the dormant screen's function is found", dormantBody.includes('only("dormant")'), `${dormantBody.length} characters`);
  check(
    "⛔⛔ a document going dormant forgets its roster baseline",
    /session\?\.roster\) session\.roster\.forgetBaseline\(\)/.test(dormantBody),
    dormantBody.trim().split("\n").find((l) => l.includes("forgetBaseline")) ?? "absent"
  );

  // ⚠️ The canary: every kind `flow/roster.js` pushes has a branch here, so the next one
  // added cannot fall through the chain the way this one would have.
  const raised = [...read("../src/flow/roster.js").matchAll(/warnings\.push\(\{ kind: "([a-z_]+)"/g)].map((m) => m[1]);
  const merged = [...read("../src/protocol/roster.js").matchAll(/warnings\.push\(\{ kind: "([a-z_]+)"/g)].map((m) => m[1]);
  const unhandled = [...new Set([...raised, ...merged])].filter((k) => !render.includes(`"${k}"`));
  equal(
    `⭐⭐ every warning kind either module raises has a sentence (${new Set([...raised, ...merged]).size} kinds)`,
    unhandled.join(", "),
    ""
  );
}

section("⭐⭐⭐ the 'elsewhere' notice picks its sentence by the span it was measured over");

{
  const src = code("../app/app.js");

  // ⚠️ The guard on the guard: a rename here would leave nothing to test and pass silently.
  const drain = bodyAfter(src, "function renderWarnings(", "\n}\n");
  check("⚠️ the drain is found", /elsewhere/.test(drain), `${drain.length} characters`);

  // ⭐⭐⭐ THE DEFECT THIS CLOSES IS ONE SENTENCE SERVING TWO CLAIMS. `flow/roster.js`
  // compares against memory or against a clockless mark on disk, and only the second can
  // be days stale — so a client that reads `w.span` is the only one that can be honest
  // about which it met. Hannu was told his KEY *is* in use over a 48-hour-old write.
  check(
    "⛔⛔ the notice reads the span rather than assuming one",
    /w\.span/.test(drain),
    "w.span consulted"
  );
  check(
    "⭐⭐ and 'away' is the branch that gets the past-tense sentence",
    /away.*elsewhereAway|elsewhereAway.*away/s.test(drain),
    "away → elsewhereAway"
  );
  check(
    "⭐ while the watched span keeps the sentence written for it",
    /copy\.list\.elsewhere\b/.test(drain),
    "elsewhere kept"
  );

  // ⚠️⚠️ AND THE ALARM SURVIVES BOTH. The tense was wrong; the severity never was. An
  // unexplained write is not less serious for being two days old — the person is further
  // from being able to explain it, not closer. A future edit that softens `away` into a
  // quiet notice would be answering the wrong complaint.
  const branch = drain.slice(drain.indexOf("elsewhere"));
  check(
    "⛔⛔ both spans stay alarms — the tense was the fault, not the severity",
    /alarm:\s*true/.test(branch),
    "alarm kept"
  );
}

section("§3.6.2 — the three answers are offered only once there is something to answer about (C #2)");

{
  const src = code("../app/app.js");
  const body = bodyAfter(src, "async function succeed(result) {", "\n}\n");

  // ⭐ The guard on the guard first: a rename would otherwise leave every index at -1
  // and the comparisons below true by vacancy.
  check(
    "⚠️ `succeed` is found and is the function that shows the digits",
    body.includes("showSas(result.sas)") && body.includes('only("verify")'),
    `${body.length} characters of body`
  );

  /**
   * ⛔⛔ THE RULE: `paired` IS ASSIGNED BEFORE THE SCREEN IS OFFERED. All three of
   * §3.6.2's answers begin `const entry = paired ?? revisiting; if (!entry) return
   * backToStart()`, so a decision screen shown before the write resolves is a screen
   * whose every button is a no-op — including *"this is not the person"*, which then
   * deletes nothing while the write lands the attacker's channel in the roster.
   */
  const decides = body.indexOf('only("verify")');
  check(
    "⛔⛔ the channel is persisted and `paired` assigned before the digits are offered",
    body.lastIndexOf("paired = ") < decides,
    "the last `paired =` precedes the screen change"
  );
  // Since 0.9.36 the write is `keepChat`, and `flow/pair.js` awaits it before the pairing lets
  // go (§3.3, §3.4). `succeed` runs after the flow has returned, so what is left to guard here
  // is that both modes write there and that no way into a pairing forgets to hand it over.
  const stores = bodyAfter(src, "async function keepChat(result) {", "\n}\n");
  check(
    "⚠️ and that holds for the write itself: both modes store in `keepChat`",
    stores.includes("roster.addChannel(") && stores.includes("ghost.setChannel(") && !/addChannel|setChannel/.test(body),
    `${stores.length} characters of body`
  );
  const ways = [...src.matchAll(/await flow\.(initiate|join|resume)\(\{([\s\S]*?)onEvent:/g)];
  check(
    "⛔⛔ every way into a pairing hands it over",
    ways.map((w) => w[1]).sort().join() === "initiate,join,resume" && ways.every((w) => w[2].includes("keep: keepChat,")),
    ways.map((w) => `${w[1]}: ${w[2].includes("keep: keepChat,")}`).join(", ")
  );

  // ⭐ And the guard still refuses the order it was written about.
  const before = `clearPairingSurface(); showSas(x); only("verify"); await addChannel(); paired = { };`;
  check(
    "⚠️⚠️ the rule still catches the pre-D-165 ordering",
    !(before.lastIndexOf("paired = ") < before.indexOf('only("verify")')),
    "a screen-first `succeed` fails this check"
  );
}

section("§7.8 step 2 — a lock drops the references that carry a channel root (C #3)");

{
  const src = code("../app/app.js");
  const body = bodyAfter(src, "async function stopEverything() {", "\n}\n");

  check(
    "⚠️ `stopEverything` is found and is the one that stops the streams",
    body.includes("streams.clear()"),
    `${body.length} characters of body`
  );

  /**
   * ⛔ THE ENDING NAVIGATES AND THE LOCK DOES NOT. `endHere` calls `location.replace`,
   * so a new document takes the heap with it; `lockNow` keeps this one alive behind the
   * enter screen. Anything still referenced there is still on the device — and `hashed`
   * holds one roster entry per conversation, each carrying its channel root, while
   * `paired` holds the raw `rootBytes` of a channel whose digits were never answered.
   */
  for (const name of ["hashed.clear()", "paired = null", "revisiting = null"]) {
    check(`⛔ it drops \`${name.split(/[ .]/)[0]}\``, body.includes(name), name);
  }

  // ⭐ The other direction: these must be things that really do hold a root, or the
  // rule is three arbitrary names. `hashed` is filled from roster entries; `paired`
  // from `rootBytes` itself.
  check(
    "⚠️ `hashed` really is filled with roster entries, and `paired` with raw root bytes",
    /hashed\.set\([^;]*entry\)/.test(src) && /paired = \{ \.\.\.entry, rootBytes:/.test(src),
    "both named bindings carry channel roots"
  );

  const before = `streams.clear(); elsewhere.clear(); seen.clear(); const stopped = session;`;
  check(
    "⚠️⚠️ the rule still catches the pre-D-165 body",
    !before.includes("hashed.clear()"),
    "a `stopEverything` without the map fails this check"
  );
}

section("§6.7.1 rule 8 — only a message that was READ clears the closing marker (C #4)");

{
  const src = code("../app/app.js");

  /**
   * ⛔ RULE 8 SAYS *"A LATER MESSAGE FROM THAT PEER"*. An item with no payload is one
   * this device refused — a stale generation, a replay, a tampered envelope — and a
   * refusal is not evidence the peer sent anything. Unguarded, a hostile server
   * un-closes a closed conversation by requeueing an old ciphertext under a fresh
   * `msg_id`, and the person types into a mailbox nobody will ever drain again.
   */
  check(
    "⛔⛔ the marker is cleared only for a message that produced a payload",
    /if \(m\.payload\) closes = false;/.test(src),
    "the assignment is guarded"
  );
  equal(
    "⚠️ and there is no unguarded `closes = false` anywhere in the file",
    (src.match(/^\s*closes = false;/gm) ?? []).length,
    0
  );
  check(
    "⚠️⚠️ the detector still recognises the unguarded form it forbids",
    /^\s*closes = false;/m.test("    closes = false;\n"),
    "a bare assignment on its own line is what fails"
  );
}

section("§2.1.1 — the pasted field is cleared as soon as it is read, not once accepted (C #7)");

{
  const src = code("../app/app.js");
  const body = bodyAfter(src, '$("paste-go").addEventListener("click", async () => {', "\n});");

  check(
    "⚠️ the handler is found and is the one that reads the field",
    body.includes('$("paste-link").value.trim()'),
    `${body.length} characters of body`
  );

  /**
   * ⛔ §2.1.1: *"It MUST clear the field as soon as the value is read."* The clear used
   * to sit below the rejection's `return`, so the one case the same section spends its
   * other bullet on — a valid link belonging to a DIFFERENT deployment — left a real
   * `L` in a live `<input>` for the life of the document.
   */
  check(
    "⛔⛔ the field is cleared before the rejection can return",
    body.indexOf('$("paste-link").value = ""') < body.indexOf('text("paste-note"'),
    "clear, then report"
  );

  /**
   * ⭐ THE ONE EXCEPTION IS DELIBERATE AND IS THE ONLY ONE. A code SHORTER than §2.2's
   * sixteen characters cannot be a complete secret and is the only case where the person
   * is mid-typing — losing it means asking a friend on a telephone to read sixteen
   * characters out again. Everything else goes, including a code that is too long.
   */
  check(
    "⚠️ and `keep` is granted to the short code alone",
    /no\(copy\.openLink\.codeShort\(chars\), true\)/.test(src) &&
      (src.match(/, true\)/g) ?? []).length === 1,
    "exactly one `keep`"
  );

  const before = `const typed = v.trim(); const problem = f(typed); if (problem) { text("paste-note", p); return; } $("paste-link").value = "";`;
  check(
    "⚠️⚠️ the rule still catches the pre-D-165 order",
    !(before.indexOf('$("paste-link").value = ""') < before.indexOf('text("paste-note"')),
    "a clear-after-return handler fails this check"
  );
}

section("§12 — no exception reaches the screen as its own message (C #11)");

{
  const src = code("../app/app.js");

  /**
   * ⚠️⚠️ SEVENTEEN CALL SITES AND ONE OF THEM WAS DIFFERENT. `failWith` had its
   * fallback-to-`err.message` removed for feedback 13 — *"429 rate_limited"*, on screen,
   * under "Pairing did not complete" — and this sweep missed the Ghost failure path,
   * which went on printing a browser's own `DOMException` prose in English underneath a
   * Finnish sentence. The rule is about the DETAIL LINE, which is the one place an
   * exception is allowed anywhere near a person, and only through `detailOf`.
   */
  const args = [...src.matchAll(/text\("failcode",\s*([^;]*?)\);/g)].map((m) => m[1]);
  check("⚠️ the `failcode` call sites are found at all", args.length >= 3, `${args.length} sites`);

  // ⭐ `detailOf` IS THE ONE DOOR AND IT IS PUNCHED OUT BEFORE THE SCAN. It renders a
  // reason code or an HTTP status and nothing else — a bounded string of ours — so an
  // exception passing through it is not an exception reaching the screen. Anything
  // else mentioning `err` is.
  const reaches = (a) => /\berr\b|String\(/.test(a.replace(/detailOf\([^()]*\)/g, "·"));
  equal("⛔⛔ no exception reaches the screen except through `detailOf`", args.filter(reaches).length, 0);
  check(
    "⚠️⚠️ the detector still tells the two apart",
    reaches("err?.message ?? String(err)") && !reaches("detailOf(err)"),
    "refuses the pre-D-165 argument, admits the sanctioned one"
  );
}

// ═════════════════════════ D-169 — a panel is above the screens, and must still translate

section("⛔⛔ D-169 — every notice can be said again in the other language");

// ⭐⭐ HANNU FOUND IT WITH D-168's OWN PANEL, 2026-08-27: *"the language change did not
// change that warning panel language as long as it was there."* `only()` shows the
// language control only where `RERENDER` can redraw the screen — a control that changed
// half the words would look like it had worked — and `#notices` is not a screen. It sits
// ABOVE them, so it fell outside a promise that was being made on the very screen it was
// sitting on. ➡️ **A GUARANTEE MADE PER CONTAINER DOES NOT COVER WHAT LIVES OUTSIDE THE
// CONTAINER**, and the answer is not a second table to remember: `notice()` takes the
// words as a FUNCTION, so a panel that cannot be re-said is not a panel that can be made.

{
  const src = code("../app/app.js");

  /**
   * Every `notice(...)` call site, and whether its words arrive as a function.
   *
   * ⚠️ THE RULE, NOT THE SHAPE. What matters is that the words are fetched when the
   * panel is painted rather than when the event happened — so this asks for a callable
   * and does not care whether it returns a sentence or a descriptor. `clearNotice` and
   * `paintNotice` carry a capital N and are not call sites of this.
   */
  const sites = (text) => [...text.matchAll(/\bnotice\("([a-z-]+)",\s*([\s\S]{0,8})/g)].map((m) => ({ id: m[1], next: m[2] }));
  const deferred = (site) => /^\(\s*\)\s*=>/.test(site.next);

  const found = sites(src);
  check("⚠️ the call sites are found at all", found.length >= 15, `${found.length} panels`);

  const literal = found.filter((f) => !deferred(f));
  check(
    "⛔⛔ no panel is built from words chosen when the event happened",
    literal.length === 0,
    literal.length ? literal.map((f) => f.id).join(", ") : found.map((f) => f.id).join(", ")
  );

  check(
    "⚠️⚠️ and the detector still recognises what it forbids",
    sites('notice("elsewhere", copy.list.elsewhere, { alarm: true });').filter((f) => !deferred(f)).length === 1,
    "canary — a sentence passed by value fails"
  );

  // The builder is kept, or there is nothing to re-run.
  const put = bodyAfter(src, "function notice(id, build) {", "\n}\n");
  check("a panel put on screen is remembered by id", /liveNotices\.set\(id, build\)/.test(put), "kept for the switch");

  // ⚠️ AND DROPPED WITH THE PANEL. A builder that outlives its panel is re-run by the
  // next language switch, which would put a cleared notice back on the screen.
  const cleared = bodyAfter(src, "const clearNotice = (id) => {", "\n};");
  check("⭐ and forgotten when the panel is cleared", /liveNotices\.delete\(id\)/.test(cleared), "no orphan builders");

  const stopped = bodyAfter(src, "async function stopEverything() {", "\n}\n");
  check(
    "⭐⭐ and the whole map goes when the session does",
    /liveNotices\.clear\(\)/.test(stopped),
    "a panel from an ended session cannot come back"
  );

  // The switch itself.
  const switched = bodyAfter(src, "async function switchTo(choice) {", "\n}\n");
  check("⛔⛔ the language control re-says the panels", /repaintNotices\(\)/.test(switched), "notices follow the language");
  check(
    "⚠️ after `setLanguage`, or it would say them again in the language just left",
    switched.indexOf("setLanguage(") < switched.indexOf("repaintNotices()"),
    "order"
  );
  check(
    "⚠️⚠️ the detector still tells that order apart",
    !(switched.replace("repaintNotices();", "").indexOf("repaintNotices()") >= 0),
    "canary — with the call removed there is nothing to find"
  );

  const repaint = bodyAfter(src, "function repaintNotices() {", "\n}\n");
  check(
    "and it walks the map in the order it was filled",
    /for \(const \[id, build\] of liveNotices\)/.test(repaint) && /paintNotice\(id, build\)/.test(repaint),
    "the column is left as it was"
  );

  // ⚠️ THE ONE CALLER THAT USED TO HAND A FINISHED SENTENCE ACROSS. D-152's rule about
  // `flow/roster.js` — what travels is what happened, and the words are chosen where
  // they are said — reached `app.js` only when this was found.
  const fail = code("../app/app.js");
  check(
    "⭐⭐⭐ and no caller passes a built sentence to a notice-maker",
    !/offerToResume\(\{[^}]*body:/.test(fail),
    "the resume offer carries the reason, not the prose"
  );
}


section("D-172 — the app may not send where the person may not");

/**
 * ⛔⛔ §6.7.1's FOUNDING DEFECT, PERFORMED BY THE APP ITSELF.
 *
 * `reconnectAutomatically()` sends a real message with nobody pressing anything, to
 * rebuild a session on a device that has never held one (§6.3). While a conversation is
 * CLOSED — the peer has left and deleted their side — a message goes into a mailbox
 * nobody will ever drain again, for up to §5.1.1's fourteen days. That is the exact
 * sentence §6.7.1 was written to end, and the product already holds the PERSON to the
 * rule: while closed the composer is hidden AND `disabled`. The guard was on the human
 * and not on the app.
 *
 * ⭐ AND THE RULE WAS ALREADY WRITTEN FORTY LINES AWAY: `showConversationState` computes
 * the banner as `!closed && neverHeldHere(...)`, with a comment saying why. Advice to
 * send cannot work once the other end is gone — and neither can the send.
 *
 * ⚠️⚠️ THIS IS A SOURCE RULE AND IT KNOWS WHAT IT IS. It reads the function's text; it
 * cannot prove the state is REACHABLE, and as of 2026-08-28 nobody has demonstrated
 * that it is — `prune()` only drops superseded sessions, so a live session cannot be
 * emptied out from under a closed marker, and both records live in `CONVERSATION` and
 * are cleared together. It is here because the RULE is right whatever the reachability,
 * and because a migration that failed partway is one way to the state. The instrument
 * that would settle reachability is a two-browser probe, and it has not been run.
 */
{
  // ⚠️ `code()` and not `read()`: comments are stripped, so the words "closed" and
  // "loadClosed" in the comment I just wrote cannot satisfy the check that follows it.
  const src = code("../app/app.js");
  const fn = bodyAfter(src, "async function reconnectAutomatically(entry, hash) {", "\n}\n");
  check("the function still exists to be checked at all", fn.length > 0, `${fn.length} chars`);
  check(
    "⛔⛔ the automatic send consults the closed marker",
    /loadClosed/.test(fn),
    /loadClosed/.test(fn) ? "it asks §6.7.1's marker first" : "⛔ it can send into a mailbox nobody drains"
  );
  const closedAt = fn.indexOf("loadClosed");
  const sendAt = fn.indexOf("deliver(");
  check(
    "⭐ and it consults it BEFORE it sends — now an early exit, no longer the rule itself",
    closedAt !== -1 && sendAt !== -1 && closedAt < sendAt,
    `loadClosed@${closedAt} deliver@${sendAt}`
  );
  check(
    "⚠️ the banner beside it is still gated the same way, so the two agree",
    /const reconnect = !closed && /.test(bodyAfter(src, "async function showConversationState(entry) {", "\n}\n"))
  );
}

section("D-176 — and the rule moved off the callers onto the one place that sends");

/**
 * ⛔⛔⛔⛔ §6.7.1 RULE 5, 0.9.34: THE REFUSAL MUST LIVE WHERE THE CLIENT SENDS.
 *
 * D-172's guard above is correct and was never enough: it is one caller's copy of a
 * rule, and the composer's `disabled` is a second. Both were right, and the app still
 * shipped able to send into a closed conversation, because the rule was written down
 * twice instead of once in the place it applies. `flow/message.js` now refuses in
 * `sendOnce`, which every send reaches and no caller can go round.
 *
 * ⚠️⚠️ AND THE EXEMPTION IS THE PART A TEST HAS TO HOLD. `sendClosing` must still work
 * on a closed channel — a receiver who has been told may still end their own copy. The
 * refactor that turns `evenIfClosed` into `kind !== KIND_CLOSED` behaves identically
 * today and is exactly the mistake D-175 shipped: a discriminator already in the code,
 * answering a neighbouring question, adopted because it costs nothing. `e2e-message.mjs`
 * cannot see the difference. This can.
 */
{
  const flowMessage = code("../src/flow/message.js");
  const once = bodyAfter(flowMessage, "async function sendOnce(", "\n}\n");
  check("`sendOnce` still exists to be checked at all", once.length > 0, `${once.length} chars`);
  check(
    "⛔⛔ the one place sending happens consults §6.7.1's marker",
    /loadClosed/.test(once),
    /loadClosed/.test(once) ? "it asks before it encrypts" : "⛔ the rule is back on the callers"
  );

  const guardAt = once.indexOf("loadClosed");
  const encryptAt = once.indexOf("session.encrypt");
  const transmitAt = once.indexOf("sendToPeer");
  check(
    "⭐⭐ and it refuses BEFORE it encrypts and before it transmits — no spent ratchet, " +
      "no ciphertext left in a mailbox for §5.1.1's fourteen days",
    guardAt !== -1 && encryptAt !== -1 && transmitAt !== -1 && guardAt < encryptAt && guardAt < transmitAt,
    `loadClosed@${guardAt} encrypt@${encryptAt} sendToPeer@${transmitAt}`
  );
  check(
    "⚠️ the exemption is an OPT-IN parameter, not a test on `kind` (§6.7.1 rule 5, 0.9.34)",
    /evenIfClosed/.test(once) && !/kind\s*!==\s*payloads\.KIND_CLOSED/.test(once),
    /kind\s*!==\s*payloads\.KIND_CLOSED/.test(once)
      ? "⛔ a `kind` test exempts every kind that does not exist yet"
      : "`evenIfClosed`, defaulting to false"
  );

  const closing = bodyAfter(flowMessage, "export async function sendClosing(", "\n}\n");
  check(
    "⭐ and `sendClosing` — the one call that needs it — asks for it out loud",
    /evenIfClosed:\s*true/.test(closing),
    closing.length ? "it passes `evenIfClosed: true`" : "⛔ `sendClosing` was not found"
  );

  // ⚠️ THE CANARY. Every check above is a regex over a slice, and a slice that came
  // back empty or overlong would satisfy several of them by accident. This runs the
  // same `bodyAfter` over a body that has none of the properties, followed by one that
  // does — so a slicer that ran past its terminator is caught here rather than passing
  // quietly upstairs.
  const fake =
    "async function sendOnce(a, b) {\n  return b;\n}\n" +
    "async function other() {\n  await store.loadClosed(x);\n  evenIfClosed;\n}\n";
  const fakeOnce = bodyAfter(fake, "async function sendOnce(", "\n}\n");
  check(
    "⚠️ the slicer stops at its own function — a neighbour's guard cannot answer for it",
    fakeOnce.length > 0 && !/loadClosed/.test(fakeOnce) && !/evenIfClosed/.test(fakeOnce),
    JSON.stringify(fakeOnce)
  );
}

section("D-173 — the control that could not do what it said");

/**
 * ⛔⛔⛔ THREE CONTROLS AWAITED A ROSTER WRITE AND CAUGHT NOTHING.
 *
 * `#delete`, `#sas-wrong` and `#rename` each `await` an HTTP PUT that four ordinary
 * things can refuse — §9.2's limit, a stale `if_match`, a 5xx, no network. Every one
 * of them arrived as an unhandled rejection in a console nobody has open. Measured on
 * 2026-08-28 with the network up and only `PUT /api/roster` refused: the other
 * person's screen said *"This conversation has ended"*, the conversation was still in
 * the list here, and the person who pressed delete was told nothing at all.
 *
 * ⭐ THE ORDER IS HALF THE REPAIR AND THE SENTENCE IS THE OTHER HALF. §6.7.1 rule 1a
 * makes the roster write the commit point, so a refusal now lands before anything has
 * been torn down and before the notice has gone — which is what lets the panel say
 * *"the other person was not told"* and be true.
 *
 * ⚠️ SOURCE RULES, AND THEY KNOW IT. `~/lpm-probes/probe-silent-refusal.mjs` is what
 * measured the behaviour in a real browser; these keep the shape from drifting back.
 */
{
  const src = code("../app/app.js");

  const remove = bodyAfter(src, "async function removeConversation(entry, { tell = true } = {}) {", "\n}\n");
  check("`removeConversation` still exists to be checked at all", remove.length > 0, `${remove.length} chars`);
  const rosterAt = remove.indexOf("removeChannel(rootBytesOf(entry))");
  const tellAt = remove.indexOf("tellThemItEnded(entry)");
  const stopAt = remove.indexOf("live.stop()");
  const forgetAt = remove.indexOf("forgetChannel");
  check(
    "⛔⛔ §6.7.1 rule 1a — the roster write is the FIRST thing, so a refusal changes nothing",
    rosterAt !== -1 && tellAt !== -1 && rosterAt < tellAt,
    `removeChannel@${rosterAt} tellThemItEnded@${tellAt}`
  );
  check(
    "⚠️ and §6.7.1 rule 1 still holds — the notice goes before the teardown that destroys its ratchet",
    tellAt !== -1 && forgetAt !== -1 && tellAt < forgetAt,
    `tellThemItEnded@${tellAt} forgetChannel@${forgetAt}`
  );
  check(
    "⚠️ and delivery still stops before the stores are emptied, which is the older rule",
    stopAt !== -1 && forgetAt !== -1 && stopAt < forgetAt,
    `live.stop@${stopAt} forgetChannel@${forgetAt}`
  );

  // ⚠️ THE HANDLER, NOT THE FILE. `sayNothingChanged` appearing somewhere in `app.js`
  // proves nothing about the control that needed it.
  for (const [control, header] of [
    ["delete", '$("delete").addEventListener("click", async () => {'],
    ["sas-wrong", '$("sas-wrong").addEventListener("click", async () => {'],
    ["rename", '$("rename").addEventListener("click", async () => {'],
  ]) {
    const fn = bodyAfter(src, header, "\n});\n");
    check(`\`#${control}\`'s handler is still found`, fn.length > 0, `${fn.length} chars`);
    // ⚠️ THE DETAIL REPORTS THE WHOLE CONDITION, NOT HALF OF IT. A first version said
    // "guarded" whenever `sayNothingChanged` appeared anywhere in the handler, so a
    // mutation that removed the `catch` and left the call behind failed with the word
    // "guarded" beside it. A detail line that contradicts its own verdict is worse
    // than no detail line.
    const caught = /catch \(err\)/.test(fn), says = /sayNothingChanged\(/.test(fn);
    check(
      `⛔⛔ \`#${control}\` catches what it awaits and says so`,
      caught && says,
      caught && says ? "guarded" : `⛔ catch:${caught} sentence:${says} — an unhandled rejection is all the person gets`
    );
  }

  // ⭐ `#sas-wrong` HAS A SECOND RULE OF ITS OWN. `paired` and `revisiting` used to be
  // nulled BEFORE the removal, so a throw left the verify screen standing with its
  // three answers no longer knowing which conversation they were about.
  const wrong = bodyAfter(src, '$("sas-wrong").addEventListener("click", async () => {', "\n});\n");
  const removeAt = wrong.indexOf("removeConversation(");
  const clearAt = wrong.indexOf("paired = null");
  check(
    "⭐ and `#sas-wrong` does not forget which conversation it is about until the removal has happened",
    removeAt !== -1 && clearAt !== -1 && removeAt < clearAt,
    `removeConversation@${removeAt} paired=null@${clearAt}`
  );

  // ⛔ THE COMPOSER, WHICH IS THE SAME QUESTION AT A DIFFERENT CONTROL (D-163's sweep).
  // `#text` is cleared before the `await`, so a failed send left the sentence nowhere
  // while the line beneath it said "Try again".
  const composer = bodyAfter(src, '$("composer").addEventListener("submit", async (e) => {', "\n});\n");
  const catchBody = bodyAfter(composer, "catch (err) {", "\n  } finally");
  check("the composer's catch is still found", catchBody.length > 0, `${catchBody.length} chars`);
  check(
    '⛔⛔ a send that failed puts the words back in the box it took them from',
    /\$\("text"\)\.value = body/.test(catchBody),
    /\$\("text"\)\.value = body/.test(catchBody) ? "restored" : "⛔ the only copy was the person's memory"
  );
  check(
    "⚠️ and only when the box is still empty, so the next sentence is not overwritten",
    /\$\("text"\)\.value === ""/.test(catchBody)
  );
}

// ═══════════════════════ §3.4.1c — the identity's own link, wired all the way through

/**
 * ⚠️⚠️ THE MACHINERY EXISTED FOR A DAY WITH NOTHING CALLING IT. `flow/roster.js` grew
 * `rememberInvite` and `recogniseLink`, `protocol/pairing.js` grew the memo, both were
 * tested, and the product behaved exactly as the deployed build — because `app.js` never
 * passed either flow a `links`. ⭐ That is a defect a unit test cannot see: every module
 * is correct and the wire between them is missing.
 */
section("§3.4.1c — the roster is actually handed to the two flows that need it");

{
  const src = code("../app/app.js");

  for (const [what, needle] of [
    ["`flow.initiate`", /flow\.initiate\(\{[^}]*links:/],
    ["`flow.join`", /flow\.join\(\{[^}]*links:/],
  ]) {
    check(`⭐⭐⭐ ${what} is given somewhere to look, or none of §3.4.1c runs at all`, needle.test(src));
  }

  // ⚠️ THROUGH `linksFor()` AND NOT `session.roster`. Rule 8 exempts Ghost mode — §7.6
  // has no roster and a ghost client must not report having recognised anything — and a
  // call site reaching for `session.roster` directly would throw there instead.
  check(
    "⭐⭐ and through the one helper that knows Ghost mode has no roster (rule 8)",
    /links: linksFor\(\)/.test(src) && /const linksFor = \(\) => \(isGhost\(\) \? null/.test(src)
  );

  // Rule 6: with the write that creates the channel, never in one of its own — the same
  // requirement, and the same reason, as §3.5's `tripwire` two lines above it.
  check(
    "⭐⭐ the channel is created carrying the memo of the link that made it (rule 6)",
    /addChannel\(\{[^}]*linkMemo/.test(src)
  );

  /**
   * ⛔⛔ RULE 3 SAYS *"rather than reporting a failure"*, AND THE PANEL IS THE REPORT.
   * `own_link` is terminal, so without an arm of its own it inherits "Pairing did not
   * complete" **and the alarm colours this product reserves for telling somebody they
   * are under attack** — shown to a person who opened their own invite link on their own
   * second device. That is the D-174 screen one step milder, and it is not acceptable.
   */
  const titleFn = bodyAfter(src, "function failureTitleFor({ ownLink, paused, waiting }) {", "\n}\n");
  check("the heading chooser is found", titleFn.length > 0, `${titleFn.length} chars`);
  check(
    "⛔⛔ `own_link` gets its own heading rather than the failure one",
    /if \(ownLink\) return copy\.pairing\.ownLinkTitle/.test(titleFn)
  );
  check(
    "⛔⛔ and it is decided FIRST — the terminal arm would otherwise take it",
    titleFn.indexOf("ownLinkTitle") < titleFn.indexOf("failureTitle")
  );
  check(
    "⚠️ and `failWith` actually asks it, rather than keeping a second copy of the rule",
    /text\("failure-title", failureTitleFor\(\{ ownLink, paused, waiting \}\)\)/.test(src)
  );
  check(
    "⛔⛔⛔ and the alarm class is withheld from it — nobody is being attacked",
    /toggle\("alarm", !paused && !ownLink\)/.test(src)
  );

  /**
   * Rule 2: *"SHOULD open the conversation it already has"*. ⚠️ The check is that the
   * open happens BEFORE `failWith` is reached, because `failWith` is a terminus — it
   * paints the panel and returns, and a rule 2 arm placed after it is unreachable code
   * that reads like a fix.
   */
  const joinCatch = bodyAfter(src, "async function runJoin(fragment) {", "\n}\n");
  check("`runJoin` is found", joinCatch.length > 0, `${joinCatch.length} chars`);
  check(
    "⭐⭐ rule 2 opens the conversation the invite link already made",
    /own_channel/.test(joinCatch) && /await openConversation\(already\)/.test(joinCatch)
  );
  check(
    "⚠️ and it does so before `failWith`, which is a terminus and not a step",
    joinCatch.indexOf("own_channel") < joinCatch.indexOf("failWith(err)")
  );
  check(
    "⚠️ with a sentence, because a screen that changes for no stated reason reads as a fault (D-163)",
    /notice\("ownlink"/.test(joinCatch)
  );
}

// ═══════════ D-185 — which panels a person may close, and D-179's owed question

section("a panel a person may close is decided by the panel's own shape (D-185, D-179)");

{
  /* ⭐⭐⭐ THE POINT OF THIS SECTION IS THAT THERE IS NO LIST TO CHECK.
   *
   * 15 of 19 `notice()` call sites passed no buttons, so a panel that went up stayed up
   * until other code took it down. Hannu chose the rule — the informational ones may be
   * closed, the alarms may not — and the obvious implementation is a `Set` of ids in
   * `app.js`. `RERENDER` is this file's standing example of why that is the wrong shape:
   * a table somebody has to remember to add a row to eventually meets somebody who does
   * not. So the control is derived from `alarm` and `actions`, and what is checked here
   * is the DERIVATION, plus today's partition so the answer cannot move in silence.
   */
  const app = code("../app/app.js");

  check(
    "⭐⭐⭐ the Close control is guarded by the panel's own shape, not by a list of ids",
    /if \(!alarm && actions\.length === 0\) \{/.test(app),
    "`!alarm && actions.length === 0`"
  );
  check(
    "⚠️ it leaves `liveNotices` too, or the next language change paints it back (D-169)",
    /close\.addEventListener\("click", \(\) => clearNotice\(id\)\)/.test(app),
    "clearNotice(id), not el.remove()"
  );
  check(
    "⭐⭐ and what a screen reader is told is derived from the same flag (D-179)",
    /el\.setAttribute\("role", alarm \? "alert" : "status"\)/.test(app),
    'role="alert" for an alarm, role="status" otherwise'
  );
  check(
    "⚠️⚠️ and no set of notice ids has appeared beside it",
    !/new Set\(\[\s*"(dbblocked|purged|mismatch|unexplained|elsewhere|ownlink|linkbusy|nocensus)"/.test(app),
    "a hand-kept list of closable panels is exactly what this must not become"
  );

  /* Today's partition, read off the call sites rather than declared. A `notice()` call
   * whose builder mentions `alarm: true` is an alarm; one that mentions `actions` has its
   * own way out; everything else is a panel a person may now close. */
  const call = (from) => {
    let depth = 0;
    for (let i = app.indexOf("(", from); i < app.length; i++) {
      if (app[i] === "(") depth++;
      else if (app[i] === ")" && --depth === 0) return app.slice(from, i + 1);
    }
    return "";
  };
  const shape = new Map();
  for (const m of app.matchAll(/\bnotice\("([a-z0-9-]+)"/g)) {
    const body = call(m.index);
    const kind = /alarm:\s*true/.test(body) ? "alarm" : /actions/.test(body) ? "acts" : "closable";
    // ⚠️ An id raised from two call sites keeps the stronger classification: a panel is
    // one panel, and `ghostbusy` is raised twice.
    if (shape.has(m[1]) && shape.get(m[1]) !== "closable") continue;
    shape.set(m[1], kind);
  }
  const closable = [...shape].filter(([, k]) => k === "closable").map(([id]) => id).sort();

  equal(
    "⭐⭐ the panels a person may close, pinned — a change here has to be a decision",
    closable.join(" "),
    "closing ghostbusy linkbusy memo nocensus not-durable ownlink rename role",
    "9 informational panels. Anything added or removed is a product decision, not a diff."
  );
  equal(
    "⛔⛔ no alarm is among them — an alarm you can swipe away is one people learn to swipe away",
    [...shape].filter(([, k]) => k === "alarm").map(([id]) => id).sort().join(" "),
    "damaged dbblocked elsewhere mismatch purged unexplained",
    "6 alarms; these stand until their cause is gone"
  );
  equal(
    "⚠️ and the three that carry their own buttons keep them as the way out",
    [...shape].filter(([, k]) => k === "acts").map(([id]) => id).sort().join(" "),
    "inflight quarantine resume",
    "a panel offering a decision must not also offer a way to not make it"
  );
  equal(
    "⭐ the three classes are a partition — every panel this product can raise is in exactly one",
    String(shape.size),
    String(closable.length + 6 + 3),
    "18 distinct panels from 19 call sites; `ghostbusy` is raised twice"
  );

  // ⚠️⚠️ THE CANARY. This whole section is a set of patterns over source text, and a
  // pattern that stops matching passes silently forever. Each one is shown refusing the
  // thing it exists to refuse.
  check(
    "⚠️⚠️ and the classifier still separates the two — an alarm is not read as closable",
    /alarm:\s*true/.test('notice("x", () => ({ body: "b", alarm: true }))') &&
      !/alarm:\s*true/.test('notice("x", () => copy.some.sentence)'),
    "an alarm builder and a plain one are told apart"
  );
}

// ═══════════════ D-186 — a screen that replaces another takes the cursor with it

section("D-186 — the screen change is perceivable, and the ring is not around it");

{
  /**
   * ⚠️⚠️ THIS SECTION EXISTS BECAUSE I WAS WRONG ABOUT AN ABSENCE TWICE. First
   * "there is no ARIA anywhere in the product" — 29 attributes ship. Then "four text
   * inputs have no accessible name" — every one of them is given a `placeholder` at
   * boot, and a placeholder IS a name source; `probe-accessible-names.mjs` reads all
   * thirty controls out of Chrome's own accessibility engine and none of them is
   * nameless. What that probe DID find is this: on five of the nine screens a person
   * walks through, the panel swap left `document.activeElement` on `<body>`, because
   * the control that had focus was the one just hidden.
   *
   * A name answers "what is this". Focus answers "did anything just happen". The
   * product had the first and not the second, and the second is the one the pairing
   * screens live or die by — `#verify` carries the six digits and arrives on its own.
   */
  const app = code("../app/app.js");
  const css = read("../app/app.css");

  check(
    "⭐⭐⭐ `only()` puts the cursor on the panel it has just shown",
    /const panel = \$\(id\);\s*panel\.tabIndex = -1;\s*panel\.focus\(\{ preventScroll: true \}\);/.test(app),
    "the panel, not its first field — see the comment there"
  );
  check(
    "⚠️ and asks not to scroll, because the line above it has just scrolled to the top",
    /panel\.focus\(\{ preventScroll: true \}\)/.test(app),
    "a focus that scrolls would undo `$(\"screens\").scrollTop = 0`"
  );

  const guard = app.indexOf("if (id === shownScreen) return;");
  const move = app.indexOf("panel.focus({ preventScroll: true })");
  const composer = app.indexOf('id === "chat" && TYPED_ON');
  check(
    "⚠️ it is behind the same-screen guard — a repaint of the screen you are on moves nothing",
    guard !== -1 && move !== -1 && guard < move,
    "otherwise every redraw would drag the cursor off whatever a person was typing in"
  );
  check(
    "⚠️⚠️ and it runs BEFORE the composer line, so the conversation still wins on a keyboard",
    composer !== -1 && move < composer,
    "D-139 leaves the composer alone on a phone; the panel focus must not undo that"
  );

  check(
    "⭐ the current pairing step is in the accessibility tree, not only in a colour",
    /li\.setAttribute\("aria-current", "step"\)/.test(app),
    "`.on` is a class; a class says nothing to a screen reader"
  );
  check(
    "⚠️⚠️ and it is REMOVED from the others — three current steps is worse than none",
    /else li\.removeAttribute\("aria-current"\);/.test(app),
    "set without remove leaves every step a person has passed marked current"
  );

  check(
    "⭐⭐ the focus ring is suppressed by the PROPERTY that makes it a lie, not by a list",
    /\[tabindex="-1"\]:focus,\s*\[tabindex="-1"\]:focus-visible \{\s*outline: none;/.test(css),
    '`tabindex="-1"` means "script only, never Tab" — exactly where "your keyboard is here" is false'
  );
  check(
    "⛔ and not by naming the panels — a sheet listing screen ids meets a screen nobody added",
    !/\.(panel|chatpane|gate|home|verify)(:focus|:focus-visible)/.test(css),
    "the same argument `RERENDER` makes three sections above"
  );
  check(
    "⚠️ the ring every OTHER control gets is untouched",
    /:focus-visible \{\s*outline: 2px solid var\(--accent\);/.test(css),
    "a keyboard user must still see where they are"
  );

  // ⚠️⚠️ THE CANARY. Every check above is a pattern over source text, and a pattern
  // that stops matching passes silently forever. Each is shown refusing its opposite.
  check(
    "⚠️⚠️ and the patterns still refuse the shapes they exist to refuse",
    !/li\.setAttribute\("aria-current", "step"\)/.test('li.classList.toggle("on", on);') &&
      !/\[tabindex="-1"\]:focus,\s*\[tabindex="-1"\]:focus-visible \{\s*outline: none;/.test(
        ".panel:focus { outline: none; }"
      ) &&
      /\.(panel|chatpane|gate|home|verify)(:focus|:focus-visible)/.test(".panel:focus { outline: none; }"),
    "a colour-only step, and a ring suppressed by naming panels, are both caught"
  );
}

// ═══════════════════════════════════ D-187 — the screen says which screen it is

section("D-187 — every screen has a name, and the steps say themselves out loud");

{
  /**
   * ⚠️⚠️ WHAT D-186 LEFT UNFINISHED, AND WHY IT LOOKED FINISHED. D-186 moved the
   * cursor onto every screen that arrives, which fixed the KEYBOARD half for certain:
   * Tab now continues from the new screen instead of restarting at the top of the
   * document. The 2026-09-01 transcript run then read the same screens back out of
   * Chrome's accessibility tree and found the spoken half still missing — the cursor
   * was landing on a `<section>` with no accessible name, which computes to `generic`,
   * so arriving announced nothing that said WHERE.
   *
   * ➡️ THE REPAIR IS ONE STRING DOING BOTH JOBS. Each screen gets a visible heading,
   * and the section is named BY that heading through `aria-labelledby` — which makes
   * it a region and gives the focus move something to announce. A separate invisible
   * label would have been a second copy of the same sentence, free to drift.
   *
   * ⚠️ AND THE SECOND FINDING IS A DIFFERENT SHAPE OF THE SAME PROBLEM. The three
   * pairing steps advance while the screen does NOT change, so `only()` never runs
   * for them and there is nothing to focus. Measured: the list went from "waiting for
   * your friend to open it" to "finishing" — the friend had arrived — and a person
   * waiting was told nothing at all until the six digits appeared.
   */
  const html = read("../app/index.html");
  const app = code("../app/app.js");
  const css = read("../app/app.css");

  // ── the seven screens that had no heading ──────────────────────────────────
  const NEEDED = ["gate", "keep", "how", "setup", "write", "confirm", "enter", "progress", "verify"];
  for (const id of NEEDED) {
    check(
      `#${id} has a heading of its own`,
      new RegExp(`<h2 id="${id}-title">`).test(html),
      "a screen with no heading is a screen nobody can jump to"
    );
  }

  /**
   * ⭐⭐⭐ THE RULE, NOT THE LIST. Every `<section>` that contains a heading must be
   * named by one — written as a sweep over the document rather than as seven ids,
   * because the failure this guards against is a screen somebody adds LATER. That is
   * `RERENDER`'s standing lesson in this codebase: a table of ids is a table with a
   * row missing.
   *
   * ⚠️⚠️ AND THE SWEEP HAD THE SAME HOLE IT WAS WRITTEN TO CLOSE — `[a-z]+` MATCHES NO
   * ID WITH A HYPHEN IN IT. `#pin-set` shipped in September and this rule never saw it;
   * §7.5's two screens would have been the second and third. The count in the detail
   * below is what makes the omission visible rather than silent: a sweep that reports
   * "all named" over a set it cannot see is a green check about nothing.
   * ➡️ **A SWEEP IS ONLY WIDER THAN A LIST IF ITS PATTERN MATCHES EVERY MEMBER.**
   */
  const sections = [...html.matchAll(/<section id="([a-z-]+)"([^>]*)>/g)].map((m) => ({
    id: m[1],
    attrs: m[2],
  }));
  const headingIds = new Set([...html.matchAll(/<h2 id="([a-z-]+)"/g)].map((m) => m[1]));
  const bodies = new Map(
    [...html.matchAll(/<section id="([a-z-]+)"[^>]*>([\s\S]*?)<\/section>/g)].map((m) => [m[1], m[2]])
  );
  const withHeading = sections.filter((x) => /<h2 id="/.test(bodies.get(x.id) || ""));
  const unnamed = withHeading.filter((x) => !/aria-labelledby="/.test(x.attrs));
  check(
    "⭐⭐⭐ every screen that HAS a heading is named by one — swept, not listed",
    unnamed.length === 0,
    unnamed.map((x) => `#${x.id}`).join(" ") || `${withHeading.length} screens, all named`
  );

  const dangling = withHeading
    .map((x) => (x.attrs.match(/aria-labelledby="([a-z-]+)"/) || [])[1])
    .filter((t) => t && !headingIds.has(t));
  check(
    "⚠️ and every name points at a heading that exists — a label naming nothing is worse than none",
    dangling.length === 0,
    dangling.join(" ") || "all resolve"
  );

  // ⚠️ THE SWEEP MUST REACH THE SCREENS `app.js` ACTUALLY HAS. `SCREENS` is the list
  // `only()` switches between, and a screen missing from the sweep above is a screen
  // whose heading rule is unenforced — which is how `#pin-set` went a release without
  // one. This compares the two sets rather than trusting the pattern.
  const declared = (app.match(/const SCREENS = \[([\s\S]*?)\];/) || [])[1] || "";
  const named = [...declared.matchAll(/"([a-z-]+)"/g)].map((m) => m[1]);
  const missed = named.filter((id) => !sections.some((x) => x.id === id));
  check(
    "⭐⭐ and the sweep reaches every screen `only()` can show",
    missed.length === 0,
    missed.join(" ") || `${named.length} screens, all swept`
  );

  // ── the headings are copy, in both languages, not markup ───────────────────
  for (const [id, path] of [
    ["gate-title", "copy.start.title"],
    ["keep-title", "copy.keep.title"],
    ["how-title", "copy.product.title"],
    ["setup-title", "copy.phrase.chooseTitle"],
    ["write-title", "copy.phrase.writeTitle"],
    ["confirm-title", "copy.phrase.confirmTitle"],
    ["enter-title", "copy.unlock.title"],
    ["progress-title", "copy.pairing.title"],
    ["verify-title", "copy.verification.title"],
  ]) {
    check(
      `#${id} is written from ${path}`,
      new RegExp(`text\\("${id}", ${path.replace(/\./g, "\\.")}\\)`).test(app),
      "a heading hard-coded in the markup is a sentence the Finnish build cannot reach"
    );
  }
  check(
    "⚠️ and the markup ships them EMPTY, so an unwired heading is visibly missing",
    NEEDED.every((id) => new RegExp(`<h2 id="${id}-title"></h2>`).test(html)),
    "text in the markup would paint over a copy path that had stopped being called"
  );

  // ── the steps announce themselves ──────────────────────────────────────────
  check(
    "⭐⭐ the pairing steps have somewhere to be announced from",
    /<p id="step-say" class="offscreen" role="status"><\/p>/.test(html),
    "the list's own text never changes, so a live region on the list would say nothing"
  );
  check(
    '⚠️ it is `status`, not `alert` — progress does not interrupt a sentence',
    !/id="step-say"[^>]*role="alert"/.test(html),
    "D-185 drew the same line for notices"
  );
  check(
    "⚠️⚠️ it is hidden in the way that KEEPS it in the accessibility tree",
    /\.offscreen \{[\s\S]*?position: absolute;[\s\S]*?clip-path: inset\(50%\);/.test(css),
    "`display: none` and `visibility: hidden` both remove it from the tree — silent"
  );
  check(
    "⛔ and it is NOT hidden with the class that would silence it",
    !/<p id="step-say"[^>]*class="[^"]*\bhidden\b/.test(html),
    "`.hidden` is `display: none !important` — the one thing this element may not be"
  );

  check(
    "⭐ a step is announced when it changes",
    /if \(at >= 0 && active !== saidStep\) \{\s*saidStep = active;\s*text\("step-say", active\);/.test(app),
    "the announcement IS the text change; nothing else on this screen makes one"
  );
  check(
    "⚠️ and NOT re-announced when nothing moved — a status region speaks on every write",
    /let saidStep = null;/.test(app) && /active !== saidStep/.test(app),
    "`markStep` runs on ordinary event traffic, often with the step already current"
  );
  check(
    "⚠️⚠️ the FIRST step is not announced — the screen is arriving and already reads it",
    /saidStep = active;\s*text\("step-say", ""\);\s*markStep\(active\);/.test(app),
    "saying it over the top of the screen a person is being read is noise, not progress"
  );
  check(
    "⛔ and a step the list does not contain is never spoken",
    /const at = steps\.indexOf\(active\);/.test(app) && /at >= 0 &&/.test(app),
    "`steps` holds rendered strings, so a miss returns -1 — see `RERENDER.progress`"
  );

  // ⚠️⚠️ THE CANARY. Every check above is a pattern over source text, and a pattern
  // that stops matching passes silently forever. Each is shown refusing its opposite.
  check(
    "⚠️⚠️ and the patterns still refuse the shapes they exist to refuse",
    !/<p id="step-say" class="offscreen" role="status"><\/p>/.test('<p id="step-say"></p>') &&
      /<p id="step-say"[^>]*class="[^"]*\bhidden\b/.test('<p id="step-say" class="offscreen hidden">') &&
      !/\.offscreen \{[\s\S]*?clip-path: inset\(50%\);/.test(".offscreen { display: none; }"),
    "a bare status line, a silenced one, and a `display: none` one are all caught"
  );
}

// ═════════════════════════════════ §7.5 — opening this device without the KEY

section("§7.5 — the rules that live in the app rather than in the wrapper");

{
  const app = code("../app/app.js");
  const html = read("../app/index.html");
  const passkey = read("../src/flow/passkey.js");
  const db = code("../src/storage/db.js");

  /**
   * ⛔⛔ §7.8: THE ORDINARY ENDING CLEARS DEVICE UNLOCK STATE, AND IT CANNOT DO IT THE
   * WAY IT CLEARS EVERYTHING ELSE. `endSession` decides which rows are this identity's by
   * OPENING them, and nothing in the `UNLOCK` store opens under `local_key` — that is why
   * it is a separate store. So the deletion is by name, and a change that dropped this
   * line would leave a wrapped `K_master` behind an ending that promised to remove it.
   */
  check(
    "⛔ the ordinary ending deletes §7.5's record by name",
    /vault\.unlock\.forget\(going\.recordScope\)/.test(app),
    "endSession cannot reach it — nothing in UNLOCK opens under local_key"
  );
  check(
    "⚠️ and `UNLOCK` is absent from the list the ending WALKS, for that reason",
    /ENDING_CLEARS = Object\.freeze\(\[CONVERSATION, MESSAGES\]\)/.test(db),
    "a store in that list is a store every row of which must open under local_key"
  );
  check(
    "⭐ while the thorough ending's reach is every store there is",
    /STORES = Object\.freeze\(\[CONVERSATION, MESSAGES, DURABLE, UNLOCK\]\)/.test(db)
  );

  /**
   * ⚠️⚠️ THE ONE COPY OF `K_master` OUTSIDE THE DERIVATION, AND EVERY EXIT MUST DESTROY
   * IT. §7.5 wraps `K_master`, the offer is made after the unlock has finished, and
   * `flow/roster.js` zeroes the original — so a copy is taken and its whole safety is
   * that the list of routes away from the offer is complete.
   */
  const forgets = (app.match(/forgetEnrolMaster\(\)/g) || []).length;
  check(
    "⛔ §4.3's lock destroys the enrolment copy of K_master with the derived set",
    /forgetEnrolMaster\(\);\s*\n\s*endings\.overwriteKeys\(locked\.keys\)/.test(app),
    "a lock that dropped five keys and left this one would be a lock that changed nothing"
  );
  check(
    "⚠️ and it is forgotten on every other way out of the offer as well",
    forgets >= 5,
    `${forgets} call sites — unlock, decline, accept, the list, the lock`
  );

  /**
   * ⛔⛔ §7.5.2: THE TWO COSTS ARE TWO SENTENCES AND THE DISCLOSURE IS FIVE PARAGRAPHS.
   * A person may accept being observed by their platform account provider and refuse
   * handing that account control of the unlock; folding them together takes the choice
   * away rather than shortening it. This pins the screen to the copy, both directions.
   */
  for (const [id, path] of [
    ["quick-offer-lead", "copy.quick.offerLead"],
    ["quick-offer-seen", "copy.quick.offerSeen"],
    ["quick-offer-held", "copy.quick.offerHeld"],
    ["quick-offer-keeps", "copy.quick.offerKeeps"],
    ["quick-offer-here", "copy.quick.offerHere"],
  ]) {
    check(
      `#${id} is written from ${path}`,
      new RegExp(`text\\("${id}", ${path.replace(/\./g, "\\.")}\\)`).test(app) &&
        new RegExp(`id="${id}"`).test(html),
      "§7.5.2's disclosure may not lose a paragraph to a tidying pass"
    );
  }
  check(
    "⛔ and the permanence is said again where somebody tries to undo it",
    /text\("quick-off-keeps", copy\.quick\.offKeeps\)/.test(app),
    "turning it off deletes haamu's record and not the passkey — §7.5.1 has no delete call"
  );

  /**
   * ⭐⭐ D-163 — EVERY REFUSAL `flow/passkey.js` CAN RETURN HAS ITS OWN SENTENCE. A
   * reason added to the wrapper and not to the screen would fall through to a default and
   * tell somebody the wrong thing about their own device.
   */
  const reasons = [...passkey.matchAll(/^export const ([A-Z_]+) = "(?:no_api|declined|no_prf|not_platform|not_verified|no_record|failed)";/gm)].map(
    (m) => m[1]
  );
  const unsaid = reasons.filter((r) => r !== "FAILED" && !app.includes(`passkeyFlow.${r}`));
  equal("⭐⭐ every refusal the wrapper can return has a sentence on a screen", unsaid.join(", "), "");
  check("⚠️ and there were refusals to check", reasons.length >= 6, `${reasons.length} reasons`);

  /**
   * ⚠️⚠️ A CONTROL PAINTED FROM AN AWAIT MUST BE HIDDEN BEFORE THE AWAIT. Found by a
   * browser probe on 2026-09-12: after the record was deleted, the KEY screen went on
   * offering the shortcut until the store read landed, and pressing it in that window is
   * a refusal the person did nothing to cause.
   */
  check(
    "⛔ the shortcut is hidden before the store is read, not after",
    /async function paintQuickEntry\(\)[\s\S]{0,900}?show\("quick-row", false\);[\s\S]{0,200}?await unlockRecordsHere\(\)/.test(app),
    "the state it would otherwise keep is the state where the record has just gone"
  );

  // ⚠️ §7.6 has no `K_master` and no `roster_id`, so there is nothing to wrap and no row
  // to name. A mode whose promise is that it leaves nothing behind may not be offered a
  // feature that writes a permanent entry to somebody's platform account.
  check(
    "⛔ Ghost mode is never offered §7.5",
    /async function quickOfferDue\(\) \{\s*if \(isGhost\(\)/.test(app) &&
      /const possible = !isGhost\(\) && passkeyFlow\.available\(\)/.test(app),
    "§7.6 leaves nothing behind; a listed passkey is something left behind"
  );

  // ⚠️⚠️ THE CANARY. Every check above is a pattern over source text, and a pattern that
  // stops matching passes silently forever.
  check(
    "⚠️⚠️ and the patterns still refuse the shapes they exist to refuse",
    !/vault\.unlock\.forget\(going\.recordScope\)/.test("await going.vault.endSession(prepared);") &&
      !/show\("quick-row", false\);[\s\S]{0,200}?await unlockRecordsHere\(\)/.test(
        'async function paintQuickEntry() { quickEntries = await unlockRecordsHere(); show("quick-row", true); }'
      ),
    "an ending that only calls endSession, and a paint that hides after the await"
  );
}

// ═══════════════════ §7.5.3 / D-200 — §4.3's second tier has two right answers

/**
 * ⭐⭐⭐⭐ THE FAULT THESE GUARD AGAINST WAS ARITHMETIC BETWEEN TWO CONSTANTS AND NOT A
 * PATH THROUGH THE APP. `COVER_BLUR_MS` is 5 minutes and `BLUR_MS` is 24 hours, so the
 * cover is raised roughly 288 times for every lock — and §7.5's shortcut was built only
 * on the lock's screen. Every suite was green and every probe walked the path it was
 * written for. **A feature placed on the rarer of two gates is a feature nobody has.**
 */
{
  const app = code("../app/app.js");
  const html = read("../app/index.html");
  // ⚠️ `code` and not `read`: the sentences below are quoted in the comments that explain
  // them, and a negative check against the raw file would find its own explanation.
  const copySrc = code("../src/ui/copy.js");
  const ghostSrc = code("../src/flow/ghost.js");

  section("§7.5.3 / D-200 — either secret lifts the cover, and neither may be missing");

  /**
   * ⛔⛔ PROTOCOL §7.5.3 RULE 1, AND IT IS THE ONE THAT MAKES EVERY OTHER RULE HERE SAFE.
   * A cover with no way to lift it is a lockout, which is why `coverDue` already fell
   * through to `lockNow` for a session with no PIN. The rule did not change; the number
   * of right answers did.
   */
  check(
    "⛔⛔ a cover is raised only where at least one secret can lift it",
    /function coverCanBeLifted\(\) \{\s*return Boolean\(session\?\.pinRecord\) \|\| Boolean\(session\?\.quickOn\);\s*\}/.test(app) &&
      /function coverDue\(reason\)[\s\S]{0,1400}?if \(coverCanBeLifted\(\)\) \{[\s\S]{0,120}?coverNow\(reason\)/.test(app),
    "and with neither, §4.3's LOCK is used instead — the existing fall-through"
  );

  // ⚠️ THE MANDATORY TIER IS STILL MANDATORY. What changed is that a §7.5 record answers
  // it too, so the demand is conditioned on NEITHER — which is what makes "remove my PIN"
  // a deletion rather than a new stored state.
  check(
    "⛔ the PIN is demanded only where there is no other answer either",
    /!session\.pinRecord && !session\.quickOn\) \{\s*await showPinSet\(openHome\);/.test(app),
    "§4.3's second tier asks a question, and it has two right answers"
  );

  /**
   * ⛔⛔⛔ RULE 4 — THE COVER PROVES THE PERSON AND NEVER OPENS THE WRAP. The derived set
   * is in memory while a cover is up, so there is nothing a key would buy; D-070's
   * licence for one brief copy of `K_master` is an argument about reach, and it buys
   * nothing at all on a screen with no use for the value.
   */
  const lift = app.slice(app.indexOf("async function liftCoverWithQuick"));
  const liftBody = lift.slice(0, lift.indexOf("\nasync function coverRefusal") + 1) || lift.slice(0, 2000);
  check(
    "⛔⛔⛔ lifting a cover never unwraps K_master",
    !/openMaster/.test(liftBody),
    "the cover drops no keys, so proof of the person is the whole requirement"
  );
  check(
    "⛔ and the PRF output is zeroed as soon as the ceremony returns",
    /got\.prfOut\.fill\(0\);/.test(liftBody),
    "§7.5: PRF output is never held beyond the step that needs it"
  );

  // ⛔ RULE 2: a credential enrolled for a DIFFERENT identity in this browser must not
  // lift this identity's cover. `quickEntryHere` scopes the request and this re-checks
  // the answer, because the day the list is built elsewhere is the day the first stops
  // being a guarantee.
  check(
    "⛔ the answering credential is checked against the covered session",
    /got\.scope !== session\.recordScope/.test(liftBody) &&
      /async function quickEntryHere\(\)[\s\S]{0,700}?session\.vault\.unlock\.read\(session\.recordScope\)/.test(app),
    "scoped to the session, not to the browser"
  );

  // ⛔ RULE 6: two secrets, two counters. A platform that declines a prompt has not made
  // a guess, and counting it would let a flaky authenticator drop the derived keys.
  check(
    "⛔ a refused ceremony does not count toward the PIN's five",
    !/pinWrong/.test(liftBody),
    "a decline is not a guess"
  );

  // ⚠️ RULE 5: the passphrase route stays on the cover in Kept mode, because a platform
  // can forget a credential — and then it is the only way out.
  check(
    "⚠️ the KEY route stays on the cover, and names what it is an alternative to",
    /show\("covered-key", !ghost\)/.test(app) &&
      /text\("covered-key", hasPin \? copy\.lock\.useKey : copy\.lock\.useKeyNoPin\)/.test(app),
    "a button offering an alternative to a PIN that does not exist names nothing"
  );

  /**
   * ⚠️⚠️ THREE STATES, THREE SENTENCES (D-163, and this is the third time in this app).
   * A ternary over two of them is an exhaustive match right up to the moment it silently
   * stops being one — which is exactly how `coverSaid` acquired its third reason.
   */
  check(
    "⚠️⚠️ the cover asks a different question in each of its three states",
    /copy\.pin\.coverAskBoth/.test(app) && /copy\.pin\.coverAskQuick/.test(app) && /copy\.pin\.coverAsk\b/.test(app),
    "a PIN, §7.5's check, or both — and each is a different instruction"
  );

  // ⚠️ The same rule the KEY screen's shortcut follows, in the one place it would be
  // easiest to forget: a control painted from an await must be hidden before it.
  check(
    "⛔ the cover's shortcut is hidden before the store is read, not after",
    /async function paintCoverQuick\(\)[\s\S]{0,400}?show\("covered-quick-row", false\);[\s\S]{0,300}?await quickEntryHere\(\)/.test(app),
    "a record deleted in another tab would otherwise leave the control standing"
  );

  /**
   * ⛔⛔ NOTHING MAY ASSIGN `className` TO AN ELEMENT `show()` ALSO TOUCHES, and the probe
   * sweep is what found it: `show()` adds and removes the `hidden` class, so an
   * assignment two lines later threw the visibility away and the cover with no PIN went
   * back to offering a button that would submit one.
   *
   * ⚠️⚠️ IT PINNED THE WORDING AND HAD TO BE REWRITTEN AS THE RULE — the exact failure
   * this suite has been caught by twice. It required the literal `toggle("secondary",
   * hasQuick)`, so the 2026-09-13 correction below turned a guard about `className` red
   * for a reason that had nothing to do with `className`.
   */
  check(
    "⛔⛔ the cover's weight is never ASSIGNED — `className =` would wipe `hidden`",
    !/\$\("(?:uncover|covered-quick)"\)\.className\s*=/.test(app),
    "assigning className destroys every class, including the one show() is using"
  );

  /**
   * ⭐⭐⭐⭐ **THE ACCENT BELONGS TO THE CONTROL THE FIELD ABOVE IT FEEDS** (2026-09-13).
   *
   * D-200 demoted the PIN's own button so that the shortcut would not have to be read
   * past — and left six PIN boxes over a screen whose only accented button ignored them.
   * Hannu typed his PIN, pressed the green button and got the passkey ceremony, then
   * asked whether the passkey is always demanded after the PIN *"to verify"*. It is not;
   * the screen had simply put the accent on the other answer.
   *
   * ⛔ So: the button that submits the boxes never gives up the accent, and the
   * alternative gives it up exactly when there are boxes for it to be an alternative to.
   */
  check(
    "⭐⭐ the cover's accent belongs to the button the PIN boxes feed",
    !/\$\("uncover"\)\.classList\.(?:add|toggle)\("secondary"/.test(app) &&
      /\$\("covered-quick"\)\.classList\.toggle\("secondary", hasPin\)/.test(app),
    "an input and its submit are one act; an accent anywhere else makes typing look ignored"
  );

  /**
   * ⚠️⚠️ THE SHORTCUT NAMES THE SECRET IT SAVES, AND THAT IS NOT THE SAME SECRET ON
   * EVERY SCREEN (2026-09-13). Hannu, on a laptop: *"'Open without typing' may be ok with
   * mobile when you have face or fingerprint detection, but on computers is funny because
   * you need to type the Google PIN for the PassKey."*
   *
   * ⛔ Two paint sites, one function — `coverNow` and `paintCopy` — for the same reason
   * every other pair in this section asks one function.
   */
  check(
    "⚠️⚠️ the cover's shortcut names the PIN, and the gate's names the KEY",
    /function coverQuickLabel\(\)\s*\{\s*return session\?\.pinRecord \? copy\.quick\.usePin : copy\.quick\.use;/.test(app) &&
      (app.match(/coverQuickLabel\(\)/g) ?? []).length === 3 &&
      !/text\("covered-quick", copy\.quick\./.test(app),
    "a label naming the KEY on a screen that never asks for one names the wrong secret"
  );
  check(
    "⚠️ and neither label says only 'without typing' any more",
    /use: "Open without typing my KEY"/.test(copySrc) &&
      /usePin: "Open without typing my PIN"/.test(copySrc) &&
      !/"Open without typing",/.test(copySrc) &&
      !/"(?:Set up|Stop) opening without typing",/.test(copySrc),
    "on a computer the gesture IS typing — what it saves is a named secret, always"
  );

  /**
   * ⭐⭐⭐⭐ §4.3's COVER LIVES IN THE HEAP AND §7.6's SESSION DOES NOT (2026-09-13).
   *
   * Hannu's Opera tab: *"was covered the entire night but was still open today and I did
   * not need to type any PIN."* `ARCHITECTURE.md` §4.3 says the thresholds govern only a
   * live page and treats that as costless because a reload costs the eight words — true
   * in Kept mode, false in the mode with no eight words. Reload, press Ghost, and the
   * conversation is back.
   *
   * ⛔ The cover goes up BEFORE the conversation is built, not over it: one rendered
   * frame of the conversation is the whole thing a cover exists to prevent.
   */
  check(
    "⭐⭐⭐⭐ a Ghost conversation this document did not open is covered before it is shown",
    /if \(!ghostReopenAsked && ghost\.resumed && session\.pinRecord\) \{[\s\S]{0,120}?coverNow\(lockFlow\.REOPENED, \{ from: "chat" \}\);[\s\S]{0,40}?return;/.test(app),
    "a reload was a free way past the PIN chosen for exactly the person who reloads"
  );
  check(
    "⛔ and it is asked once per document, not once per call",
    /let ghostReopenAsked = false;/.test(app) && /ghostReopenAsked = true;/.test(app),
    "continueGhost is reached at entry, after the PIN screen and from becameLeader"
  );
  check(
    "⛔ `resumed` is answered by the store, not remembered by the interface",
    /const resumed = Boolean\(id\);/.test(ghostSrc) && /\bresumed,/.test(ghostSrc),
    "only what survives the document can tell a reload from a first visit"
  );
  check(
    "⚠️ and the fourth cover reason has a sentence, like the other three",
    /\[lockFlow\.REOPENED\]: copy\.lock\.coveredReopened,/.test(app) &&
      /coveredReopened: "/.test(copySrc),
    "D-163: a reason with no sentence is a blank line where an explanation belongs"
  );

  /**
   * ⛔⛔ THE REMOVAL IS OFFERED ONLY WHERE THE OTHER ANSWER EXISTS, and it is re-checked
   * when the button is pressed — `#pin-off` is a screen, so time passes, and `RERENDER`
   * can repaint it after a language change.
   */
  check(
    "⛔⛔ removing the PIN is offered only while a §7.5 record exists",
    /function paintPinSetting\(\)[\s\S]{0,400}?Boolean\(session\?\.pinRecord\) && Boolean\(session\?\.quickOn\)/.test(app),
    "PROTOCOL §7.5.3 rule 1, enforced where the control is painted"
  );
  check(
    "⛔⛔ and the condition is re-checked at the press, not trusted from the paint",
    /\$\("pin-off-go"\)[\s\S]{0,600}?if \(!session\.quickOn\) \{[\s\S]{0,200}?return;[\s\S]{0,400}?durable\.delete\(pinRecordName/.test(app),
    "a screen is a window in which the state it was painted from can change"
  );

  /**
   * ⛔⛔ THE MANUAL COVER ASKS THE SAME QUESTION AS `coverDue`, AND A BROWSER PROBE IS
   * WHAT FOUND IT. The control that raises a cover on demand was conditioned on a PIN —
   * so removing the PIN removed the button, and the feature built to replace the PIN
   * took the manual cover away with it. **The condition was never "is there a PIN"; it
   * was "is there a way back", and those were one sentence while there was one answer.**
   */
  check(
    "⛔⛔ the cover-on-demand is offered wherever a cover can be lifted, not only where a PIN is",
    /function coverDue\(reason\)[\s\S]{0,1400}?if \(coverCanBeLifted\(\)\)/.test(app) &&
      /show\("menu-cover", COVERABLE\.has\(id\) && coverCanBeLifted\(\)/.test(app),
    "the watcher and the menu ask the same function, or one offers what the other will not raise"
  );

  /**
   * ⭐⭐ NO "DELIBERATELY NO PIN" STATE IS STORED, AND THAT IS THE POINT. It would be a
   * second copy of a fact already on disk, able to disagree with it — the same shape
   * §7.5.1 rejected when it declined to store a "PRF has worked here" boolean beside the
   * record whose existence already says so. Turning §7.5 off with no PIN therefore lands
   * on the PIN screen by `openHome`'s single line.
   */
  check(
    "⭐⭐ no separate 'no PIN' flag is stored anywhere",
    !/pinNone|noPinChosen|pinRemoved\s*=/.test(app),
    "the demand is conditioned on neither secret existing; that IS the state"
  );
  check(
    "⭐ so turning §7.5 off with no PIN asks for one, and says why",
    /\$\("quick-off-go"\)[\s\S]{0,900}?!isGhost\(\) && !session\.pinRecord\) \{\s*await showPinSet\(openHome, copy\.pin\.neededAgain\)/.test(app),
    "an act needs its consequence said out loud, or a working rule reads as a fault"
  );

  /**
   * ⚠️⚠️ THE OTHER HALF OF D-200: THE RELOAD LANDS ON THE GATE. `showGate()` is the last
   * line of the module, so a returning person met the pitch and a button reading "I
   * already have a KEY" before anything offered to skip the typing.
   */
  check(
    "⚠️⚠️ the gate offers the shortcut too, from the same read as the KEY screen",
    /function showGate\(\)[\s\S]{0,1500}?void paintQuickEntry\(\);/.test(app) &&
      /show\("gate-quick-row", quickEntries\.length > 0\)/.test(app),
    "one function, so the two rows cannot disagree about what there is to offer"
  );
  check(
    "⚠️ and both buttons are one act with one name, from one constant",
    /\$\("quick-go"\)\.addEventListener\("click", \(\) => void useQuickUnlock\(\)\)/.test(app) &&
      /\$\("gate-quick-go"\)\.addEventListener\("click", \(\) => void useQuickUnlock\(\)\)/.test(app),
    "D-191: two labels for the same button would be two things to learn"
  );

  // ⚠️ The three new controls exist in the document the app expects them in. Every
  // `$()` above would throw at load if one were renamed, but a check that says which
  // beats a stack trace at boot.
  for (const id of ["covered-quick", "covered-quick-row", "gate-quick-row", "gate-quick-go", "remove-pin", "pin-off", "pin-set-why"])
    check(`   #${id} is in the document`, new RegExp(`id="${id}"`).test(html));

  // ⚠️⚠️ THE CANARY, for the same reason as the one above: a pattern that stops matching
  // passes silently forever.
  check(
    "⚠️⚠️ and these patterns still refuse the shapes they exist to refuse",
    !/if \(coverCanBeLifted\(\)\)/.test("function coverDue(reason) { if (session?.pinRecord) coverNow(reason); }") &&
      !/got\.prfOut\.fill\(0\);/.test("const master = await passkeyFlow.openMaster(got.prfOut, entry.blob);") &&
      /openMaster/.test("const master = await passkeyFlow.openMaster(got.prfOut, entry.blob, entry.scope);"),
    "the one-answer cover, and a lift that unwraps"
  );
}

// ═══════════════════ §7.4 / D-202 — the regeneration cap outlived the setup it counted

/**
 * ⭐⭐⭐⭐ THE FAULT WAS A COUNTER WHOSE LIFETIME NOBODY HAD NAMED. §7.4 caps regeneration
 * at "60 candidates in the life of ONE SETUP"; `lpm.candidate-sets` counted the life of
 * the BROWSER, because nothing ever ended a setup. Entering the KEY-choosing screen
 * spends a set, so the tenth visit ever — not the tenth re-roll — armed it, and from
 * then on that browser could never make a KEY again.
 *
 * ⭐⭐⭐⭐ AND WHAT MADE IT UNREPORTABLE WAS THE REFUSAL, NOT THE COUNTER. `newCandidateSet`
 * returned BEFORE `renderCandidates()`, so the screen kept the labels of three controls
 * that no longer did anything and never wrote the one sentence that would have said why.
 * Hannu met it in Opera, correctly read it as something surviving that should not have,
 * and reasonably guessed Ghost mode — which had nothing to do with it.
 *
 * ➡️ **A REFUSAL THAT RETURNS BEFORE THE PAINT IS A REFUSAL NOBODY IS TOLD ABOUT.**
 */
{
  const app = code("../app/app.js");
  const html = read("../app/index.html");
  const fi = read("../src/ui/copy.fi.js");

  section("§7.4 / D-202 — the cap belongs to one setup, and says so when it is spent");

  const newSet = app.match(/function newCandidateSet\(\)\s*\{[\s\S]*?\n\}/)?.[0] ?? "";

  check(
    "⭐⭐⭐⭐ the cap still paints — a refusal that returns before the paint is never read",
    newSet !== "" && /return renderCandidates\(\);/.test(newSet) && !/\breturn;/.test(newSet),
    "newCandidateSet must reach renderCandidates on BOTH branches"
  );

  /**
   * ⛔⛔ §7.4's UNIT IS ONE SETUP, AND THIS IS THE LINE THAT ENDS ONE. It is inside the
   * `roster.create` callback deliberately: `withIdentity` swallows its own failures onto
   * the KEY screen, so a clear after the await would also spend the cap for a setup that
   * never happened.
   */
  check(
    "⛔⛔ a setup that finishes is the only thing that ends the cap's life",
    /const setupIsOver = \(\) => localStorage\.removeItem\(SETS_KEY\);/.test(app) &&
      /await s\.roster\.create\(\);\s*setupIsOver\(\);/.test(app),
    "the clear belongs beside roster.create(), inside the callback"
  );

  check(
    "⚠️ and NOT when the flow is merely left — §7.4 says the count survives a reload",
    (app.match(/\bsetupIsOver\(\);/g) ?? []).length === 1,
    "exactly one caller — abandoning the screen, going back, and reloading all keep the count"
  );

  /**
   * ⛔⛔⛔ THE OLD KEY IS RETIRED, NOT REUSED, AND THAT IS THE WHOLE MIGRATION. It held a
   * different quantity. Reading it under the new meaning would leave every browser that
   * is already at the cap bricked for ever, because the only thing that clears the new
   * counter is a setup that finishes — the one act those browsers cannot perform.
   */
  check(
    "⛔⛔⛔ the browser-lifetime counter is retired and never read again",
    /const SETS_KEY = "lpm\.setup-sets";/.test(app) &&
      /localStorage\.removeItem\("lpm\.candidate-sets"\)/.test(app) &&
      !/getItem\("lpm\.candidate-sets"\)/.test(app),
    "a new name for a new quantity, and the old value removed"
  );

  check(
    "⚠️ and the retirement is guarded, like theme-boot and lang-boot — a throw here is a dead app",
    /try \{\s*localStorage\.removeItem\("lpm\.candidate-sets"\);\s*\} catch/.test(app),
    "module-load storage access must not be able to kill the document"
  );

  /**
   * ⭐⭐⭐⭐ THE TWO CAP STATES ARE NOT ONE STATE. At the cap WITH candidates on the screen
   * there is still a choice and `capReached` is true. At the cap with NONE — a reload,
   * because §7.4 requires the COUNT to survive one and the candidates must not, since
   * persisting them would write a KEY to the disk in clear — every control is dead and
   * `capReached` opens *"Pick one of these"* at an empty box.
   */
  check(
    "⭐⭐⭐⭐ the empty cap is told apart from the full one, by what is on the screen",
    /const stuck = candidates\.length === 0;/.test(app) &&
      /show\("cap-gone-row", stuck\);/.test(app) &&
      /show\("setup-actions", !stuck\);/.test(app) &&
      /show\("setup-foot", !stuck\);/.test(app),
    "the state is read from the candidates, not remembered in a flag"
  );

  check(
    "⚠️⚠️ and the chooser cannot choose what is not there — disabled AND guarded",
    /\$\("chosen"\)\.disabled = stuck;/.test(app) &&
      /chosenPhrase = candidates\[Number\(picked\?\.value \?\? 0\)\];\s*if \(!chosenPhrase\) return;/.test(app),
    "hidden is not disabled: a hidden control is still reachable by keyboard"
  );

  // §7.4: "the same cap applies" to the 10-word phrase. It stayed pressable and inert.
  check(
    "⚠️ the escape hatch closes with the cap it escapes, and looks closed",
    /\$\("longer"\)\.disabled = left <= 0;/.test(app),
    "§7.4 — the same cap applies to the longer KEY"
  );

  /**
   * ⚠️⚠️ THE ONLY CLEARING IN THIS CLIENT THAT RUNS WITH NO IDENTITY OPEN, which is why it
   * cannot go through `endHere`: §7.8's six steps end a SESSION, and there is none. What
   * is left is step 5's navigation, which was always the part doing the work.
   *
   * ⭐ `ending.confirm` is deliberately NOT shown with it — that warning is about losing
   * YOUR messages, and this person has none. A warning naming a loss that cannot happen
   * is how a real warning stops being read.
   */
  const capOut = app.match(/\$\("cap-gone-go"\)\.addEventListener\([\s\S]*?\n\}\);/)?.[0] ?? "";
  check(
    "⚠️⚠️ the way out asks first, in the words of the loss it actually causes",
    /if \(!confirm\(copy\.ending\.thoroughConfirm\)\) return;/.test(capOut) &&
      !/copy\.ending\.confirm\b/.test(capOut),
    "§7.3.2 rule 4 — Clear-Site-Data takes another KEY's records and the rollback mark"
  );

  check(
    "⛔ and it leaves by §7.8 step 5's route — `replace`, never `assign`, never a link",
    /location\.replace\(endings\.ENDED_PATH_THOROUGH\);/.test(capOut) &&
      !/location\.assign|<a /.test(capOut),
    "§7.8 step 5"
  );

  /**
   * ⭐⭐ D-201 HOLDING ON A THIRD SCREEN. §7.5's shortcut was a line of underlined text
   * here while it was a full button on the front page and on the cover — Hannu could not
   * find it the day after it shipped. It is a button now, and it is SECONDARY, because
   * the accent belongs to the control the field above it feeds and `#phrase-in` feeds
   * `#unlock`. An accent here is exactly the fault he reported from the cover.
   */
  check(
    "⭐⭐ the KEY screen's shortcut is a button, like the same act on the other two screens",
    /<div class="choices hidden" id="quick-row">/.test(html) &&
      /<button id="quick-go" class="secondary"><\/button>/.test(html),
    "one act, one shape"
  );

  check(
    "⛔⛔ and it is never the accented one — the KEY field above it feeds Open",
    !/id="quick-go"[^>]*class="[^"]*\bchoice\b/.test(html) && /<button id="unlock"><\/button>/.test(html),
    "D-201 — the accent belongs to the control the field above it feeds"
  );

  for (const id of ["cap-gone-row", "cap-gone", "cap-gone-go", "setup-actions", "setup-foot", "quick-row", "quick-go"])
    check(`   #${id} is in the document`, new RegExp(`id="${id}"`).test(html));

  check(
    "⚠️ both new sentences reach a Finnish reader too",
    /"phrase\.capGone":/.test(fi) && /"phrase\.capGoneControl":/.test(fi),
    "D-154"
  );

  // ⚠️⚠️ THE CANARY — a pattern that stops matching passes silently for ever.
  check(
    "⚠️⚠️ and these patterns still refuse the shapes they exist to refuse",
    /\breturn;/.test("function newCandidateSet() { if (spent) return; useASet(); }") &&
      /getItem\("lpm\.candidate-sets"\)/.test('const n = localStorage.getItem("lpm.candidate-sets");') &&
      !/const stuck = candidates\.length === 0;/.test("let stuck = false;"),
    "the bare return, the old key read back, and a remembered flag"
  );
}

done();
