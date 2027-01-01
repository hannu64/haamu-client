/* Three pages for people who search: encrypted chat, disappearing messages, chat by link.
 * Every sentence in both languages, as Hannu approved them on 30.12.2026. `build.mjs` beside
 * this file writes the pages; the rules of `how.mjs` hold here too, and so do its marks.
 *
 * Each page has search words of its own. There is none about "no phone number": privis.app
 * has that page, and two of our own sites would compete for the same search.
 */
import { EPOCH_SECONDS } from "../src/protocol/epoch.js";
import { PAIRING_TTL_SECONDS } from "../src/protocol/pairing.js";
import { MESSAGE_TTL_S } from "../src/storage/vault.js";
import { how, SOURCE } from "./how.mjs";

const hours = MESSAGE_TTL_S / 3600;
const linkDays = PAIRING_TTL_SECONDS / 86400;
/** A mailbox lives to the end of the epoch after its own (§5.4): one epoch at least, two at most. */
const days = EPOCH_SECONDS / 86400;

const serverSees = {
  en: [
    "The server sees that a mailbox with a generated number received an encrypted message of some size, " +
      "at some time. It does not see what you wrote, and it does not see a name, an email address or a " +
      "phone number.",
    "If you have saved your KEY, the server also keeps your chat list, so that your other devices can find it. The list is encrypted, and only your KEY opens it.",
    "The server also sees the IP address of your device, as every website does. haamu does not write it " +
      "into its database or its logs.",
  ],
  fi: [
    "Palvelin näkee, että postilaatikko, jolla on luotu numero, sai jonkin kokoisen salatun viestin " +
      "jollain hetkellä. Se ei näe, mitä kirjoitit, eikä se näe nimeä, sähköpostiosoitetta tai " +
      "puhelinnumeroa.",
    "Jos olet tallentanut AVAIMESI, palvelin säilyttää myös keskustelulistasi, jotta muut laitteesi löytävät sen. Lista on salattu, ja vain AVAIMESI avaa sen.",
    "Palvelin näkee myös laitteesi IP-osoitteen, kuten jokainen verkkosivusto. haamu ei kirjoita sitä " +
      "tietokantaansa eikä lokeihinsa.",
  ],
};

/** `file` is the name in `app/`: `<file>.html`, and `<file>.fi.html` in Finnish. */
export const topics = [
  {
    id: "encrypted", file: "encrypted-chat", at: { en: "/encrypted-chat", fi: "/fi/salattu-keskustelu" },
    en: {
      title: "Encrypted chat in the browser: what the server sees",
      description: "haamu encrypts every message on your device, and only your friend's device can open it. What the server sees, and what encryption cannot do.",
      lead: "haamu is an end-to-end encrypted chat that runs in the browser. Your device encrypts each message before it leaves, and only your friend's device can open it.",
      parts: [
        { h: "What the server sees", p: serverSees.en },
        { h: "How long the server keeps a message", p: [`The server deletes a message as soon as your friend's device has collected it. A message that nobody collects is deleted after ${days} to ${2 * days} days.`] },
        { h: "Is it really your friend?", p: ["Encryption keeps other people out of the chat. It does not tell you who opened the link.", "When the chat opens, both of you see the same six digits. Ask your friend, on the phone or face to face, which six digits are on your friend's screen. If they are the same, the person in the chat is your friend."] },
        { h: "What encryption cannot do", ul: [
          "**It does not protect an open screen.** Somebody who holds your unlocked phone sees what is on it.",
          "**It does not stop your friend.** Your friend can take a picture of the screen, or tell others what you wrote.",
          "**It does not hide that a message was sent.** The server sees when an encrypted message arrived and how big it was.",
          `**You trust the page that we send you.** haamu runs in the browser, so its code comes from our server each time you open it. All of that code is [public](${SOURCE}), so anybody can check it.`,
        ] },
        { h: "Has anybody checked haamu?", p: ["The protocol has had outside reviews, but no professional security firm has audited it."] },
      ],
    },
    fi: {
      title: "Salattu keskustelu selaimessa: mitä palvelin näkee",
      description: "haamu salaa jokaisen viestin laitteellasi, ja vain ystäväsi laite voi avata sen. Mitä palvelin näkee, ja mihin salaus ei pysty.",
      lead: "haamu on päästä päähän salattu keskustelu, joka toimii selaimessa. Laitteesi salaa jokaisen viestin ennen kuin se lähtee, ja vain ystäväsi laite voi avata sen.",
      parts: [
        { h: "Mitä palvelin näkee", p: serverSees.fi },
        { h: "Kuinka kauan palvelin säilyttää viestin", p: ["Palvelin poistaa viestin heti, kun ystäväsi laite on hakenut sen. Viesti, jota kukaan ei hae, poistetaan 7–14 päivän kuluttua."] },
        { h: "Onko se varmasti ystäväsi?", p: ["Salaus pitää muut poissa keskustelusta. Se ei kerro, kuka linkin avasi.", "Kun keskustelu avautuu, näette molemmat samat kuusi numeroa. Kysy ystävältäsi puhelimessa tai kasvokkain, mitkä kuusi numeroa hänen näytöllään on. Jos ne ovat samat, keskustelun toisessa päässä on ystäväsi."] },
        { h: "Mihin salaus ei pysty", ul: [
          "**Se ei suojaa avointa näyttöä.** Se, jolla on avattu puhelimesi kädessään, näkee, mitä näytöllä on.",
          "**Se ei estä ystävääsi.** Ystäväsi voi ottaa kuvan näytöstä tai kertoa muille, mitä kirjoitit.",
          "**Se ei piilota sitä, että viesti lähetettiin.** Palvelin näkee, milloin salattu viesti saapui ja kuinka suuri se oli.",
          `**Luotat sivuun, jonka lähetämme sinulle.** haamu toimii selaimessa, joten sen koodi tulee palvelimeltamme joka kerta, kun avaat sen. Kaikki se koodi on [julkista](${SOURCE}), joten kuka tahansa voi tarkistaa sen.`,
        ] },
        { h: "Onko joku tarkistanut haamun?", p: ["Protokolla on käynyt läpi ulkopuolisia arvioita, mutta ammattimainen tietoturvayritys ei ole auditoinut sitä."] },
      ],
    },
  },
  {
    id: "disappearing", file: "disappearing-messages", at: { en: "/disappearing-messages", fi: "/fi/katoavat-viestit" },
    en: {
      title: `Disappearing messages: a chat that empties in ${hours} hours`,
      description: `In haamu every message disappears after ${hours} hours, for you and for your friend. When it goes, where it was kept, and what a friend can still save.`,
      lead: `In haamu every message disappears after ${hours} hours. You do not have to turn anything on, and it cannot be turned off.`,
      parts: [
        { h: "When a message disappears", ul: [
          `**From the server:** as soon as your friend's device has collected it. A message that nobody collects is deleted after ${days} to ${2 * days} days.`,
          `**From your friend's device:** ${hours} hours after it arrived there, the next time haamu is opened.`,
          `**From your device:** ${hours} hours after you sent it, the next time haamu is opened.`,
        ] },
        { h: "What disappears and what stays", p: ["The messages disappear, but the chat stays in your browser: the two of you can go on writing. If you have saved your KEY, it brings your chats back on another device too.", "If you want the chat to go as well, delete it. haamu then tries once to tell your friend that you ended the chat."] },
        { h: "A chat in one tab (Ghost mode)", p: [how.en.keep.tab.body] },
        { h: "What disappearing messages cannot do", p: ["Your friend can copy a message, or take a picture of the screen, before the message disappears. Write only to somebody you trust.", "A browser can leave traces of a deleted message on the device. We cannot see or remove such traces."] },
        { h: "Delete everything at once", p: [how.en.questions.list[4].a[1]] },
      ],
    },
    fi: {
      title: "Katoavat viestit: keskustelu tyhjenee 24 tunnissa",
      description: "haamussa jokainen viesti katoaa 24 tunnin kuluttua, sinulta ja ystävältäsi. Milloin se katoaa, missä se oli ja mitä ystävä voi silti tallentaa.",
      lead: "haamussa jokainen viesti katoaa 24 tunnin kuluttua. Mitään ei tarvitse kytkeä päälle, eikä sitä voi kytkeä pois.",
      parts: [
        { h: "Milloin viesti katoaa", ul: [
          "**Palvelimelta:** heti, kun ystäväsi laite on hakenut sen. Viesti, jota kukaan ei hae, poistetaan 7–14 päivän kuluttua.",
          "**Ystäväsi laitteelta:** 24 tuntia sen jälkeen, kun se saapui sinne, seuraavan kerran kun haamu avataan.",
          "**Sinun laitteeltasi:** 24 tuntia sen jälkeen, kun lähetit sen, seuraavan kerran kun haamu avataan.",
        ] },
        { h: "Mikä katoaa ja mikä jää", p: ["Viestit katoavat, mutta keskustelu jää selaimeesi: voitte jatkaa kirjoittamista toisillenne. Jos olet tallentanut AVAIMESI, se tuo keskustelusi takaisin myös toisella laitteella.", "Jos haluat pois myös keskustelun, poista se. haamu yrittää silloin kerran kertoa ystävällesi, että lopetit keskustelun."] },
        { h: "Keskustelu yhdessä välilehdessä (Haamu-tila)", p: [how.fi.keep.tab.body] },
        { h: "Mihin katoavat viestit eivät pysty", p: ["Ystäväsi voi kopioida viestin tai ottaa kuvan näytöstä ennen kuin viesti katoaa. Kirjoita vain sellaiselle, johon luotat.", "Selain voi jättää laitteelle jälkiä poistetusta viestistä. Me emme näe sellaisia jälkiä emmekä voi poistaa niitä."] },
        { h: "Poista kaikki kerralla", p: [how.fi.questions.list[4].a[1]] },
      ],
    },
  },
  {
    id: "link", file: "chat-link", at: { en: "/chat-link", fi: "/fi/keskustelu-linkilla" },
    en: {
      title: "Chat by link: no account, no phone number, no app",
      description: "Make a link, send it to a friend, and chat in the browser. Neither of you gives a phone number or an email address, or installs an app.",
      lead: "With haamu you start a chat by sending a link. Your friend opens it in the browser, and you can write to each other. Neither of you makes an account or installs an app.",
      parts: [
        { h: "How a chat link works", ol: ["**Press “Start a private chat”** at haamu.app. haamu makes a link for you.", "**Send the link to your friend**, for example in WhatsApp or by email.", how.en.steps.list[2]], p: [`The link works once, for one person, and lasts ${linkDays} day. After that, nobody can join the chat with it.`] },
        { h: "When a chat link is useful", ul: ["Your friend does not use the same messenger as you.", "You do not want to give your phone number, for example to a buyer or to somebody you met today.", "You want to say something that should not stay in your ordinary chats."] },
        { h: "If your friend cannot open the link", p: [how.en.questions.list[2].a[0]] },
        { h: "If somebody else opens the link first", p: [how.en.questions.list[1].a[0]] },
        { h: "Groups, pictures and calls", p: ["haamu is only text between two people. Our other messenger [privis.app](https://privis.app/) has groups, pictures and calls, also without a phone number or an email address."] },
      ],
    },
    fi: {
      title: "Keskustelu linkillä: ei tiliä, ei puhelinnumeroa, ei sovellusta",
      description: "Luo linkki, lähetä se ystävälle ja juttele selaimessa. Ei tiliä, ei puhelinnumeroa, ei sähköpostia, ei sovellusta.",
      lead: "haamussa aloitat keskustelun lähettämällä linkin. Ystäväsi avaa sen selaimessa, ja voitte kirjoittaa toisillenne. Ei tiliä, ei puhelinnumeroa, ei sovellusta.",
      parts: [
        { h: "Näin keskustelulinkki toimii", ol: ["**Paina ”Aloita yksityinen keskustelu”** osoitteessa haamu.app. haamu tekee sinulle linkin.", "**Lähetä linkki ystävällesi**, esimerkiksi WhatsAppissa tai sähköpostilla.", how.fi.steps.list[2]], p: ["Linkki toimii kerran, yhdelle henkilölle, ja on voimassa 24 h. Sen jälkeen kukaan ei pääse sillä keskusteluun."] },
        { h: "Milloin keskustelulinkistä on hyötyä", ul: ["Ystäväsi ei käytä samaa viestisovellusta kuin sinä.", "Et halua antaa puhelinnumeroasi, esimerkiksi ostajalle tai henkilölle, jonka tapasit tänään.", "Haluat kertoa jotain, minkä ei pidä jäädä tavallisiin keskusteluihisi."] },
        { h: "Jos ystäväsi ei pysty avaamaan linkkiä", p: [how.fi.questions.list[2].a[0]] },
        { h: "Jos joku muu avaa linkin ensin", p: [how.fi.questions.list[1].a[0]] },
        { h: "Ryhmät, kuvat ja puhelut", p: ["haamussa on vain tekstiä kahden ihmisen välillä. Toisessa viestisovelluksessamme [privis.app](https://privis.app/fi/start.html) on ryhmät, kuvat ja puhelut. Sekään ei kysy puhelinnumeroa eikä sähköpostiosoitetta."] },
      ],
    },
  },
];
