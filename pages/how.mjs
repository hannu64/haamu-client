/* The page "How haamu works", in both languages: every sentence of `app/how.html` and
 * `app/how.fi.html`. `build.mjs` beside this file writes the two pages from it.
 *
 * A page for people who have not opened haamu yet, and for search engines. The app has its
 * own shorter screen with the same name (`copy.product`, `#how`).
 *
 * Numbers in the English come from the constants. The Finnish types them out, and
 * `test/pages.mjs` compares the two, as `test/copy-fi.mjs` does for the app.
 *
 * Marks: **bold**, [text](address). An example of a KEY shows its first and eighth word
 * only (D-204).
 */
import { PHRASE_WORDS } from "../src/protocol/passphrase.js";
import { PAIRING_TTL_SECONDS } from "../src/protocol/pairing.js";
import { CODE_CHARS } from "../src/protocol/code.js";
import { MESSAGE_TTL_S } from "../src/storage/vault.js";
import { BLUR_MS, COVER_BLUR_MS, COVER_IDLE_MS } from "../src/flow/lock.js";
import { product, start } from "../src/ui/copy.js";
import { FI } from "../src/ui/copy.fi.js";

export const SOURCE = "https://github.com/hannu64/haamu-client";
const linkDays = PAIRING_TTL_SECONDS / 86400;
const hours = MESSAGE_TTL_S / 3600;
const min = (ms) => ms / 60000;

export const how = {
  en: {
    title: "How haamu works: a private chat without an account",
    description:
      "Send a friend a link and chat in the browser. No phone number, no email, nothing to install. " +
      "What the server sees, and what you can lose.",
    lead:
      "haamu is a private, encrypted chat for two people. You send a friend a link, and the chat opens in " +
      "the browser. haamu never asks for a phone number, an email address, a user name or a password, and " +
      "there is nothing to install.",
    go: start.go,
    steps: {
      title: "Start a chat in 3 steps",
      list: [
        `**Press “${start.go}”.** haamu makes a link for you.`,
        "**Send the link to your friend** the way you normally talk to each other. The link works once, for " +
          `one person, and lasts ${linkDays} day.`,
        "**Go back to haamu.** The chat opens when your friend has opened the link and both of you have haamu " +
          "on the screen.",
      ],
      after:
        "The chat then asks: “Is this really your friend?” Press “Compare”, and both of you see the same six digits. Ask your friend, on the phone or face to face, which six digits are on your friend's screen. If they are the same, the person in the chat is your friend.",
    },
    keep: {
      title: "How your chat is kept",
      browser: {
        title: "In your browser",
        body:
          "The chat stays in the browser where you started it or joined it. When you open haamu there again, you see your chats. Anybody who uses the same browser sees them too. If the browser's data is cleared, or if you used a private window, the chats are gone. Only your KEY brings them back.",
      },
      key: {
        title: "With a KEY",
        body:
          `When you have both written something, haamu offers you a KEY: ${PHRASE_WORDS} words that it has made for you. Write them down and keep them somewhere safe: they open your chats again on any device. Old messages do not come back. We do not have your KEY, and we cannot help you if you lose it.`,
        example: "A KEY looks like this:",
        warn: "Do not show your KEY to anybody, and do not send it to anybody, not even to us.",
      },
      tab: {
        title: "In this tab only (Ghost mode)",
        body:
          "Choose Ghost mode on a device that is not yours. There is nothing to write down. The chat stays in one browser tab. If you close the tab, the chat is usually lost. When you have finished, end the chat yourself: closing the tab does not erase it.",
      },
    },
    messages: {
      title: "What happens to the messages",
      body: [
        "Your device encrypts each message before it leaves, and only your friend's device can open it " +
          "(end-to-end encryption). The server carries messages that it cannot read.",
        "The server deletes a message as soon as your friend's device has collected it. On your device and on " +
          `your friend's device a message disappears after ${hours} hours, the next time haamu is opened there.`,
      ],
    },
    without: {
      title: "What haamu does not have",
      list: [
        "**No groups.** A chat is always between two people.",
        "**No pictures, files or calls.** Only text.",
        "**No notifications.** You see a new message when you open haamu.",
      ],
      after:
        "If you want these, our other messenger [privis.app](https://privis.app/) has them, also without a " +
        "phone number or an email address.",
    },
    questions: {
      title: "Questions",
      list: [
        {
          q: "What can the server see?",
          a: [
            "The server sees that an encrypted message arrived, when it arrived and how big it was. It cannot read " +
              "the message.",
          ],
          more: "encrypted",
        },
        {
          q: "What if somebody else opens my link first?",
          a: [
            "The link works once, so the chat would open for that person, and your friend would see that the " +
              "link has already been opened. This is why you compare the six digits. If your friend does not " +
              "have the same six digits, delete the chat and send a new link another way.",
          ],
        },
        {
          q: "What if my friend cannot open the link?",
          a: [
            `haamu can make a code of ${CODE_CHARS} characters instead of the link. Read it out on the phone or ` +
              "send it in a text message. The button is on the same page as the link.",
          ],
        },
        {
          q: "Can I use haamu on my phone and on my computer?",
          a: [
            "Yes, with the same KEY. Save your KEY on the first device, and press “Open with my KEY” on the other. Use one of them at a time, because each new message arrives on only one of them. On the new device, open the chat once: before that, new messages cannot arrive there. Old messages stay on the device where they arrived.",
          ],
        },
        {
          q: "What if somebody else picks up my phone?",
          a: [
            `Without a PIN, anybody who can use your browser sees your chats. When you have saved your KEY, you can choose a PIN. haamu then covers the screen when it has been in the background for ${min(COVER_BLUR_MS)} minutes, or without use for ${min(COVER_IDLE_MS)} minutes, and every time it is opened. Your PIN shows the chats again. A PIN hides the screen, but somebody who knows the browser well can bypass it.`,
            `If you opened your chats by typing your KEY, haamu asks for the KEY again after ${BLUR_MS / 3600000} hours without use.`,
            "The front page also has a button that deletes all your chats. With your KEY it works on any device. " +
              "Your friends keep their own copies.",
          ],
        },
        {
          q: "I lost my KEY. Can you help?",
          a: [
            "No. We do not have your KEY, and haamu shows it only until you have saved it. Your chats still open in the browser where you started them, but you cannot bring them to another device.",
          ],
        },
        { q: "What does haamu cost?", a: ["Nothing. Text messages will always be free. There are no ads and no trackers."] },
        {
          q: "Who makes haamu?",
          a: [
            `Zumitomi Oy in Finland. All the code that haamu runs in your browser is [public](${SOURCE}), so ` +
              "anybody can check it. The protocol has had outside reviews, but no professional security firm " +
              "has audited it.",
          ],
        },
      ],
    },
    more: "Read more",
    other: "Suomeksi",
    gloss: product.gloss,
    maker: "Made in Finland by [Zumitomi Oy](https://zumitomi.fi/)",
  },

  fi: {
    title: "Miten haamu toimii: yksityinen keskustelu ilman tiliä",
    description:
      "Lähetä ystävälle linkki ja juttele selaimessa. Ei puhelinnumeroa, ei sähköpostia, ei mitään " +
      "asennettavaa. Mitä palvelin näkee ja mitä voit menettää.",
    lead:
      "haamu on yksityinen, salattu keskustelu kahdelle ihmiselle. Lähetät ystävälle linkin, ja keskustelu " +
      "avautuu selaimessa. haamu ei koskaan kysy puhelinnumeroa, sähköpostiosoitetta, käyttäjätunnusta eikä " +
      "salasanaa, eikä mitään tarvitse asentaa.",
    go: FI["start.go"],
    steps: {
      title: "Aloita keskustelu 3 vaiheessa",
      list: [
        `**Paina ”${FI["start.go"]}”.** haamu tekee sinulle linkin.`,
        "**Lähetä linkki ystävällesi** samaa tietä kuin tavallisestikin juttelette. Linkki toimii kerran, " +
          "yhdelle henkilölle, ja on voimassa 24 h.",
        "**Palaa haamuun.** Keskustelu avautuu, kun ystäväsi on avannut linkin ja haamu on näytöllä teillä " +
          "molemmilla.",
      ],
      after:
        "Keskustelussa kysytään silloin: ”Onko tämä varmasti ystäväsi?” Paina ”Vertaile”, niin näette molemmat samat kuusi numeroa. Kysy ystävältäsi puhelimessa tai kasvokkain, mitkä kuusi numeroa hänen näytöllään on. Jos ne ovat samat, keskustelun toisessa päässä on ystäväsi.",
    },
    keep: {
      title: "Miten keskustelusi säilyy",
      browser: {
        title: "Selaimessasi",
        body:
          "Keskustelu säilyy siinä selaimessa, jossa aloitit sen tai liityit siihen. Kun avaat haamun siellä uudelleen, näet keskustelusi. Myös jokainen muu, joka käyttää samaa selainta, näkee ne. Jos selaimen tiedot tyhjennetään tai käytit yksityistä ikkunaa, keskustelut katoavat. Vain AVAIMESI tuo ne takaisin.",
      },
      key: {
        title: "AVAIMELLA",
        body:
          "Kun olette molemmat kirjoittaneet jotain, haamu tarjoaa sinulle AVAIMEN: 8 sanaa, jotka se on tehnyt sinulle. Kirjoita ne ylös ja säilytä ne turvallisessa paikassa: niillä keskustelusi avautuvat uudelleen millä tahansa laitteella. Vanhat viestit eivät palaa. Meillä ei ole AVAINTASI, emmekä voi auttaa sinua, jos hukkaat sen.",
        example: "AVAIN näyttää tältä:",
        warn: "Älä näytä AVAINTASI kenellekään äläkä lähetä sitä kenellekään, älä edes meille.",
      },
      tab: {
        title: "Vain tässä välilehdessä (Haamu-tila)",
        body:
          "Valitse Haamu-tila, jos laite ei ole sinun. Mitään ei tarvitse kirjoittaa ylös. Keskustelu pysyy yhdessä selaimen välilehdessä. Jos suljet välilehden, keskustelu yleensä menetetään. Kun olet valmis, lopeta keskustelu itse: välilehden sulkeminen ei pyyhi sitä pois.",
      },
    },
    messages: {
      title: "Mitä viesteille tapahtuu",
      body: [
        "Laitteesi salaa jokaisen viestin ennen kuin se lähtee, ja vain ystäväsi laite voi avata sen (päästä " +
          "päähän -salaus). Palvelin kuljettaa viestejä, joita se ei pysty lukemaan.",
        "Palvelin poistaa viestin heti, kun ystäväsi laite on hakenut sen. Sinun laitteeltasi ja ystäväsi " +
          "laitteelta viesti katoaa 24 tunnin kuluttua, seuraavan kerran kun haamu avataan siellä.",
      ],
    },
    without: {
      title: "Mitä haamussa ei ole",
      list: [
        "**Ei ryhmiä.** Keskustelussa on aina kaksi ihmistä.",
        "**Ei kuvia, tiedostoja eikä puheluita.** Vain tekstiä.",
        "**Ei ilmoituksia.** Näet uuden viestin, kun avaat haamun.",
      ],
      after:
        "Jos haluat nämä, ne ovat toisessa viestisovelluksessamme [privis.app](https://privis.app/fi/start.html). Sekään " +
        "ei kysy puhelinnumeroa eikä sähköpostiosoitetta.",
    },
    questions: {
      title: "Kysymyksiä",
      list: [
        {
          q: "Mitä palvelin näkee?",
          a: [
            "Palvelin näkee, että salattu viesti saapui, milloin se saapui ja kuinka suuri se oli. Se ei pysty " +
              "lukemaan viestiä.",
          ],
          more: "encrypted",
        },
        {
          q: "Mitä jos joku muu avaa linkkini ensin?",
          a: [
            "Linkki toimii kerran, joten keskustelu avautuisi sille henkilölle, ja ystäväsi näkisi, että linkki " +
              "on jo avattu. Siksi vertaatte kuutta numeroa. Jos ystävälläsi ei ole samoja kuutta numeroa, " +
              "poista keskustelu ja lähetä uusi linkki toista tietä.",
          ],
        },
        {
          q: "Mitä jos ystäväni ei pysty avaamaan linkkiä?",
          a: [
            "haamu voi tehdä linkin sijaan 16 merkin koodin. Lue se puhelimessa tai lähetä se tekstiviestillä. " +
              "Painike on samalla sivulla kuin linkki.",
          ],
        },
        {
          q: "Voinko käyttää haamua puhelimella ja tietokoneella?",
          a: [
            "Kyllä, samalla AVAIMELLA. Tallenna AVAIMESI ensimmäisellä laitteella ja paina toisella ”Avaa AVAIMELLANI”. Käytä vain yhtä kerrallaan, koska jokainen uusi viesti saapuu vain toiseen niistä. Avaa keskustelu uudella laitteella kerran: sitä ennen uudet viestit eivät voi saapua sinne. Vanhat viestit jäävät sille laitteelle, jolle ne saapuivat.",
          ],
        },
        {
          q: "Mitä jos joku muu ottaa puhelimeni käteensä?",
          a: [
            "Ilman PIN-numeroa jokainen, joka pääsee käyttämään selaintasi, näkee keskustelusi. Kun olet tallentanut AVAIMESI, voit valita PIN-numeron. Silloin haamu peittää näytön, kun se on ollut taustalla 5 minuuttia tai käyttämättä 30 minuuttia, ja aina kun se avataan. PIN-numerosi näyttää keskustelut uudelleen. PIN piilottaa näytön, mutta se, joka tuntee selaimen hyvin, pystyy ohittamaan sen.",
            "Jos avasit keskustelusi kirjoittamalla AVAIMESI, haamu kysyy AVAINTA uudelleen 24 tunnin käyttämättömyyden jälkeen.",
            "Etusivulla on myös painike, joka poistaa kaikki keskustelusi. AVAIMELLASI se toimii millä tahansa " +
              "laitteella. Ystävilläsi säilyvät heidän omat kopionsa.",
          ],
        },
        {
          q: "Hukkasin AVAIMENI. Voitteko auttaa?",
          a: [
            "Emme. Meillä ei ole AVAINTASI, ja haamu näyttää sen vain siihen asti, kun olet tallentanut sen. Keskustelusi aukeavat yhä siinä selaimessa, jossa aloitit ne, mutta et voi tuoda niitä toiselle laitteelle.",
          ],
        },
        { q: "Mitä haamu maksaa?", a: ["Ei mitään. Tekstiviestit pysyvät aina ilmaisina. Mainoksia ja seurantaa ei ole."] },
        {
          q: "Kuka haamun tekee?",
          a: [
            `Suomalainen Zumitomi Oy. Kaikki koodi, jonka haamu ajaa selaimessasi, on [julkista](${SOURCE}), joten ` +
              "kuka tahansa voi tarkistaa sen. Protokolla on käynyt läpi ulkopuolisia arvioita, mutta " +
              "ammattimainen tietoturvayritys ei ole auditoinut sitä.",
          ],
        },
      ],
    },
    more: "Lue lisää",
    other: "In English",
    gloss: "",
    maker: "Suomessa tehnyt [Zumitomi Oy](https://zumitomi.fi/fi/)",
  },
};
