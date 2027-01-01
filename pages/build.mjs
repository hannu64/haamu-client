/* Writes the pages that search engines and link previews read without running the app:
 *
 *   app/how.html, app/how.fi.html   "How haamu works", from `how.mjs`
 *   app/fi.html                     `app/index.html` with a Finnish head. The server gives it
 *                                   at /fi; the app in it is the same, line for line.
 *   app/<file>.html, <file>.fi.html the pages for people who search, from `topics.mjs`
 *   app/sitemap.xml                 every address
 *
 * Run `node pages/build.mjs`, then `./stamp.sh`. `test/pages.mjs` fails while a written
 * file differs from what this would write, so a forgotten run cannot be shipped.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as copy from "../src/ui/copy.js";
import { FI } from "../src/ui/copy.fi.js";
import { PHRASE_WORDS } from "../src/protocol/passphrase.js";
import { how } from "./how.mjs";
import { topics } from "./topics.mjs";

const app = fileURLToPath(new URL("../app/", import.meta.url));
export const SITE = "https://haamu.app";
/** The address of every page in both languages. */
export const PAGES = {
  front: { en: "/", fi: "/fi" },
  how: { en: "/how", fi: "/fi/how" },
  ...Object.fromEntries(topics.map((t) => [t.id, t.at])),
};
/** The heading of every page that is read and not used, for the links between them. */
const heading = (page, lang) => (page === "how" ? how : topics.find((t) => t.id === page))[lang].title;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rich = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[(.+?)\]\((https:[^)\s]+)\)/g, '<a href="$2">$1</a>');

/** Everything in `<head>` that names the page, for a search engine and for a link preview. */
function naming(at, lang, title, description) {
  const url = (l) => SITE + at[l];
  return `<title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${url(lang)}" />
    <link rel="alternate" hreflang="en" href="${url("en")}" />
    <link rel="alternate" hreflang="fi" href="${url("fi")}" />
    <link rel="alternate" hreflang="x-default" href="${url("en")}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="haamu" />
    <meta property="og:url" content="${url(lang)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${SITE}/app/preview.png" />
    <link rel="icon" type="image/png" sizes="192x192" href="/app/icon.png" />
    <link rel="apple-touch-icon" href="/app/icon.png" />`;
}

const GHOST = `<svg class="ghostart" viewBox="0 0 132 96" aria-hidden="true" focusable="false">
        <path class="sheet" d="M6 90V42a30 30 0 0 1 60 0v48l-10-8-10 8-10-8-10 8-10-8z" />
        <ellipse class="ink" cx="28" cy="42" rx="3.6" ry="5" />
        <ellipse class="ink" cx="46" cy="42" rx="3.6" ry="5" />
        <path class="smile" d="M30 55q7 6 14 0" />
        <path class="bubble" d="M84 8h34a10 10 0 0 1 10 10v14a10 10 0 0 1-10 10H88l-12 9 1-14a10 10 0 0 1-3-7V18A10 10 0 0 1 84 8z" />
        <circle class="dot" cx="90" cy="25" r="3.4" />
        <circle class="dot" cx="101" cy="25" r="3.4" />
        <circle class="dot" cx="112" cy="25" r="3.4" />
      </svg>`;

/** D-204: the first and the eighth word, and six stars for each word between them. */
const EXAMPLE = ["apple", ...Array(PHRASE_WORDS - 2).fill("******"), "river"].join(" ");

const p = (s, cls = "") => `<p${cls && ` class="${cls}"`}>${rich(s)}</p>`;
const items = (tag, list) => `<${tag}>\n        ${list.map((s) => `<li>${s}</li>`).join("\n        ")}\n      </${tag}>`;
const linkTo = (page, lang) => `<a href="${PAGES[page][lang]}">${esc(heading(page, lang))}</a>`;

/** The frame that these pages share: the bar, the ghost, the heading, the button and the other pages. */
function readPage(page, lang, { title, description, lead }, body, source) {
  const t = how[lang];
  const other = lang === "en" ? "fi" : "en";
  const start = PAGES.front[lang];
  const button = `<p><a class="go" href="${start}">${esc(t.go)}</a></p>`;
  const rest = Object.keys(PAGES).filter((x) => x !== "front" && x !== page);
  return `<!doctype html>
<!-- GENERATED FILE: do not edit by hand. The sentences are in client/pages/${source}. -->
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="referrer" content="no-referrer" />
    ${naming(PAGES[page], lang, title, description)}
    <link rel="stylesheet" href="/app/page.css" />
    <script src="/app/theme-boot.js"></script>
  </head>
  <body>
    <header>
      <a class="wordmark" href="${start}">${copy.product.name}</a>
      ${t.gloss ? `<span class="gloss">${esc(t.gloss)}</span>` : ""}
      <a class="lang" href="${PAGES[page][other]}" hreflang="${other}" lang="${other}">${t.other}</a>
    </header>
    <main>
      ${GHOST}
      <h1>${esc(title)}</h1>
      ${p(lead, "lead")}
      ${button}

      ${body}

      <h2>${esc(t.more)}</h2>
      ${items("ul", rest.map((x) => linkTo(x, lang)))}

      ${button}
    </main>
    <footer>${p(t.maker)}</footer>
  </body>
</html>
`;
}

function howPage(lang) {
  const t = how[lang];
  return readPage("how", lang, t, `<h2>${esc(t.steps.title)}</h2>
      ${items("ol", t.steps.list.map(rich))}
      ${p(t.steps.after)}

      <h2>${esc(t.keep.title)}</h2>
      <section class="card">
        <h3>${esc(t.keep.browser.title)}</h3>
        ${p(t.keep.browser.body)}
      </section>
      <section class="card">
        <h3>${esc(t.keep.key.title)}</h3>
        ${p(t.keep.key.body)}
        ${p(t.keep.key.example)}
        <p class="key">${EXAMPLE}</p>
        ${p(t.keep.key.warn)}
      </section>
      <section class="card">
        <h3>${esc(t.keep.tab.title)}</h3>
        ${p(t.keep.tab.body)}
      </section>

      <h2>${esc(t.messages.title)}</h2>
      ${t.messages.body.map((s) => p(s)).join("\n      ")}

      <h2>${esc(t.without.title)}</h2>
      ${items("ul", t.without.list.map(rich))}
      ${p(t.without.after)}

      <h2>${esc(t.questions.title)}</h2>
      ${t.questions.list
        .map(({ q, a, more }) => {
          const answer = [...a.map((s) => p(s)), ...(more ? [`<p>${linkTo(more, lang)}</p>`] : [])];
          return `<details>\n        <summary>${esc(q)}</summary>\n        ${answer.join("\n        ")}\n      </details>`;
        })
        .join("\n      ")}`, "how.mjs");
}

function topicPage(topic, lang) {
  const t = topic[lang];
  const part = ({ h, ol, ul, p: ps = [] }) =>
    [`<h2>${esc(h)}</h2>`, ol && items("ol", ol.map(rich)), ul && items("ul", ul.map(rich)), ...ps.map((s) => p(s))].filter(Boolean).join("\n      ");
  return readPage(topic.id, lang, t, t.parts.map(part).join("\n\n      "), "topics.mjs");
}

/** Exactly one place, or the build stops: a head that was not replaced must never ship. */
function swap(html, from, to) {
  if (html.split(from).length !== 2) throw new Error(`app/index.html must hold this exactly once: ${from}`);
  return html.replace(from, () => to);
}

function finnishFront(index) {
  let html = swap(
    index,
    '<!doctype html>\n<html lang="en">',
    "<!doctype html>\n<!-- GENERATED FILE: do not edit by hand. It is index.html with a Finnish head. -->\n<html lang=\"fi\">"
  );
  html = swap(
    html,
    naming(PAGES.front, "en", copy.product.pageTitle, copy.product.pageDescription),
    naming(PAGES.front, "fi", FI["product.pageTitle"], FI["product.pageDescription"])
  );
  for (const [path, english] of Object.entries({
    "start.title": copy.start.title,
    "start.lead": copy.start.lead,
    "start.promise": copy.start.promise,
    "start.noScript": copy.start.noScript,
    "product.title": copy.product.title,
  }))
    html = swap(html, `>${english}</`, `>${FI[path]}</`);
  html = swap(html, `<a id="bar-home" href="${PAGES.front.en}">`, `<a id="bar-home" href="${PAGES.front.fi}">`);
  return html.replaceAll(`href="${PAGES.how.en}"`, `href="${PAGES.how.fi}"`);
}

const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${Object.values(PAGES)
  .flatMap((at) =>
    ["en", "fi"].map(
      (l) => `  <url>
    <loc>${SITE}${at[l]}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${SITE}${at.en}" />
    <xhtml:link rel="alternate" hreflang="fi" href="${SITE}${at.fi}" />
  </url>`
    )
  )
  .join("\n")}
</urlset>
`;

/** File name → what it must hold. */
export function build() {
  return {
    "how.html": howPage("en"),
    "how.fi.html": howPage("fi"),
    ...Object.fromEntries(topics.flatMap((t) => [[`${t.file}.html`, topicPage(t, "en")], [`${t.file}.fi.html`, topicPage(t, "fi")]])),
    "fi.html": finnishFront(readFileSync(app + "index.html", "utf8")),
    "sitemap.xml": sitemap(),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [name, text] of Object.entries(build())) writeFileSync(app + name, text);
}
