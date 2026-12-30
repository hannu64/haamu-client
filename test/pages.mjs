/* `/how`, `/fi/how`, the Finnish copy of the front page, the sitemap and robots.txt.
 *
 * The sentences are in `pages/how.mjs` and not in `ui/copy.js`, so the rules that the app's
 * sentences are held to are asked here again.
 */
import { existsSync, readFileSync } from "node:fs";
import { check, equal, section, done } from "./harness.mjs";
import { build, PAGES, SITE } from "../pages/build.mjs";
import { how } from "../pages/how.mjs";

const read = (name) => readFileSync(new URL(`../app/${name}`, import.meta.url), "utf8");
const written = build();

section("the written files are what `pages/build.mjs` writes");
for (const [name, text] of Object.entries(written)) check(`app/${name}  (fix: node pages/build.mjs, then ./stamp.sh)`, read(name) === text);

section("the Finnish front page is the app, line for line, below its head");
{
  const [en, fi] = [read("index.html"), read("fi.html")].map((h) => h.split("\n").filter((l) => !/^<html |GENERATED FILE/.test(l)));
  const differing = en.map((l, i) => [l, fi[i]]).filter(([a, b]) => a !== b);
  const noscript = read("index.html").match(/<noscript>[\s\S]*?<\/noscript>/)[0].split("\n");
  equal("as many lines", fi.length, en.length);
  check(
    "only the lines a reader without scripts needs in Finnish differ",
    differing.length === 13 && differing.every(([a]) => /<title>|name="description"|rel="canonical"|og:(url|title|description)|id="(go-how|bar-home)"/.test(a) || noscript.includes(a)),
    `${differing.length} lines`
  );
}

section("every page names itself, its other language and nothing else");
const FILES = { front: { en: "index.html", fi: "fi.html" }, how: { en: "how.html", fi: "how.fi.html" } };
const titles = [];
for (const [page, at] of Object.entries(PAGES)) {
  for (const lang of ["en", "fi"]) {
    const html = read(FILES[page][lang]);
    const one = (re) => [...html.matchAll(re)].map((m) => m[1]);
    const title = one(/<title>([^<]+)<\/title>/g);
    const description = one(/<meta name="description" content="([^"]+)"/g);
    titles.push(title[0]);
    equal(`${at[lang]} — language`, one(/<html lang="(\w+)"/g).join(), lang);
    equal(`${at[lang]} — canonical`, one(/rel="canonical" href="([^"]+)"/g).join(), SITE + at[lang]);
    equal(`${at[lang]} — both languages`, one(/hreflang="(?:en|fi)" href="(https[^"]+)"/g).join(), `${SITE}${at.en},${SITE}${at.fi}`);
    check(`${at[lang]} — a title of up to 60 characters`, title.length === 1 && title[0].length <= 60, `${title[0].length}: ${title[0]}`);
    check(`${at[lang]} — a description of up to 165`, description.length === 1 && description[0].length <= 165, `${description[0].length}`);
    check(`${at[lang]} — is in the sitemap`, read("sitemap.xml").includes(`<loc>${SITE}${at[lang]}</loc>`));
    for (const src of [...html.matchAll(/(?:href|src|content)="(?:https:\/\/haamu\.app)?(\/app\/[^"]+)"/g)].map((m) => m[1])) {
      if (!existsSync(new URL(`..${src}`, import.meta.url))) check(`${at[lang]} — ${src} exists`, false);
    }
  }
}
equal("no two pages share a title", new Set(titles).size, titles.length);
for (const lang of ["en", "fi"]) check(`/how ${lang} — the heading is the title`, read(FILES.how[lang]).includes(`<h1>${how[lang].title}</h1>`));
check("robots.txt names the sitemap and closes no page", /^Sitemap: https:\/\/haamu\.app\/sitemap\.xml$/m.test(read("robots.txt")) && !/^Disallow: \/$/m.test(read("robots.txt")));
check("the front page links to the page, so that it can be found", /<a id="go-how"[^>]* href="\/how">/.test(read("index.html")) && /<a id="go-how"[^>]* href="\/fi\/how">/.test(read("fi.html")));

section("the two languages say the same things");
const flat = (o, at = "") => (typeof o === "string" ? [[at, o]] : Object.entries(o).flatMap(([k, v]) => flat(v, at ? `${at}.${k}` : k)));
const en = new Map(flat(how.en));
const fi = new Map(flat(how.fi));
equal("the same sentences exist", [...fi.keys()].join(), [...en.keys()].join());
{
  // "1 day" and "24 h" are one constant, as in `test/copy-fi.mjs`.
  const numbers = (s) => [...s.replace(/\]\([^)]*\)/g, "]").replace(/\b1 day\b/g, "24 h").matchAll(/\d+/g)].map((m) => m[0]).sort().join();
  const off = [...en].filter(([k, v]) => numbers(v) !== numbers(fi.get(k) ?? "")).map(([k]) => k);
  equal("every number in the Finnish is the number in the English", off.join(), "");
  const marks = (s) => [(s.match(/\*\*/g) ?? []).length, (s.match(/\]\(/g) ?? []).length].join();
  equal("the same words are bold or linked", [...en].filter(([k, v]) => marks(v) !== marks(fi.get(k) ?? "")).map(([k]) => k).join(), "");
}

section("the claims the app may not make, these pages may not make either");
const all = [...en, ...fi].map(([k, v]) => [k, v]);
const never = (label, re) => equal(label, all.filter(([, v]) => re.test(v)).map(([k]) => k).join(), "");
never("no promise about deletion or strength", /guarantee|100 ?%|unbreakable|military|no trace|permanently|completely (deleted|erased)|taattu|takuu|murtamaton|pysyvästi|täysin poist/i);
never("nobody is called anonymous (§7.3.3)", /anonym|untraceable/i);
never("nobody logs in or out (D-168)", /\b(log|sign)(ged|ned)? ?(in|out)\b|kirjaudu|kirjautu/i);
never("KEY and AVAIN are in capitals (D-109)", /\bkeys?\b|\b(avain|avaimen|avaimesi|avaimella|avaimelle|avaimesta|avainta|avaimet)\b/);
check("the canary: the patterns still find what they were written for", /\bkeys?\b/.test("your key") && /kirjaudu/i.test("Kirjaudu sisään"));
for (const lang of ["en", "fi"]) {
  const html = read(FILES.how[lang]);
  // D-204: the first and the eighth word, and stars between.
  equal(`/how ${lang} — the example of a KEY shows two words of eight`, html.match(/<p class="key">([^<]+)</)?.[1].replace(/\*{6}/g, "*"), "apple * * * * * * river");
}

done();
