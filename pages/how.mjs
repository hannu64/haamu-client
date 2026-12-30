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

const SOURCE = "https://github.com/hannu64/haamu-client";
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
        `**Press “${start.go}”** and choose how you want to keep the chat: with a KEY, or in this tab only.`,
        "**Send the link to your friend** the way you normally talk to each other. The link works once, for " +
          `one person, and lasts ${linkDays} day.`,
        "**Go back to haamu.** The chat opens when your friend has opened the link and both of you have haamu " +
          "on the screen.",
      ],
      after:
        "Both of you then see the same six digits. Ask your friend, on the phone or face to face, which six " +
        "digits are on your friend's screen. If they are the same, the person in the chat is your friend.",
    },
    keep: {
      title: "Two ways to keep the chat",
      key: {
        title: "With a KEY",
        body:
          `A KEY is ${PHRASE_WORDS} words that haamu picks for you. Write them down and keep them somewhere ` +
          "safe: they open your chats again on any device. Old messages do not come back. We do not have " +
          "your KEY, and we cannot help you if you lose it.",
        example: "A KEY looks like this:",
        warn: "Do not show your KEY to anybody, and do not send it to anybody, not even to us.",
      },
      tab: {
        title: "In this tab only (Ghost mode)",
        body:
          "There is nothing to write down. The chat stays in one browser tab. If you close the tab, the chat " +
          "is usually lost. When you have finished, end the chat yourself: closing the tab does not erase it.",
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
            "The server sees that a mailbox with a generated number received an encrypted message of some size, " +
              "at some time. It does not see what you wrote, and it does not see a name, an email address or a " +
              "phone number.",
            "If you have a KEY, the server also keeps your chat list, so that your other devices can find it. " +
              "The list is encrypted, and only your KEY opens it.",
            "The server also sees the IP address of your device, as every website does. haamu does not write it " +
              "into its database or its logs.",
          ],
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
            "Yes, with the same KEY. Use one of them at a time, because each new message arrives on only one of " +
              "them. On the new device, open the chat once: before that, new messages cannot arrive there. Old " +
              "messages stay on the device where they arrived.",
          ],
        },
        {
          q: "What if somebody else picks up my phone?",
          a: [
            `haamu covers the screen when it has been in the background for ${min(COVER_BLUR_MS)} minutes, or ` +
              `without use for ${min(COVER_IDLE_MS)} minutes. Your PIN, or your device's own check, shows the ` +
              `chats again. After ${BLUR_MS / 3600000} hours without use, haamu locks the chats behind your KEY.`,
            "The front page also has a button that deletes all your chats. With your KEY it works on any device. " +
              "Your friends keep their own copies.",
          ],
        },
        {
          q: "I lost my KEY. Can you help?",
          a: [
            "No. We do not have your KEY, so we cannot bring your chats back. Make a new KEY and send your friend " +
              "a new link.",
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
        `**Paina ”${FI["start.go"]}”** ja valitse, miten haluat säilyttää keskustelun: AVAIMELLA vai vain tässä ` +
          "välilehdessä.",
        "**Lähetä linkki ystävällesi** samaa tietä kuin tavallisestikin juttelette. Linkki toimii kerran, " +
          "yhdelle henkilölle, ja on voimassa 24 h.",
        "**Palaa haamuun.** Keskustelu avautuu, kun ystäväsi on avannut linkin ja haamu on näytöllä teillä " +
          "molemmilla.",
      ],
      after:
        "Sen jälkeen näette molemmat samat kuusi numeroa. Kysy ystävältäsi puhelimessa tai kasvokkain, mitkä " +
        "kuusi numeroa hänen näytöllään on. Jos ne ovat samat, keskustelun toisessa päässä on ystäväsi.",
    },
    keep: {
      title: "Kaksi tapaa säilyttää keskustelu",
      key: {
        title: "AVAIMELLA",
        body:
          "AVAIN on 8 sanaa, jotka haamu arpoo sinulle. Kirjoita ne ylös ja säilytä ne turvallisessa paikassa: " +
          "niillä keskustelusi avautuvat uudelleen millä tahansa laitteella. Vanhat viestit eivät palaa. " +
          "Meillä ei ole AVAINTASI, emmekä voi auttaa sinua, jos hukkaat sen.",
        example: "AVAIN näyttää tältä:",
        warn: "Älä näytä AVAINTASI kenellekään äläkä lähetä sitä kenellekään, älä edes meille.",
      },
      tab: {
        title: "Vain tässä välilehdessä (Haamu-tila)",
        body:
          "Mitään ei tarvitse kirjoittaa ylös. Keskustelu pysyy yhdessä selaimen välilehdessä. Jos suljet " +
          "välilehden, keskustelu yleensä menetetään. Kun olet valmis, lopeta keskustelu itse: välilehden " +
          "sulkeminen ei pyyhi sitä pois.",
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
            "Palvelin näkee, että postilaatikko, jolla on luotu numero, sai jonkin kokoisen salatun viestin " +
              "jollain hetkellä. Se ei näe, mitä kirjoitit, eikä se näe nimeä, sähköpostiosoitetta tai " +
              "puhelinnumeroa.",
            "Jos sinulla on AVAIN, palvelin säilyttää myös keskustelulistasi, jotta muut laitteesi löytävät sen. " +
              "Lista on salattu, ja vain AVAIMESI avaa sen.",
            "Palvelin näkee myös laitteesi IP-osoitteen, kuten jokainen verkkosivusto. haamu ei kirjoita sitä " +
              "tietokantaansa eikä lokeihinsa.",
          ],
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
            "Kyllä, samalla AVAIMELLA. Käytä vain yhtä kerrallaan, koska jokainen uusi viesti saapuu vain toiseen " +
              "niistä. Avaa keskustelu uudella laitteella kerran: sitä ennen uudet viestit eivät voi saapua " +
              "sinne. Vanhat viestit jäävät sille laitteelle, jolle ne saapuivat.",
          ],
        },
        {
          q: "Mitä jos joku muu ottaa puhelimeni käteensä?",
          a: [
            "haamu peittää näytön, kun se on ollut taustalla 5 minuuttia tai käyttämättä 30 minuuttia. " +
              "PIN-numerosi tai laitteesi oma varmistus näyttää keskustelut uudelleen. Kun haamu on ollut " +
              "käyttämättä 24 tuntia, se lukitsee keskustelut AVAIMESI taakse.",
            "Etusivulla on myös painike, joka poistaa kaikki keskustelusi. AVAIMELLASI se toimii millä tahansa " +
              "laitteella. Ystävilläsi säilyvät heidän omat kopionsa.",
          ],
        },
        {
          q: "Hukkasin AVAIMENI. Voitteko auttaa?",
          a: [
            "Emme. Meillä ei ole AVAINTASI, joten emme voi tuoda keskustelujasi takaisin. Ota käyttöön uusi AVAIN " +
              "ja lähetä ystävällesi uusi linkki.",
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
    other: "In English",
    gloss: "",
    maker: "Suomessa tehnyt [Zumitomi Oy](https://zumitomi.fi/fi/)",
  },
};
