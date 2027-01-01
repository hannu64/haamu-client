/* haamu in Finnish — every sentence `copy.js` says, said again.
 *
 * ⚠️⚠️ THIS IS A PRODUCT FILE, NOT A TRANSLATION ARTEFACT. The Finnish took twenty-seven
 * rounds: two Finnish readers, then Hannu reading what their round shipped, over sheets
 * generated out of `copy.js` and merged by a script. Those sheets and layers are the
 * PROCESS and they stop here. From this file's first commit **the Finnish has one home,
 * exactly as the English has one**, and a change to a sentence is made in it — never in a
 * sheet that is then rebuilt over the top, which is how D-149's repair was lost once
 * already.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * ⭐⭐ WHY IT IS FLAT, AND KEYED BY PATH.
 *
 * `copy.js` is a tree that 282 call sites reach into — `copy.pairing.code.keep.kept`, and
 * so on. Mirroring that tree here would mean the two files could disagree about their
 * SHAPE as well as about their words, and a Finnish branch that no English branch matches
 * is a sentence nothing would ever render. Keyed by path, a missing sentence and a
 * sentence for a path that is gone are both one comparison, and `test/copy-fi.mjs` makes
 * both of them build failures. ⭐ It is also the key the review sheets used for 27 rounds,
 * so the history reads against this file unchanged.
 *
 * ⚠️⚠️ THE NUMBERS ARE TYPED HERE, AND THAT IS DELIBERATE — READ THIS BEFORE "FIXING" IT.
 * Every number in `copy.js` is interpolated from the constant it describes, because prose
 * that describes a constant is checked by nothing. This file does the opposite: *"7
 * päivää"*, *"16 merkkiä"*, *"24 tunnin"* are written out. The reason is that the same
 * guarantee is available here more cheaply and in a form a Finn can read. **The gate
 * requires that every number in a Finnish sentence agrees with the number in the English
 * sentence at the same path** — normalising time units first, because Finnish says *24 h*
 * where English says *1 day* and both are the same constant. So:
 *
 *   · the Finnish still cannot drift from the constant, because the English cannot;
 *   · a Finn reviewing this file reads sentences, not `${plural(days(QUARANTINE_DAYS))}`;
 *   · and if a constant moves, the build FAILS rather than quietly shipping a Finnish
 *     sentence with the old number in it. That is the fail-closed direction: a number in
 *     a warning must not be silently wrong in one of the two languages.
 *
 * ⚠️ The only interpolation below is of a function's own ARGUMENTS, which cannot be
 * written out by definition.
 *
 * ⚠️⚠️ AND `AVAIN` IS THE FINNISH `KEY` (D-109), IN CAPITALS, ALWAYS. The lowercase noun
 * is swept out of Finnish copy for the same reason it is swept out of English: this is a
 * cryptographic product, and a person who reads *"palvelimella on yksi julkinen avain"*
 * beside *"palvelin ei koskaan saa avaintasi"* can only conclude that it holds theirs.
 * ⚠️ Finnish *avain* and *avata* ("to open") share a stem, so the check matches the noun's
 * endings — `avain`, `avaimen`, `avaimesi`, `avaimella` — and never a bare prefix.
 * ────────────────────────────────────────────────────────────────────────────*/

/**
 * Every Finnish sentence that is a sentence, by the path `copy.js` keeps it under.
 *
 * ⚠️ Order follows `copy.js`, grouped by top-level export, so the two files can be read
 * side by side. The comment banners are the group names and nothing else.
 */
export const FI = {
  // ── chat
  "chat.ttl": "Viestit katoavat tästä laitteesta 24 tunnin kuluttua siitä, kun olet vastaanottanut ne — seuraavan kerran kun avaat tämän. Sinun kopiosi ja ystäväsi kopio kulkevat kumpikin omaa aikaansa.",
  "chat.placeholder": "Viesti",
  "chat.send": "Lähetä",
  "chat.thisOne": "Tämä keskustelu",
  "chat.unsupported": "Saapui viesti, jota tämä sovelluksen versio ei osaa näyttää. Päivitä sovellus lataamalla tämä sivu uudelleen ja pyydä ystävääsi tekemään samoin.",
  "chat.undecryptable": "Saapui viesti, jota tämä laite ei osaa lukea. Se lähetettiin ennen kuin tämä laite palautettiin.",
  "chat.tampered": "Saapui viesti, jonka osoitetiedot oli muutettu matkalla. Sisältö pysyi salattuna eikä kukaan muu päässyt lukemaan sitä — mutta tämä laite ei toimi sellaisen viestin perusteella, jota palvelin on muuttanut. Pyydä ystävääsi lähettämään se uudestaan.",
  "chat.staleSession": "Yksi viesti on kadonnut. Se saapui ennen kuin tämä keskustelu muodostettiin uudelleen — pyydä ystävääsi lähettämään se uudestaan.",
  "chat.reconnect.what": "Lähetä viesti, niin tämä keskustelu kytkeytyy uudelleen.",
  "chat.reconnect.cost": "Ennen kuin lähetät uuden viestin, et voi vastaanottaa viestejä ystävältäsi.",
  "chat.reconnect.sent": "Kytketään vanhaa keskustelua uudelleen.",
  "chat.reconnect.why": "AVAIN tuo keskustelut takaisin jokaiseen selaimeen, johon sen kirjoitat, mutta se ei avaa viestejä. Vanhat viestit aukeavat vain siinä selaimessa, jossa ne ensin saapuivat.",
  "chat.live": "live",
  "chat.connecting": "yhdistetään…",
  "chat.polling": "tarkistetaan",
  "chat.localOnly": "Tämä keskustelu on vain tällä laitteella. Se ei ole listassasi, joten se ei ilmesty muille laitteillesi eikä säily, jos tämän selaimen tiedot tyhjennetään.",
  "chat.otherTab": "toinen välilehti",
  "chat.storeHeld": "odotetaan toista välilehteä",
  "chat.storeBusy": "tallennustila on varattu",
  "chat.busyElsewhere": "Ei lähetetty: tämän selaimen toinen välilehti käyttää tätä keskustelua. Yritä uudelleen.",
  // ⚠️ "Lähetys ei onnistunut" — the SENDING did not succeed, which is what the
  // English says. Not "ei lähetetty" ("was not sent"), which would claim the thing
  // the English deliberately does not.
  "chat.notSent": "Lähetys ei onnistunut. Yritä uudelleen.",

  // ── closing
  "closing.willTell": "Yritämme kerran lähettää toiselle henkilölle ilmoituksen, että tämä keskustelu on loppunut.",
  "closing.sent": "Lopetusilmoitus lähetettiin, ja siinä kerrotaan, että lopetit keskustelun.",
  "closing.notSent": "Keskustelu on poistettu täältä, mutta ei ole varmuutta siitä, saiko toinen henkilö tiedon. Hänen kopionsa on yhä auki hänen laitteellaan.",
  "closing.theyLeft": "Tämä keskustelu on loppunut.",
  "closing.theyLeftWhat": "Toinen henkilö lopetti sen, ja hänen kopionsa siitä on poissa. Tänne ei voi enää lähettää mitään.",
  "closing.startAnother": "Aloita uusi keskustelu, jos haluat jatkaa.",
  "closing.yoursIsYours": "Se mitä sinulla on täällä säilyy. Poista kun haluat.",

  // ── deletion
  "deletion.trace": "Poistetun keskustelun päivämäärä tallennetaan AVAIMESI taakse. Sitä ei näytetä millään ruudulla.",
  "deletion.undoIsLocal": "Yhden säilyttäminen palauttaa sen vain tälle laitteelle. Se ei palaa muille laitteillesi, ja se katoaa, jos tämän selaimen tiedot tyhjennetään.",
  "deletion.quarantineWindow": "Säilytetään 7 päivää, sitten poistetaan.",
  "deletion.keep": "Säilytä tällä laitteella",
  "deletion.agree": "Kyllä, poista",
  "deletion.notRemoved": "Keskustelua ei poistettu. Mitään ei muutettu täällä eikä muilla laitteillasi, eikä toiselle henkilölle kerrottu.",
  "deletion.notRemovedWrong": "Keskustelua ei poistettu. Mitään ei muutettu täällä eikä muilla laitteillasi. Älä lähetä siinä mitään ennen kuin se on poissa.",
  "deletion.purged": "Kaikki poistettiin toiselta laitteelta. Tämä laite on tyhjennetty.",

  // ── diagnostics
  "diagnostics.label": "Ajat tällä laitteella",
  "diagnostics.note":
    "Mitään tästä ei lähetetä minnekään. Se on ruudulla, jotta voit lukea sen ääneen tai " +
    "kopioida sen ja lähettää sen meille itse.",
  "diagnostics.show": "Näytä ajat",
  "diagnostics.hide": "Piilota ajat",
  // ⚠️ THE THREE VERBS MATCH THE THREE ABOVE THEM. `Näytä` / `Piilota` / `Kopioi` are one
  // vocabulary on one panel, and `ajat` is the same noun in all three — the English row
  // labels under them stay English by the decision `test/copy.mjs` records.
  "diagnostics.copy": "Kopioi ajat",
  "diagnostics.copied": "Kopioitu",
  "diagnostics.copyManually": "Valittu — kopioi se itse",
  "diagnostics.notDerived": "ei vielä johdettu",

  // ── ending
  "ending.control": "Poista viestini tästä selaimesta ja unohda AVAIMENI",
  "ending.openAgain": "Avaa haamu uudelleen",
  // ⚠️⚠️ D-163. The English stopped saying *keskustelut* where it means *viestit*, and the
  // Finnish has to make the same split or the repair does not reach the reader who found it.
  // ⚠️ *"jokainen keskustelu siinä on tyhjä"* — the conversation is EMPTY, not gone. That is
  // the sentence Hannu's device test produced and the one the old Finnish never said.
  "ending.confirm": "Tämä poistaa viestisi tästä selaimesta nyt ja unohtaa AVAIMESI täältä.\n\nAVAIMESI ei tuo niitä viestejä takaisin tänne, eivätkä muut laitteesi voi lähettää niitä. Muille osapuolille jäävät heidän omat kopionsa.\n\nYhtään keskustelua ei lopeteta eikä kenellekään kerrota mitään. Ne pysyvät auki toisille osapuolille ja muilla laitteillasi. Kun kirjoitat AVAIMESI tänne uudelleen, keskustelulistasi palaa, mutta jokainen keskustelu siinä on tyhjä.\n\nSelaimesi on kirjoittanut jälkiä laitteellesi. Tämä ei ylety niihin — saat ne pois tyhjentämällä tämän sivuston tiedot selaimen asetuksista.",
  "ending.needsPhrase": "Tarvitset 8 sanaasi avataksesi ne uudelleen.",
  "ending.thoroughControl": "Poista viestini ja kaikki muu, mitä haamu on tallentanut tänne",
  // ⚠️ D-164. The old first paragraph said WHAT the mechanism does — *"clears everything this
  // site has stored"* — which reads as "deletes even harder" beside a button that has just
  // said it deletes the messages. It now names what this one takes AND THE OTHER ONE LEAVES,
  // which is the only thing a person choosing between them needs.
  "ending.thoroughConfirm": "Tämä ottaa myös sen, minkä viereinen painike jättää tänne: väri- ja kielivalintasi, kaiken minkä toinen AVAIN on tallentanut tähän selaimeen, ja kaiken minkä vanhempi versio on jättänyt jälkeensä.\n\nSe nollaa myös tarkistuksen, joka huomaisi vanhentuneen keskustelulistan. Itse listasi on turvassa AVAIMESI takana ja palaa, kun kirjoitat sen.",

  // ── ghost
  "ghost.title": "Haamu-tila",
  "ghost.duplicatedTitle": "Tämä välilehti on kopio",
  "ghost.offerWhat": "Haamu-keskustelua ei koskaan lisätä yhteystietoihisi, eikä se koskaan päädy muille laitteillesi. Välilehden sulkeminen hävittää sen lähes aina — mutta sitä ei pyyhitä pois, joten lopeta se tarkoituksella.",
  "ghost.what": "Tämä keskustelu pysyy tässä selaimen välilehdessä. Sitä ei koskaan lisätä keskustelulistaan, joten palvelimella ei ole siitä merkintää muiden keskustelujesi rinnalla, eikä sitä voi avata toisella laitteella. Sen minkä palvelin näkee mistä tahansa keskustelusta, se näkee myös tästä.",
  "ghost.cost": "Jos tämä välilehti sulkeutuu, varaudu siihen, että keskustelu on poissa: AVAINTA ei ole eikä kopiota ole millään muulla laitteella. Selain, joka avaa välilehtesi uudelleen, voi joskus tuoda sen takaisin tälle laitteelle, joten ainoa varma tapa on lopettaa se tarkoituksella.",
  "ghost.notErased": "Kun tämä välilehti on auki, selain kirjoittaa laitteellesi. Sitä ei voi estää. Keskustelua ei kaavita pois laitteeltasi, kun välilehti menee, ja selain, joka avaa välilehtesi uudelleen, voi joskus avata sen täällä uudestaan. Jos haluat sen pois: lopeta se tarkoituksella ja tyhjennä sitten tämän sivuston tiedot selaimesi asetuksista.",
  "ghost.start": "Luo kutsulinkki",
  "ghost.noStore": "Tämä selain ei anna tämän sivun säilyttää mitään, ei edes yhden välilehden ajan, joten keskustelulla ei ole paikkaa missä olla. Avaa haamu toisessa selaimessa.",
  "ghost.linkElsewhere": "Haamu-keskusteluja voi olla vain yksi jokaista välilehteä kohti. Avaa kutsulinkki uudessa välilehdessä tai lopeta tämä ensin.",
  "ghost.end": "Lopeta ja poista tämä keskustelu",
  "ghost.endConfirm": "Lopeta ja poista tämä keskustelu — poistaa sen tästä selaimesta nyt.\n\nAVAINTA ei ole eikä kopiota ole missään muualla, joten mikään ei voi avata sitä uudelleen. Toiselle henkilölle jää oma kopionsa siitä, mitä lähetit.",
  "ghost.endedNothingToReopen": "Tälle ei ollut AVAINTA, joten ei ole mitään millä sen avaisi.",
  "ghost.duplicated": "Tämä välilehti on kopio toisesta välilehdestä, jossa tämä keskustelu on auki. Vain yksi välilehti voi toimia kunnolla — paina “Poista tämä kopio” ja käytä toimivaa välilehteä.",
  "ghost.duplicatedEnd": "Poista tämä kopio",
  "ghost.duplicatedEndNote": "Tämä tyhjentää kopion tältä välilehdeltä. Toiseen välilehteen se ei vaikuta.",
  "ghost.noCensus": "Tämä selain ei osaa kertoa, onko sama keskustelu auki toisella välilehdellä. Jos olet monistanut tämän välilehden, sulje kopio.",

  // ── notices
  // ⭐ D-185. *Sulje* is the plain Finnish for closing a thing on a screen, and like the
  // English it says only that the MESSAGE goes — not that what it reported has changed.
  "notices.close": "Sulje",

  // ── list
  "list.title": "Keskustelut",

  // ── D-187: the seven screens that had no heading ──────────────────────────
  // ⚠️ D-109 IN FINNISH IS **AVAIN**, and it inflects: AVAIMESI is "your KEY".
  // ⚠️ D-158: a Finnish stem is not a word — every one of these is a full form.
  // ⚠️ D-168: no verb of signing in. *kirjoita* is "write", not *kirjaudu*.
  "product.title": "Miten haamu toimii",
  "product.more": "Lue lisää",
  "product.pageTitle": "haamu: yksityinen keskustelu yhden ystävän kanssa",
  "product.pageDescription": "Lähetä linkki ja ala jutella. Ei tiliä, ei puhelinnumeroa, ei sähköpostia, ei mitään asennettavaa.",
  "unlock.title": "Avaa keskustelusi",
  "pairing.title": "Kutsulinkkisi",
  "pairing.sendTitle": "Lähetä tämä linkki ystävällesi",
  "verification.title": "Vertaa kuutta numeroa",
  "list.empty": "Ei vielä keskusteluja.",
  "list.start": "Aloita uusi keskustelu",
  "list.unnamed": "Ei vielä nimeä",
  "list.roleI": "sinä aloitit sen",
  "list.roleJ": "sinä liityit",
  "list.roleConflict": "2 laitetta oli eri mieltä siitä, kumpi puoli keskustelua tämä on.",
  "list.memoConflict": "2 laitetta oli eri mieltä siitä, minkä kutsulinkin kautta tämä keskustelu tehtiin.",
  "list.versionMismatch": "Palvelimen versio keskustelulistastasi ei täsmää itse listan kanssa. Lista on aito. Suhtaudu epäillen kaikkeen, mitä palvelin siitä sanoo.",
  // ⚠️⚠️ D-168 — kaksi selainta yhdellä AVAIMELLA. Ks. `copy.js`: jokainen väite on
  // rajattu siihen, mitä `flow/roster.js` todella mittasi.
  "list.elsewhere":
    "Keskustelulistaasi on muutettu jossain muualla kuin täällä. AVAIMESI on käytössä toisessa selaimessa tai toisella laitteella, ja niin kauan kuin tilanne jatkuu, jokainen toisen henkilön viesti saapuu vain yhteen paikkaan — tänne tai sinne, ei koskaan molempiin. Käytä vain yhtä kerrallaan.",
  // ⚠️⚠️ SAMA TODISTE, ERI AIKAVÄLI — ks. `copy.js`. Verbit ovat menneessä aikamuodossa,
  // koska tämä selain ei tiedä milloin toinen paikka kirjoitti, vain ettei se ole itse
  // katsonut sen jälkeen. Seuraus on ehdollinen: *jos* AVAIN on siellä yhä käytössä.
  "list.elsewhereAway":
    "Keskustelulistaasi on muutettu jossain muualla kuin täällä, joskus sen jälkeen kun viimeksi käytit haamua tässä selaimessa. AVAINTASI on käytetty toisessa selaimessa tai toisella laitteella. Jos se on siellä yhä käytössä, jokainen toisen henkilön viesti saapuu vain yhteen paikkaan — tänne tai sinne, ei koskaan molempiin.",
  "list.localOnly": "vain tällä laitteella",

  // ── lock
  // ⚠️ D-163's control. "kysy AVAINTANI" is what a Finnish program does — *ohjelma kysyy
  // salasanaa* — rather than *pyydä*, which is a person asking a person.
  "lock.control": "Lukitse ja kysy AVAINTANI uudelleen",
  "lock.controlNote": "Mitään ei poisteta. Viestisi säilyvät tässä selaimessa ja aukeavat uudelleen, kun kirjoitat AVAIMESI.",
  "lock.idle": "Lukittu 24 tunnin käyttämättömyyden jälkeen. Kirjoita AVAIMESI jatkaaksesi.",
  "lock.blurred": "Lukittu, koska tämä oli taustalla yli 24 tuntia. Kirjoita AVAIMESI jatkaaksesi.",
  "lock.cost": "Uudelleen avaaminen vie hetken.",
  "lock.manual": "Lukittu. Kirjoita AVAIMESI jatkaaksesi.",
  // ⚠️⚠️ NÄMÄ KAKSI SIIRTYIVÄT TOISEEN PORTAASEEN. Ne kertovat §4.3:n PEITOSTA, joten ne
  // kantavat peiton vakiot — 30 minuuttia ja 5 minuuttia — eivät lukituksen 24:ää tuntia.
  "lock.coveredIdle": "Peitetty 30 minuutin käyttämättömyyden jälkeen.",
  "lock.coveredBlurred": "Peitetty, koska tämä oli taustalla yli 5 minuuttia.",
  "lock.coveredManual": "Peitetty, koska pyysit sitä.",
  "lock.coveredReopened": "Peitetty, koska tämä sivu avattiin uudelleen.",
  // ⚠️⚠️ EDELLINEN LAUSE OLI TOTTA SIIHEN ASTI, KUNNES PEITON ETEEN TULI PIN. Se kuului
  // *"Kuka tahansa tätä laitetta käyttävä voi näyttää sen uudelleen"* — ja siitä tuli
  // väärä väite tuotteesta sinä hetkenä, kun peiton nostamiseen tarvittiin numerot.
  "lock.coveredWhat.0": "Haamu-tilassa ei ole AVAINTA, joten jos et muista PIN-numeroasi, keskustelun lopettaminen on ainoa tie eteenpäin.",
  "lock.coveredWhatKept.0": "AVAIN on vahvempi suoja, ja haamu kysyy sitä 24 tunnin käyttämättömyyden jälkeen.",
  "lock.wrongPin": "Väärä PIN 5 kertaa. Kirjoita AVAIMESI jatkaaksesi.",
  "lock.useKey": "En muista PIN-numeroani — kysy AVAINTANI sen sijaan",
  "lock.useKeyNoPin": "Kysy AVAINTANI sen sijaan",
  "lock.show": "Näytä keskustelu",
  "lock.showList": "Näytä keskusteluni",

  // ── pin — §4.3:n toinen porras
  // ⚠️⚠️ KÄYTTÄJÄLLE SE ON **PIN** MOLEMMILLA KIELILLÄ, JA SE ON HANNUN PÄÄTÖS.
  // Suomessa PIN taipuu luontevimmin yhdyssanana, joten omistusmuodot kirjoitetaan
  // *PIN-numerosi* ja perusmuoto jää lyhyeksi: *Valitse PIN*, *Väärä PIN*.
  // ⛔ EI "koodi", koska `pairing.failure.code_malformed` käyttää sitä §2.2:n
  // kutsukoodista — kaksi eri asiaa yhdellä sanalla samassa tuotteessa.
  "pin.title": "Valitse PIN",
  "pin.lead": "haamu peittää näytön [5/30 min](cover-when) kuluttua. PIN-numerosi näyttää keskustelusi uudelleen.",
  "pin.ask": "6–8 numeroa.",
  "pin.confirmAsk": "Kirjoita se uudelleen.",
  "pin.save": "Tallenna PIN",
  "pin.what": "PIN ei korvaa AVAINTASI. Se piilottaa sen, mitä näytöllä on, siltä, joka ottaa tämän laitteen käteensä. Se, joka tuntee tämän selaimen, pystyy ohittamaan PIN-luvun mutta ei AVAINTASI.",
  "pin.whatGhost": "PIN piilottaa sen, mitä näytöllä on, siltä, joka ottaa tämän laitteen käteensä. Se, joka tuntee tämän selaimen hyvin, pystyy ohittamaan sen.",
  "pin.warn": "Älä käytä PIN-numeroa, jota käytät jossain muualla, äläkä kirjoita sitä mihinkään, mitä säilytät tämän laitteen vieressä.",
  "pin.refused.not_digits": "PIN on pelkkiä numeroita.",
  "pin.refused.too_short": "PIN on vähintään 6 numeroa.",
  "pin.refused.too_long": "PIN on enintään 8 numeroa.",
  "pin.refused.all_same": "Valitse PIN, jossa ei ole samaa numeroa toistuvasti.",
  "pin.refused.run": "Valitse PIN, joka ei ole suora numerosarja.",
  "pin.refused.mismatch": "Tämä ei täsmää sen kanssa, minkä kirjoitit yllä. Kirjoita se uudelleen.",
  "pin.changed": "PIN-numerosi on tallennettu.",
  "pin.change": "Vaihda PIN-numeroni",
  "pin.changeNote": "Mitään ei poisteta. Uusi PIN otetaan käyttöön seuraavan kerran, kun näyttö peitetään.",
  "pin.coverNow": "Peitä näyttö nyt",
  "pin.boxes": "PIN-numerosi",
  "pin.remove": "Poista PIN-numeroni",
  "pin.removeNote": "Peite säilyy. Laitteesi oma varmistus poistaa sen PIN-luvun sijaan.",
  "pin.offTitle": "Poista PIN-numeroni",
  "pin.offBody": "haamu peittää näytön edelleen, kun olet ollut poissa. Laitteesi oma varmistus näyttää keskustelusi uudelleen PIN-luvun sijaan.",
  "pin.offKeeps": "AVAIMESI avaa edelleen kaiken, kaikkialla. Jos laitteesi joskus lakkaa varmistamasta, peite kysyy AVAINTASI.",
  "pin.offGo": "Poista se",
  "pin.offKeep": "Säilytä PIN-numeroni",
  "pin.removed": "PIN-numerosi on poistettu. Laitteesi oma varmistus poistaa peitteen nyt.",
  "pin.neededAgain": "Tällä selaimella ei ole enää muuta tapaa päästä sisään, joten haamu tarvitsee jälleen PIN-luvun.",
  "pin.coverAsk": "Anna PIN-lukusi ja näe keskustelusi.",
  "pin.coverAskQuick": "Laitteesi varmistaa, että se olet sinä, ja keskustelusi palaavat.",
  "pin.coverAskBoth": "Anna laitteesi varmistaa, että se olet sinä, tai anna PIN-lukusi.",
  "pin.wrong": "Väärä PIN.",
  "pin.slow": "Odota hetki ja yritä uudelleen.",

  // ── quick — §7.5: avaaminen ilman kirjoittamista
  // ⚠️⚠️ HANNU: TÄMÄ ON VASTA LUONNOS. Erityisesti tarkista, mitä sanaa iPhonesi ja
  // Galaxysi OIKEASTI käyttävät suomeksi — *pääsyavain* on tässä arvaus, ja jos se on
  // väärä sana, ihminen ei löydä sitä asetuksistaan.
  // ⚠️⚠️ JA SE SISÄLTÄÄ SANAN *avain*, mikä on tasan D-109:n törmäys suomeksi: AVAIN
  // isoilla on ihmisen kahdeksan sanaa eikä mikään muu. Näissä lauseissa ne eivät saa
  // koskaan esiintyä ilman että kumpi on kumpi käy ilmi.
  // ⚠️⚠️ 2026-09-13 — NIMEÄÄ SEN, MITÄ EI KIRJOITETA. "Avaa ilman kirjoittamista" on
  // tietokoneella epätosi: pääsyavaimen saa auki kirjoittamalla tilin oman PIN-luvun.
  "quick.use": "Avaa kirjoittamatta AVAINTANI",
  // Sama painike peitteellä, jonka takana on PIN — siellä säästyy toinen salaisuus.
  "quick.usePin": "Avaa kirjoittamatta PIN-numeroani",
  "quick.offerTitle": "Nopeampi avaaminen tällä laitteella",
  "quick.offerLead":
    "Tämä selain voi pitää AVAIMESI sormenjäljen, kasvojen tai sen tunnistuksen takana, jota laite " +
    "käyttää lukituksen avaamiseen — silloin sinun ei tarvitse kirjoittaa sitä joka kerta.",
  "quick.offerSeen":
    "Käyttöönotto luo pääsyavaimen. Se näkyy tallennetuissa salasanoissasi ja synkronoituu Apple- tai " +
    "Google-tilillesi, joten Apple tai Google näkee, että käytät haamua.",
  // ⚠️⚠️ D-199. Hannu luki edellisen version eikä ymmärtänyt sitä: *"The KEY does not live
  // on that account - I hope?"* Nyt molemmat esineet ja molemmat paikat on nimetty.
  // ⛔ PIN ei kuulu tähän lauseeseen eikä saa tulla siihen.
  "quick.offerHeld":
    "AVAIMESI pysyy tässä selaimessa salattuna, eikä haamu lähetä sitä minnekään. Salauksen purkaa " +
    "pääsyavain, ja pääsyavain on Apple- tai Google-tililläsi. Kun suojaat tuon tilin, suojaat " +
    "tästä lähtien myös AVAIMESI tällä laitteella.",
  "quick.offerKeeps":
    "Sovellus ei voi poistaa pääsyavainta, joten haamu ei saa sitä myöhemmin pois. Voit poistaa sen " +
    "itse Applen tai Googlen asetuksista.",
  "quick.offerHere":
    "Tämä toimii tässä selaimessa tällä laitteella. Uusi puhelin, uusi tietokone tai eri selain kysyy " +
    "AVAIMESI — aina.",
  "quick.notThisKey": "Tämä on eri AVAIN kuin se, jolla tämä selain on auki. Kirjoita se, jota nyt käytät.",
  "quick.checking": "Tarkistetaan — tämä kestää hetken.",
  "quick.asking": "Laitteesi kysyy sinulta nyt.",
  "quick.offerOn": "Ota käyttöön",
  "quick.offerNot": "Ei nyt",
  "quick.settingOn": "Ota käyttöön avaaminen ilman AVAIMEN kirjoittamista",
  "quick.settingOff": "Lopeta avaaminen ilman AVAIMEN kirjoittamista",
  "quick.settingNote": "haamu kysyy AVAIMESI tässä selaimessa joka kerta.",
  "quick.settingNoteOn": "Tämä selain avautuu ilman AVAINTASI. AVAIMESI avaa edelleen kaiken, kaikkialla.",
  "quick.offTitle": "Lopeta avaaminen ilman AVAIMEN kirjoittamista",
  "quick.offBody": "Tämä selain kysyy AVAIMESI taas joka kerta.",
  "quick.offKeeps":
    "Pääsyavain jää Apple- tai Google-tilillesi. Mikään sovellus ei voi poistaa sitä. Voit poistaa sen " +
    "itse Applen tai Googlen asetuksista.",
  "quick.offGo": "Lopeta",
  "quick.offKeep": "Pidä käytössä",
  "quick.done": "Valmis. Tämä selain avautuu tästä lähtien ilman AVAINTASI.",
  "quick.stopped": "Tämä selain kysyy taas AVAIMESI.",
  "quick.failedNow": "Avaaminen ilman kirjoittamista ei onnistunut tällä kertaa. Kirjoita AVAIMESI.",
  "quick.noApi": "Tämä selain ei osaa tätä. AVAIMESI avaa edelleen kaiken.",
  // ⚠️ D-199. Tämän hän kohtasi Ubuntun Firefoxissa. Kaksi syytä, joita ei voi erottaa
  // toisistaan, ja kolmas lause kertoo missä tämä toimii.
  // ⛔ D-200: hänen oma lauseensa. Kolme selittävää lausetta poistettiin tarkoituksella —
  // ks. `copy.js`. ⚠️ *pääsyavain* sisältää sanan *avain*, joten AVAIN ei esiinny tässä.
  "quick.failedCover": "Laitteesi ei varmistanut tällä kertaa, että se olet sinä.",
  // ⭐ 2026-09-13 — HÄNEN OMA SUOMENKIELINEN LAUSEENSA, kolmella oikeinkirjoituskorjauksella
  // ja ei muulla: "esim" → "esim.", pilkku ennen `jos`-sivulausetta, ja kahdesta `on`-sanasta
  // toinen pois. ⚠️ Hänen versionsa ei sano "selaimessa"; englanninkielinen sanoo.
  "quick.declined":
    "Mitään ei otettu käyttöön. Tämä toimii vain, jos esim. Google-, Apple-, Microsoft- tai " +
    "Samsung-tilisi on käytössä.",
  "quick.noPrf":
    "Tämä selain loi pääsyavaimen eikä sitten osannut käyttää sitä. haamu ei tallentanut mitään. " +
    "Pääsyavain on Applen tai Googlen asetuksissa, jos haluat poistaa sen.",
  "quick.notSaved":
    "Laitteesi vastasi, eikä tämä selain saanut tallennettua mitään. haamu on ennallaan. Sen " +
    "luoma pääsyavain on Applen tai Googlen asetuksissa, jos haluat poistaa sen.",
  "quick.notHere": "Vastaus tuli toiselta laitteelta. haamu käyttää vain tähän laitteeseen sisäänrakennettua.",
  "quick.notChecked": "Laite ei varmistanut, että se olit sinä. Mitään ei tallennettu.",
  "quick.noRecord": "Tässä selaimessa ei ole mitään tallennettuna avaamista varten. Kirjoita AVAIMESI.",

  // ── menu
  "menu.back": "Keskustelut",
  "menu.more": "Lisää",
  "menu.appearance": "Ulkoasu",
  "menu.system": "Järjestelmän oletus",
  "menu.light": "Vaalea",
  "menu.dark": "Tumma",
  "menu.toLight": "Vaaleat värit",
  "menu.toDark": "Tummat värit",

  // ⚠️ `menu.english` ja `menu.finnish` EIVÄT OLE TÄSSÄ, ja se on tarkoituksellista:
  // kumpikin kieli on nimetty omalla kielellään, joten ne ovat samat molemmissa.
  // Perustelu on `copy.js`:ssä `menu.english`-kohdan yllä.
  "menu.language": "Kieli",
  // ⚠️⚠️ NÄMÄ KAKSI OVAT TAHALLAAN SAMAT KUIN ENGLANNISSA. Kumpikin kieli on nimetty
  // omalla kielellään, koska tätä valintaa etsii nimenomaan ihminen, joka ei osaa
  // lukea ruudulla olevaa kieltä. Perustelu on `copy.js`:ssä; `test/copy-fi.mjs`
  // vapauttaa juuri nämä polut nimeltä, joten kolmas samanlainen on perusteltava.
  "menu.english": "English",
  "menu.finnish": "Suomi",

  // ── nav
  "nav.open": "Avaa",
  "nav.cancel": "Peruuta",
  "nav.toStart": "Takaisin alkuun",
  "nav.toConversations": "Keskustelut",
  "nav.giveName": "Anna nimi",
  "nav.rename": "Muuta nimeä",
  "nav.namePrompt": "Nimeä keskustelu!",
  "nav.notRenamed": "Nimeä ei tallennettu. Mitään ei muutettu.",
  "nav.delete": "Poista tämä keskustelu",
  "nav.checkForChanges": "Tarkista muutokset muilta laitteiltani",
  "nav.checked": "Ei muutoksia keskusteluissasi.",
  "nav.checkedChanged": "Keskustelulistasi on päivitetty.",

  // ── openLink
  "openLink.control": "Minulla on kutsulinkki tai koodi",
  "openLink.title": "Avaa kutsulinkki tai koodi",
  "openLink.what": "Liitä koko kutsulinkki, myös #-merkin jälkeinen osa. Se avautuu täsmälleen samoin kuin klikkaamalla. Tähän liittäminen pitää sen poissa tämän selaimen osoitehistoriasta.",
  "openLink.orCode": "Tai kirjoita 16 merkin koodi, jonka ystäväsi luki sinulle. Viivoilla, väleillä tai isoilla kirjaimilla ei ole väliä.",
  "openLink.placeholder": "Kutsulinkki tai koodi",
  "openLink.open": "Avaa se",
  "openLink.busy": "Tällä välilehdellä ollaan jo aloittamassa keskustelua. Vie se ensin loppuun tai peruuta se.",
  "openLink.notALink": "Tuo ei näytä kutsulinkiltä. Liitä koko linkki, https-alusta lähtien.",
  "openLink.wrongSite": "Tuo kutsulinkki on toiselle sivustolle, joten sitä ei voi avata täällä.",
  "openLink.noSecret": "Tuosta kutsulinkistä puuttuu #-merkin jälkeinen osa, joka on sen salaisuus. Jokin matkan varrella katkaisi sen — pyydä uusi.",

  // ── pairing
  "pairing.linkIsOnce": "Linkki toimii kerran, yhdelle henkilölle, ja on voimassa 24 h.",
  "pairing.comeBack": "Palaa tälle sivulle, kun olet lähettänyt linkin. Keskustelu avautuu tähän.",
  "pairing.shareText": "Jutellaan täällä yksityisesti. Ei tiliä, ei mitään asennettavaa.",
  "pairing.share": "Jaa linkki",
  "pairing.friendAway.title": "Ystäväsi ei ole vielä täällä.",
  "pairing.friendAway.body": "Kerro ystävällesi, että olet liittynyt. Keskustelu avautuu tähän, kun ystäväsi palaa haamuun.",
  "pairing.keepOpen.ghost": "Pidä tämä välilehti auki, kunnes ystäväsi on avannut sen. Haamu-tilassa tämä välilehti pitää hallussaan sinun puoltasi pariliitoksesta — jos suljet sen, kutsulinkkiä ei voi viedä loppuun ja tarvitsette kumpikin uuden.",
  "pairing.notDurable": "Tämä selain ei antanut tämän sivun tallentaa sinun puoltasi pariliitoksesta. Pidä tämä välilehti auki, kunnes pariliitos on valmis — jos se sulkeutuu, teidän molempien on aloitettava alusta.",
  "pairing.waiting": "Odotetaan, että ystäväsi avaa sen…",
  "pairing.step.preparing": "Valmistellaan kutsulinkkiä…",
  "pairing.step.finishing": "Viimeistellään",
  "pairing.step.checking": "Tarkistetaan kutsulinkkiä",
  "pairing.step.claiming": "Avataan sitä",
  "pairing.step.waitingOther": "Odotetaan toista henkilöä",
  "pairing.step.done": "Valmis",
  "pairing.inflight.made": "Kutsulinkkiä, jonka teit tällä välilehdellä, ei koskaan avannut kukaan. Se toimii kunnes sen aika loppuu, ja lakkaa sitten itsestään.",
  "pairing.inflight.opened": "Avasit jonkun kutsulinkin tällä välilehdellä, eikä pariliitos koskaan valmistunut. Mitään ei otettu käyttöön, eikä sitä linkkiä voi käyttää uudelleen.",
  "pairing.inflight.cancel": "Peruuta tuo kutsulinkki",
  "pairing.inflight.forget": "Tyhjennä tämä",
  "pairing.resume.made": "Tekemäsi kutsulinkki odottaa yhä, että joku avaisi sen, ja tämä selain sulkeutui ennen kuin niin kävi. Voit jatkaa siitä mihin jäätiin.",
  "pairing.resume.opened": "Avasit jonkun kutsulinkin, ja tämä selain sulkeutui ennen kuin pariliitos valmistui. Voit jatkaa siitä mihin jäätiin.",
  "pairing.resume.interruptedMade": "Tekemäsi kutsulinkki on yhä hyvä, ja tällä selaimella on yhä se mitä loppuun viemiseen tarvitaan. Voit jatkaa siitä mihin jäätiin.",
  "pairing.resume.interruptedOpened": "Avaamasi kutsulinkki on yhä hyvä, ja tällä selaimella on yhä se mitä loppuun viemiseen tarvitaan. Voit jatkaa siitä mihin jäätiin.",
  "pairing.resume.go": "Jatka",
  "pairing.sas": "Lue nämä kuusi numeroa ystävällesi.",
  "pairing.sasWhat": "Tämän keskustelun toisessa päässä olevalla henkilöllä on nämä samat [kuusi numeroa](six-digits). Varmista AIVAN VARMASTI, että se henkilö on ystäväsi eikä joku, joka varasti kutsun matkalta!",
  "pairing.copy": "Kopioi",
  "pairing.copyLink": "Kopioi kutsulinkki",
  "pairing.copied": "Kopioitu",
  "pairing.copyManually": "Valitse se ja kopioi",
  "pairing.toQr": "QR-koodi",
  "pairing.qr.hide": "Piilota QR-koodi",
  "pairing.qr.what": "Suuntaa ystäväsi kamera tähän. Tämä on sama kutsulinkki, joten se avautuu hänen puhelimessaan, ja se toimii yhä vain kerran.",
  "pairing.qr.room": "Se on ruudullasi, joten näytä ruutu ystävällesi ja piilota se heti kun hänen puhelimensa on avannut sen. Kutsulinkki toimii kerran: jos joku muu avaa sen ensin, ystäväsi ei enää pysty.",
  "pairing.toCode": "Ystäväni ei pysty avaamaan linkkiä",
  "pairing.toCodeConfirm": "haamu tekee 16 merkin koodin, jonka voit lukea ääneen tai lähettää tekstiviestillä.\n\nKutsulinkki lakkaa toimimasta. Haluatko tehdä koodin?",
  "pairing.code.isOnce": "Tämä koodi toimii kerran, yhdelle henkilölle — sille, joka syöttää sen ensimmäisenä. Se on voimassa 24 h. Lue se ystävällesi ääneen tai lähetä tekstiviestillä.",
  "pairing.code.spelling": "Koodin alla on jokaiselle merkille sana. Sano sanat kirjainten sijaan — B ja P kuulostavat puhelimessa samalta, sanat eivät.",
  "pairing.code.keep.kept": "Koodi toimii 24 h. Jos muutat mielesi tai luit sen väärälle henkilölle, peruuta se. Jos suljet tämän selaimen ennen kuin ystäväsi kirjoittaa sen, koodi toimii yhä loppuajan — seuraavan kerran kun kirjoitat AVAIMESI, voit jatkaa sen kanssa tai peruuttaa sen silloin.",
  "pairing.code.keep.ghost": "Pidä tämä välilehti auki, kunnes ystäväsi on kirjoittanut koodin. Haamu-tilassa tämä välilehti pitää hallussaan sinun puoltasi pariliitoksesta — jos suljet sen, koodia ei voi viedä loppuun ja tarvitsette kumpikin uuden.",
  "pairing.code.copy": "Kopioi koodi",
  "pairing.code.replacedLink": "Kutsulinkki on peruutettu. Tämä koodi avaa keskustelun nyt.",
  "pairing.code.step": "Valmistellaan koodia…",
  "pairing.cancel": "Peruuta",
  "pairing.cancelLink": "Peruuta tämä linkki",
  "pairing.answer.verified": "Aivan varmasti — se on ystäväni.",
  "pairing.answer.later": "En vielä — kysyn ystävältäni myöhemmin",
  "pairing.answer.wrong": "Tämä ei ole se henkilö, jonka halusin tavoittaa",
  // ⛔⛔⛔ D-182: näytetään molemmille osapuolille, joten se ei saa käskeä lähettämään —
  // vain kutsun tehnyt voi lähettää. Ennen: "aloita alusta ja lähetä uusi kutsu".
  // ⚠️ "kutsu", ei "kutsulinkki": tämä näyttö ei saa nimetä kumpaakaan §2:n salaisuutta.
  "pairing.wrongConfirm": "Poistetaanko tämä keskustelu?\n\nTämä poistaa sen täältä. Kutsu on joka tapauksessa käytetty — ystäväsi tavoittamiseen tarvitaan uusi kutsu, ja se on välitettävä toista tietä kuin tämä.",
  "pairing.tripwireTitle": "Joku muu avasi tämän kutsulinkin",
  "pairing.failureTitle": "Pariliitos ei valmistunut",
  "pairing.ownLinkTitle": "Tämä on sinun oma kutsulinkkisi",
  "pairing.pausedTitle": "Odotetaan yhä ystävääsi",
  "pairing.interruptedTitle": "Pariliitos keskeytyi",
  "pairing.failureUnknown": "Jokin meni vikaan ennen kuin pariliitos valmistui.",
  "pairing.interruptedUnknown": "Pariliitos pysähtyi ennen kuin se valmistui. Kutsulinkki on yhä hyvä ja tällä selaimella on yhä se mitä tarvitaan, joten voit jatkaa.",
  "pairing.tripwire": "Joku muu yritti avata tämän kutsulinkin. Keskustelu meni sille, joka vastasi ensin, eikä mikään täällä kerro, oliko se ystäväsi. Vertaile kuusi numeroa ennen kuin luotat tähän keskusteluun, ja poista se, jos ne eivät täsmää.",
  "pairing.failure.link_malformed": "Tämä kutsulinkki on vaillinainen — #-merkin jälkeinen osa puuttuu. Pyydä uusi.",
  "pairing.failure.code_malformed": "Koodissa on 16 merkkiä. Vertaa siihen, mitä ystäväsi luki — koodissa ei koskaan ole kirjaimia I tai L eikä numeroa 1, joten jokin sellainen on jotain muuta. Nolla siinä missä kuulit Oscarin on aivan oikein.",
  "pairing.failure.offer_unverified": "Se mitä palvelin tarjoaa, ei täsmää tämän kutsulinkin kanssa. Älä jatka: tämä on joko vioittunut kutsulinkki tai palvelin, joka työntää väliin jotain omaansa.",
  "pairing.failure.commitment_mismatch": "Palvelin lähetti jotain, mitä tämä kutsulinkki ei luvannut. Jokin sekaantuu tähän kutsuun. Älä yritä uudelleen — pyydä uusi linkki toista kanavaa pitkin.",
  // ⛔⛔ D-182: *"aloita alusta"* pyysi lukijaa tekemään sen, mitä vain linkin tehnyt
  // voi tehdä. Lukijalla on kutsulinkki eikä mitään muuta. Ja viestin vieminen on tässä
  // ainoa tie: kutsun tehnyt laite ei voi enää saada tätä tietoonsa (D-181).
  "pairing.failure.already_claimed": "Joku muu avasi tämän kutsulinkin ennen sinua, ja hänellä on sen sisältämä salaisuus. Pyydä uusi kutsulinkki siltä, joka lähetti tämän — mieluiten toista kanavaa pitkin — ja kerro hänelle, että tämä oli jo avattu, kun sait sen.",
  "pairing.failure.own_link": "Teit tämän kutsulinkin toisella laitteellasi, ja vain se laite voi saattaa sen loppuun: se mitä siihen tarvitaan ei koskaan poistu linkin tehneeltä laitteelta. Avaa tämä kutsulinkki siellä tai tee tähän uusi.",
  "pairing.failure.own_channel": "Tämä kutsulinkki teki keskustelun, joka sinulla jo on, joten se keskustelu on nyt auki tässä. Yksi kutsulinkki tekee yhden keskustelun, ja tämä on jo tehnyt sen.",
  "pairing.failure.invite_unrecorded": "Mitään ei luotu. Tämä laite ei pystynyt ensin merkitsemään muistiin, että kutsulinkki on sinun, ja ilman sitä merkintää muut laitteesi voisivat luulla omaa kutsulinkkiäsi jonkun toisen linkiksi. Yritä uudelleen.",
  // ⚠️ D-182: näytetään molemmille osapuolille, joten se ei saa nimetä tekoa, jonka vain
  // toinen voi tehdä. Ennen: "luo uusi".
  "pairing.failure.claim_forged": "Tämän kutsulinkin otti jokin, joka ei pystynyt todistamaan tulleensa linkistä. Mitään ei siepattu, mutta linkki on käytetty — tähän pariliitokseen tarvitaan uusi kutsulinkki.",
  "pairing.failure.expired": "Kutsulinkin aika loppui ennen kuin pariliitos valmistui.",
  "pairing.failure.not_found": "Tällä kutsulinkillä ei ole enää pariliitosistuntoa.",
  "pairing.failure.still_waiting": "Kukaan ei ole vielä avannut tätä kutsulinkkiä, joten tämä sivu lakkasi odottamasta. Itse kutsulinkki on yhä hyvä, ja voit jatkaa milloin tahansa ystäväsi ollessa valmis.",
  "pairing.failure.offline": "Yhteys katkesi ennen kuin pariliitos valmistui. Mitään ei menetetty — kutsulinkki on yhä hyvä ja tällä selaimella on yhä se mitä tarvitaan, joten voit jatkaa kun olet taas verkossa.",
  "pairing.failure.rate_limited": "Liian monta yritystä tästä verkosta viime tunnin aikana. Tämä on roskapostiraja, ei vika — odota hetki ja yritä uudelleen.",
  "pairing.failure.server_state": "Palvelin ei ottanut tätä pariliitoksen vaihetta vastaan. Mitään ei otettu käyttöön — aloita alusta uudella kutsulinkillä.",

  // ── panic
  "panic.control": "Poista jokainen keskustelu kaikkialta",
  "panic.placeholder": "AVAIMESI",
  "panic.ask": "Kirjoita AVAIMESI vahvistukseksi. Tätä ei voi perua.",
  "panic.reach": "Tämä poistaa itse keskustelulistasi, joten jokainen laitteesi, joka sen jälkeen kysyy sitä palvelimelta, pudottaa ne. Laite joka on sammutettu, poissa verkosta tai vain jatkaa jo hallussaan olevia keskusteluja, ei ehkä koskaan kysy — ja siihen asti se näyttää yhä sen mitä sillä oli.",
  "panic.keeps": "Poistettujen keskustelujen päivämäärät tallennetaan AVAIMESI taakse. Niitä ei näytetä millään ruudulla.",
  "panic.otherSide": "Lopetusilmoitus lähetetään jokaiselle, jonka kanssa puhuit. Tämä ei poista mitään heidän laitteiltaan eikä pysäytä mitään, mikä on jo matkalla heille.",
  "panic.survives": "AVAIMESI toimii tämän jälkeenkin ja avaa tyhjän listan. Tämä poistaa keskustelut, ei AVAINTASI.",
  "panic.done": "Keskustelusi on poistettu listalta.",
  "panic.cleared": "Tämä laite on tyhjennetty.",
  "panic.toldNone": "Keskustelut poistettiin. Lopetusilmoitusta ei saatu lähetettyä, ja heidän kopionsa ovat yhä auki heidän laitteillaan.",
  "panic.fromGate": "Poista kaikki keskusteluni",

  // ── primitives
  "primitives.missing": "Tämä selain ei osaa yhtä niistä salauksen lajeista, joiden varaan tämä sovellus on rakennettu, eikä sen korvaajaa saatu ladattua.",
  "primitives.what": "Selaimen päivittäminen tai sivun avaaminen toisessa selaimessa yleensä riittää. Mitään ei ole lähetetty, eikä mitään tällä laitteella jo olevaa ole muutettu.",

  // ── start, invited, keep (D-203)
  "start.title": "Lähetä linkki. Ala jutella.",
  "start.lead": "Yksityinen keskustelu yhden ystävän kanssa. Ei tiliä, ei puhelinnumeroa, ei sähköpostia, ei mitään asennettavaa.",
  "start.go": "Aloita yksityinen keskustelu",
  "start.withKey": "Avaa AVAIMELLANI",
  "start.promise": "Vain sinä ja ystäväsi voitte lukea viestit. Viestit poistuvat itsestään 24 h kuluttua.",
  "start.noScript": "haamu tarvitsee JavaScriptin, ja se on poissa käytöstä tässä selaimessa.",

  // §7.5.4, the browser that remembers. Hannu approved these on 31.12.2026.
  "keep.title": "Haluatko säilyttää tämän keskustelun?",
  "keep.what": "Nyt se on vain tässä selaimessa. haamu on tehnyt sinulle 8 salaista sanaa. Tallenna ne, niin keskustelu palaa, vaikka tämä laite katoaisi.",
  "keep.show": "Näytä 8 sanaani",
  "keep.notNow": "Ei nyt",
  "keep.menu": "Tallenna 8 sanaani",
  "keep.words.title": "Nämä 8 sanaa ovat AVAIMESI",
  "keep.words.lead": "Kirjoita ne ylös tai tallenna ne salasanojen hallintaohjelmaan. Ne tuovat keskustelusi takaisin millä tahansa laitteella.",
  "keep.words.once": "Kun olet tallentanut ne, haamu ei näytä niitä enää.",
  "keep.words.old": "Vanhat viestit eivät palaa, vain keskustelusi ja yhteystietosi.",
  "keep.words.nobody": "Meillä ei ole AVAINTASI, emmekä voi auttaa sinua, jos hukkaat sen.",
  "keep.words.go": "Olen tallentanut AVAIMENI",
  "keep.two.title": "Kirjoita kaksi sanoistasi",
  "keep.two.lead": "Katso ne sieltä, mihin tallensit ne.",
  "keep.two.only": "haamu kysyy vain kahta. Tarkista muut kuusi itse ennen kuin jatkat.",
  "keep.two.server": "Keskustelulistasi menee silloin palvelimelle salattuna. Vain AVAIMESI avaa sen.",
  "keep.two.go": "Tallenna keskustelulistani",
  "keep.two.back": "Näytä sanat uudelleen",
  "keep.saving": "Tallennetaan keskustelulistaasi…",
  "keep.saved": "Keskustelulistasi on tallennettu. 8 sanaasi avaavat keskustelusi millä tahansa laitteella.",
  "keep.listTitle": "Et ole vielä tallentanut 8 sanaasi",
  "keep.listWhat": "Keskustelusi ovat vain tässä selaimessa. Jos sen tiedot tyhjennetään, ne menetetään lopullisesti.",
  "keep.failTitle": "Keskustelulistaasi ei ole vielä tallennettu",
  "keep.failWhat": "Keskustelusi toimivat täällä kuten ennenkin, ja tällä selaimella on yhä 8 sanaasi. haamu yrittää uudelleen, kun avaat sen seuraavan kerran.",
  "keep.elsewhere": "Keskustelulistasi tallennettiin toisella välilehdellä. haamu ei näytä 8 sanaa enää.",
  "pin.offer": "Haluatko PIN-numeron?",
  "pin.without": "Ilman PIN-numeroa jokainen, joka käyttää tätä selainta, näkee keskustelusi.",
  "pin.withOne": "Jos valitset PIN-numeron, haamu peittää näytön, kun olet ollut poissa. PIN-numerosi näyttää keskustelusi uudelleen.",
  "pin.forgot": "Jos unohdat PIN-numerosi, 8 sanaasi avaavat keskustelusi.",
  "start.shared": "Keskustelu säilyy tässä selaimessa. Jos muutkin käyttävät tätä laitetta, valitse Haamu-tila.",
  "inapp.title": "Avaa tämä linkki omassa selaimessasi",
  "inapp.what": "Tämä sivu on auki toisen sovelluksen sisällä, eikä keskustelusi välttämättä säily siellä. Kopioi linkki ja avaa se selaimessa, jota tavallisesti käytät.",
  "inapp.first": "Tee tämä ennen kuin liityt: linkki toimii vain kerran.",
  "inapp.copy": "Kopioi linkki",
  "inapp.here": "Liity silti täällä",
  "here.silent": "haamu ei saa nyt auki tämän selaimen keskusteluja. Mitään ei ole poistettu. Sulje muut haamun välilehdet ja yritä uudelleen. Jos olet tallentanut 8 sanaasi, voit avata keskustelusi myös niillä.",
  "here.again": "Yritä uudelleen",
  "here.mine": "Takaisin keskusteluihini",
  "here.noStore": "Tämä selain ei anna haamun tallentaa mitään, joten keskustelua ei voi säilyttää täällä. Käytä Haamu-tilaa tai avaa haamu toisessa selaimessa.",
  "here.otherKey": "Avaa toisella AVAIMELLA",
  "here.otherKeyNote": "Tämän selaimen keskustelut säilyvät. Ne palaavat, kun avaat haamun seuraavan kerran.",
  "here.server": "Keskustelulistasi on vain tässä selaimessa. Kun tallennat 8 sanaasi, lista menee myös palvelimelle, salattuna AVAIMESI alle.",
  "roster.failure.list_unreadable": "haamu ei pysty lukemaan keskustelulistaasi. Lista on vain tässä selaimessa, koska 8 sanaa ei ole tallennettu. Sulje tämä sivu, avaa haamu uudelleen ja yritä vielä kerran. Jos tämä toistuu, keskusteluja ei saa takaisin, ja voit vain poistaa ne ja aloittaa alusta.",
  "roster.failure.list_gone": "Keskustelusi poistettiin tämän selaimen toisella välilehdellä, joten täällä ei tallennettu mitään.",
  "roster.failure.list_not_stored": "Tämä selain ei saanut muutosta tallennettua, joten mitään ei muutettu. Laitteen tila voi olla lopussa. Vapauta tilaa ja yritä uudelleen.",
  "roster.failure.identity_ended": "Keskustelusi poistettiin tämän selaimen toisella välilehdellä, joten täällä ei tallennettu mitään.",
  "pairing.code.keep.remembered": "Koodi toimii 24 h. Jos muutat mielesi tai luit sen väärälle henkilölle, peruuta se. Voit sulkea tämän selaimen. Kun avaat haamun täällä uudelleen, se jatkaa koodin kanssa.",
  "pairing.second": "Sinulla on keskustelu, jonka aloittaminen on vielä kesken. Jos jatkat, se peruutetaan ja sen kutsulinkki lakkaa toimimasta. Jatketaanko?",
  "ending.unsaved.control": "Poista keskusteluni tästä selaimesta",
  "ending.unsaved.ask": "Tämä poistaa kaikki keskustelusi lopullisesti. Et ole tallentanut 8 sanaasi, joten mikään ei tuo keskusteluja takaisin.",
  "ending.unsaved.tell": "haamu yrittää kerran kertoa ystävillesi, että lopetit keskustelun. Heille jäävät heidän omat kopionsa.",
  "ending.unsaved.other": "Tässä selaimessa on myös keskusteluja, joiden 8 sanaa ei ole tallennettu. Nekin poistetaan lopullisesti.",
  "ending.unsaved.server": "Keskustelusi poistettiin täältä. Palvelin ei vastannut, joten salattu keskustelulistasi voi olla siellä yhä. Voit tyhjentää sen 8 sanallasi: paina etusivulla ”Poista kaikki keskusteluni”.",
  "ending.unsaved.done": "Et ollut tallentanut 8 sanaasi, joten mikään ei tuo keskusteluja takaisin.",

  "invited.title": "Sinut on kutsuttu yksityiseen keskusteluun",
  "invited.lead": "Ei tiliä, ei puhelinnumeroa, ei sähköpostia, ei mitään asennettavaa.",
  "invited.go": "Liity keskusteluun",
  "invited.withKey": "Liity AVAIMELLANI",
  "invited.what": "Mikä haamu on?",
  "invited.ghost": "Liity Haamu-tilassa",

  // ── product
  "product.name": "haamu",
  "product.gloss": "",
  "product.endedTitle": "haamu — loppunut",
  "product.what.0": "haamu on **turvallinen viestisovellus**. Siinä ei ole **tilejä, käyttäjätunnuksia eikä salasanoja**. Se ei koskaan kysy puhelinnumeroasi tai sähköpostiosoitettasi.",
  "product.what.1": "haamu tekee sinulle salaisen [AVAIMEN](key): **8 sanaa**. Tallenna se, kun haamu näyttää sen sinulle, sillä vain sillä saat keskustelusi ja yhteystietosi takaisin, jos ne katoavat tästä selaimesta. Meillä sitä ei ole, emmekä voi auttaa sinua, jos hukkaat sen.",
  "product.what.2": "Uuden keskustelun aloitat lähettämällä [kutsulinkin](invite-link), jonka voi **avata vain kerran**. Keskustelusi säilyvät tässä selaimessa, ja AVAIN tuo ne takaisin toisella laitteella. Viestit poistuvat itsestään 24 h kuluttua.",
  "product.what.3": "Kun keskustelu on alkanut, vain sinä ja ystäväsi voitte lukea sen. [Palvelin](server) **ei pysty lukemaan sitä**.",

  // ── roster
  "roster.failure.access_rule": "Olet jo tarkistanut viime tunnin aikana. Voit tarkistaa kerran tunnissa. Toisella laitteella tehty muutos saapuu myös itsestään seuraavan kerran, kun lisäät, nimeät uudelleen tai poistat keskustelun täällä.",
  "roster.failure.not_found": "Tuota AVAINTA ei löydy. Tarkista mitä kirjoitit ylös ja yritä uudelleen — tämä ei luo uutta.",
  "roster.failure.identity_exists": "Tuo AVAIN on jo olemassa. Avaa se sen sijaan, että ottaisit käyttöön uuden.",
  "roster.failure.rate_limited": "Liian monta yritystä tästä verkosta. Odota tunti ja yritä uudelleen.",
  "roster.failure.stale": "Palvelin tarjosi vanhempaa keskustelulistaa kuin tämä laite on jo nähnyt. Näin ei pitäisi käydä. Täällä ei ole muutettu mitään; yritä myöhemmin uudelleen äläkä muodosta mitään pariliitosta uudelleen kanavaa pitkin, josta et ole varma.",
  "roster.failure.offline": "Palvelimelta ei tullut vastausta. Mitään ei muutettu — tarkista yhteytesi ja yritä uudelleen.",
  "roster.failure.conflict": "Toinen laitteesi muutti listaa samaan aikaan. Täällä ei muutettu mitään — odota hetki ja yritä uudelleen.",
  "roster.failure.roster_full": "Keskustelulistasi on täynnä. Poista keskustelu jota et enää tarvitse, niin uudelle tulee tilaa — listan koko on kiinteä, ja jokaisesta poistosta jää merkintä AVAIMESI taakse.",
  "roster.failure.storage_full": "Palvelin on täynnä eikä ota juuri nyt vastaan mitään uutta. Mitään ei menetetty — yritä myöhemmin uudelleen.",
  "roster.failure.unauthorized": "Palvelin ei hyväksynyt tämän laitteen allekirjoitusta, eikä kello selitä sitä. Mitään ei muutettu.",
  "roster.failure.server_state": "Palvelin ei ottanut tätä vastaan. Mitään ei muutettu — yritä hetken kuluttua uudelleen.",

  // ── server
  "server.cannotRead": "Viestit menevät palvelimelle salattuina. Palvelimella on 3 asiaa: [postilaatikko](mailbox) eli luotu tunnusnumero, yksi julkinen arvo ja salattu viesti. Mikään, millä sen voisi avata, ei koskaan päädy palvelimelle, joten se ei pysty lukemaan keskusteluasi.",
  "server.whenItGoes": "Viesti poistetaan palvelimelta sillä hetkellä, kun vastaanottajan laite on hakenut sen. Kaikkea hakematta jäänyttä säilytetään vähintään 7 päivää, ja se poistetaan, kun postilaatikko kierrätetään — 14 päivää sen jälkeen, kun postilaatikko luotiin.",
  "server.list": "Keskustelulistasi säilytetään myös palvelimella, salattuna AVAIMESI alle ja arkistoituna numeron alle. Ei puhelinta, ei nimeä, ei sähköpostiosoitetta — eikä palvelin pysty lukemaan sitäkään.",
  "server.metadata": "Palvelin näkee, että jokin postilaatikko — luotu tunnusnumero — vastaanotti jonkin kokoisen salatun viestin jollain hetkellä. Se on [metatietoa](metadata): ei luettavaa tekstiä, ei nimeä, ei sähköpostiosoitetta. Jokaisen viestejä välittävän palvelimen on tiedettävä ainakin tuon verran.",
  "server.ghostAdds": "Tässä tilassa tuohon listaan ei kirjoiteta mitään, joten palvelimen tietokannassa ei ole mitään, mikä yhdistäisi tämän keskustelun mihinkään henkilöllisyyteesi.",

  // ── tabs
  "tabs.blocked": "Tämän sovelluksen toinen välilehti on auki ja pitää hallussaan vanhempaa versiota paikallisesta tallennustilastasi. Sulje muut välilehdet ja lataa tämä uudelleen.",
  "tabs.upgraded": "Tästä sovelluksesta avattiin uudempi versio toisella välilehdellä, ja se tarvitsee tämän päästämään irti paikallisesta tallennustilastasi. Lataa sivu uudelleen jatkaaksesi.",
  "tabs.endedElsewhere": "Tämän selaimen toinen välilehti poisti viestisi ja unohti AVAIMEN, joten tämäkin unohti.",
  "tabs.endConfirmed": "Valmis. Viestisi on poistettu tämän selaimen jokaiselta välilehdeltä.",
  "tabs.endUnconfirmed": "Lopetettu tällä välilehdellä. Tämä selain ei pystynyt varmistamaan, että jokainen muu tämän sovelluksen välilehti olisi tehnyt saman — jos niitä on auki, sulje ne.",
  "tabs.dormantTitle": "Tämä on jo auki",
  "tabs.dormantBody.0": "Tämä on jo auki tämän selaimen toisella välilehdellä. Kaikki viestit saapuvat sinne.",
  "tabs.dormantBody.1": "Vain yksi paikka voi pyörittää sitä kerrallaan. Jos löydät sen toisen välilehden, jatka siellä — muuten siirrä se tänne.",
  "tabs.useHere": "Siirrä keskustelu tälle välilehdelle",
  "tabs.dormantWhy": "Kummassakaan tapauksessa ei mene mitään hukkaan. Tämän selaimen jokainen välilehti lukee samaa tallennettua kopiota.",

  // ── terms
  "terms.cover-when.label": "5/30 min",
  "terms.cover-when.title": "Peittäminen",
  "terms.cover-when.body.0": "5 min jos haamu-sivu EI ole päällimmäisenä.",
  "terms.cover-when.body.1": "30 min jos haamu-sivu ON päällimmäisenä ja näkyvissä.",
  "terms.key.label": "AVAIN",
  "terms.key.title": "Sinun AVAIMESI",
  "terms.key.body.0": "Se on 8 lyhyttä sanaa, jotka arvotaan tällä laitteella sillä hetkellä kun otat sen käyttöön. Ne lukitsevat keskustelusi ja yhteystietosi.",
  "terms.key.body.1": "Itse sanat eivät koskaan lähde tältä laitteelta. Yksi niistä laskettu numero kyllä matkustaa: sen alle palvelin arkistoi keskustelulistasi, jotta muut laitteesi löytävät sen. Sitä numeroa ei voi muuttaa takaisin sanoiksesi.",
  "terms.key.body.2": "AVAIN isoin kirjaimin tarkoittaa aina näitä sinun sanojasi.",
  "terms.key.body.3": "Sen takana ei ole tiliä, ei sähköpostiosoitetta eikä mitään tapaa nollata sitä. Jos hukkaat sen, keskustelusi aukeavat vain selaimessa, jossa ne ovat yhä tallella, emmekä me voi tuoda niitä takaisin.",
  "terms.invite-link.label": "kutsulinkki",
  "terms.invite-link.title": "Kutsulinkki",
  "terms.invite-link.body.0": "Se on verkko-osoite, jonka perässä on salaisuus. Salaisuus on #-merkin jälkeinen osa, eivätkä selaimet koskaan lähetä sitä osaa palvelimelle — niinpä kutsulinkki voi kulkea palvelimen kautta ilman että palvelin saa tietää mitä siinä on.",
  "terms.invite-link.body.1": "Yksi henkilö voi avata sen, kerran, 24 h kuluessa. Avaaminen on se, mikä muodostaa keskustelun. Avaamisen jälkeen se ei enää toimi.",
  "terms.invite-link.body.2": "Se joka avaa sen ensimmäisenä, on se jonka kanssa lopulta puhut. Kutsulinkki ei voi tarkistaa ihmistä puolestasi. Kysy siis ystävältäsi jotain toista tietä, mitkä kuusi numeroa hänellä on.",
  "terms.invite-link.body.3": "Lähetä se niin kuin tavallisestikin puhut sen henkilön kanssa.",
  "terms.invite-link.body.4": "Jos linkki ei tavoita ystävääsi lainkaan, on olemassa puhuttu versio — 16 merkkiä, jotka voit lukea puhelimessa tai lähettää tekstiviestillä. Painike sitä varten on siinä näkymässä, jossa kutsulinkki näytetään.",
  "terms.server.label": "palvelin",
  "terms.server.title": "Mitä palvelimella on",
  "terms.server.body.0": "Viestit salataan laitteellasi ennen kuin ne lähtevät minnekään, ja puretaan ystäväsi laitteella. Välissä palvelimella on postilaatikko — luotu tunnusnumero — yksi julkinen arvo, joka jäi keskustelun muodostamisesta, ja itse salattu viesti.",
  "terms.server.body.1": "Mikään, millä sen voisi purkaa, ei koskaan päädy palvelimelle. Jos joku varastaisi palvelimen, siellä ei yksinkertaisesti ole mitään, millä viestin lukisi.",
  "terms.server.body.2": "Viesti poistetaan sillä hetkellä, kun ystäväsi laite on hakenut sen ja ilmoittanut siitä. Kaikkea hakematta jäänyttä säilytetään vähintään 7 päivää, ja se poistetaan, kun postilaatikko kierrätetään — 14 päivää sen jälkeen, kun postilaatikko luotiin.",
  "terms.server.body.3": "Keskustelulistasi säilytetään myös palvelimella, jotta muut laitteesi löytävät sen. Se on salattu AVAIMESI alle ja arkistoitu numeron alle — ei puhelinta, ei nimeä, ei sähköpostiosoitetta — eikä palvelin pysty lukemaan sitäkään.",
  "terms.mailbox.label": "postilaatikko",
  "terms.mailbox.title": "Postilaatikko",
  "terms.mailbox.body.0": "Luotu tunnusnumero: sitä ei lasketa nimestäsi, puhelinnumerostasi, sähköpostiosoitteestasi tai mistään muustakaan sinun tiedostasi. Se on paikka johon viesti jätetään, eikä se yksinään merkitse mitään.",
  "terms.mailbox.body.1": "Jokainen keskustelu siirtyy uuteen postilaatikkoon 7 päivän välein, jottei yksi numero seuraa keskustelua sen koko eliniän ajan.",
  "terms.metadata.label": "metatieto",
  "terms.metadata.title": "Mitä metatieto tässä tarkoittaa",
  "terms.metadata.body.0": "Metatieto tarkoittaa sitä, että jotain sanottiin — ei sitä mitä sanottiin. Tässä tapauksessa: että jokin postilaatikko (tunnusnumero) vastaanotti tietyn kokoisen salatun viestin tiettynä hetkenä.",
  "terms.metadata.body.1": "Palvelimen on tiedettävä, mihin viesti laitetaan ja milloin se saapui, tai se ei pysty toimittamaan sitä. Mutta toimitusosoite on luotu numero, joka vaihtuu jatkuvasti, ja itse viesti on salattu jollain, joka on vain sinun ja ystäväsi laitteella.",
  "terms.metadata.body.2": "Mitä siinä ei ole: ei luettavaa tekstiä, ei nimeä, ei sähköpostiosoitetta, ei puhelinnumeroa. Se joka lukee kaiken mitä palvelimella on, saa tietää että numeroitu postilaatikko oli tiistaina vilkas.",
  "terms.metadata.body.3": "Kuinka kauan: merkintä viestistä poistetaan yhdessä viestin kanssa — sillä hetkellä kun ystäväsi laite hakee sen, tai 14 päivää postilaatikon tekemisen jälkeen, kumpi tulee ensin. Postilaatikon numero itse säilyy nuo 14 päivää joka tapauksessa.",
  "terms.six-digits.label": "kuusi numeroa",
  "terms.six-digits.title": "Miksi kuusi numeroa",
  "terms.six-digits.body.0": "Jokaisen valmiin keskustelun molemmissa päissä näkyy aina samat kuusi numeroa. Tämä on tarkistus siitä, että toista ruutua pitelevä henkilö on se ystävä, jonka halusit tavoittaa.",
  "terms.six-digits.body.1": "Kysy ystävältäsi jotain toista tietä: äänellä, kasvokkain tai missä tahansa mistä olet varma. Ei samaa reittiä, jota kutsu kulki.",
  "terms.six-digits.body.2": "Sellaisten kysymysten esittäminen täällä, joihin vain ystäväsi osaisi vastata, on jonkin arvoista, ja se on heikompaa kuin miltä tuntuu — myös ystäväsi tunteva osaa vastata niihin.",

  // ── unlock
  "unlock.ask": "Kirjoita AVAIMESI.",
  "unlock.working": "Avataan — tämä vie hetken.",
  "unlock.why": "AVAIMESI ajetaan Argon2id-laskennan läpi 128 MiB:n muistilla, jotta keskustelusi aukeavat. Vanhalla puhelimella siihen menee noin sekunti joka kerta kun kirjoitat AVAIMESI.",
  "unlock.placeholder": "AVAIMESI",
  "unlock.notFound": "Tuota AVAINTA ei löydy. Tarkista mitä kirjoitit ylös ja yritä uudelleen — tämä ei luo uutta.",
  "unlock.exists": "Tuo AVAIN on jo olemassa. Avaa se sen sijaan, että ottaisit käyttöön uuden.",
  "unlock.memory": "Tämän laitteen teho tai muisti ei riitä AVAIMESI avaamiseen.",
  "unlock.rateLimited": "Liian monta yritystä tästä verkosta. Odota tunti ja yritä uudelleen.",
  "unlock.unknown": "Jokin meni vikaan, eikä tämä laite osannut kertoa mikä.",
  // ⛔⛔ D-170. Sama pari kuin `ending.thoroughConfirm`ssa: molemmat nollaavat saman
  // tarkistuksen, joten toisen lauseen sanat ovat tarkoituksella samat kuin siellä.
  "unlock.damaged.body": "Tässä selaimessa on tälle AVAIMELLE jotain, mitä se ei saa auki. Juuri sen avulla tämä laite huomaa vanhentuneen keskustelulistan, joten se ei jatka ilman sitä.",
  "unlock.damaged.note": "Kun poistat sen, pääset avaamaan normaalisti. Se nollaa tarkistuksen, joka huomaisi vanhentuneen keskustelulistan. Itse listasi on turvassa AVAIMESI takana ja palaa, kun kirjoitat sen.",
  "unlock.damaged.control": "Poista se ja avaa",
  "roster.failure.record_unreadable": "Tässä selaimessa on tälle AVAIMELLE jotain, mitä se ei saa auki. Juuri sen avulla tämä laite huomaa vanhentuneen keskustelulistan, joten se ei jatka ilman sitä.",

  "unlock.stale": "Palvelin tarjosi vanhempaa keskustelulistaa kuin tämä laite on jo nähnyt. Näin ei pitäisi käydä. Täällä ei ole muutettu mitään; yritä myöhemmin uudelleen äläkä muodosta mitään pariliitosta uudelleen kanavaa pitkin, josta et ole varma.",

  // ── verification
  "verification.ask": "Onko tämä varmasti ystäväsi?",
  "verification.unverified": "Ette ole vielä vertailleet kuutta numeroa.",
  "verification.how": "Vertailkaa niitä puhelimessa tai kasvokkain. Älä kirjoita niitä tähän keskusteluun.",
  "verification.tripwireTitle": "Joku muu avasi tämän keskustelun kutsulinkin",
  "verification.tripwire": "Joku muu kuin ystäväsi sai tämän kutsulinkin ja yritti käyttää sitä. Keskustelu meni sille, joka vastasi ensin, eikä mikään täällä kerro, onko tämä ystäväsi.\n\nVertaile [kuusi numeroa](six-digits) ystäväsi kanssa ääneen. Jos ne täsmäävät, tämä on ystäväsi. Jos eivät täsmää, poista tämä keskustelu ja muodosta pariliitos uudelleen uudella kutsulinkillä, joka lähetetään eri tavalla.\n\nTämä ilmoitus säilyy, kunnes keskustelu poistetaan. Numeroiden vertailu ei poista sitä: se kertoo, kuka on toisessa päässä — ei sitä, ettei kukaan muu ole koskaan pitänyt kutsulinkkiä hallussaan.",
  "verification.check": "Vertaile",
  "verification.checkLater": "Nämä ovat samat kuusi numeroa kuin keskustelun alkaessa. Lue ne ystävällesi ja vertailkaa.",
  "verification.matched": "Ne ovat samat",
  "verification.notNow": "Ei nyt",
  "verification.verified": "Kuusi numeroa vertailtu.",
};

/**
 * "1 keskustelu" / "3 keskustelua" — a count and its noun.
 *
 * ⚠️⚠️ THIS IS WHY THE FINNISH NEEDED FUNCTIONS AT ALL, and it is the half of D-153 that
 * cost the most. English has one plural rule and it is a suffix, so *"3 conversations"*
 * and *"1 conversation"* differ by an s. **A Finnish numeral changes the CASE of the noun
 * after it**: one takes the nominative, everything else takes the partitive singular —
 * *1 keskustelu*, *3 keskustelua*, *17 keskustelua*. Spelled out, the old translation
 * could dodge this by writing the whole phrase; a digit cannot inflect, so the noun has to
 * carry it. ⭐ Getting the case wrong in Finnish is not a style slip, it is a different
 * sentence.
 *
 * ⚠️ The verb does NOT follow. *1 keskustelu puuttuu* and *3 keskustelua puuttuu* — Finnish
 * does not agree a verb with a numeral subject, where English moves *is* to *are*. So a
 * sentence that branches in English may not branch here, and one that does not may.
 */
const count = (n, yksikkö, monikko) => `${n} ${n === 1 ? yksikkö : monikko}`;

/**
 * A measured offset, in the unit a person would say it in.
 *
 * ⚠️⚠️ AND THE CASE RULE IS THE OTHER WAY ROUND FROM `count`, which is exactly the kind of
 * thing that makes machine translation of this file wrong. A counted noun takes the
 * nominative at one; an amount BEFORE a postposition takes the GENITIVE at one and the
 * partitive above it: *kello on 1 minuutin edellä*, *kello on 3 minuuttia edellä*. Two
 * rules, one language, and the digit is what forces both of them into the open.
 */
const offset = (seconds) => {
  const s = Math.abs(seconds);
  const [n, yksikkö, monikko] =
    s >= 3600 ? [Math.round(s / 3600), "tunnin", "tuntia"] : [Math.round(s / 60), "minuutin", "minuuttia"];
  return `${n} ${n === 1 ? yksikkö : monikko}`;
};

/**
 * The thirteen sentences the product assembles while it is running, in Finnish.
 *
 * ⚠️ SAME PATHS, SAME ARGUMENTS, SAME ORDER as `copy.js`. `test/copy-fi.mjs` renders both
 * modules over `test/samples.mjs` and compares them branch by branch, so a Finnish
 * function that takes its arguments in the other order is a build failure rather than a
 * sentence about the wrong number.
 *
 * ⚠️⚠️ THE ONLY INTERPOLATION IS OF ARGUMENTS. Constants are written out here as they are
 * in `FI` above — *16 merkistä*, not `${CODE_CHARS}` — and the gate holds them to the
 * English rendering of the same branch. See the note at the head of this file.
 */
export const FI_BUILT = {
  // ⚠️⚠️ THESE FOUR ARE FUNCTIONS AND THEREFORE BELONG HERE, NOT IN `FI` ABOVE.
  // `finnishByKey()` reads plain strings from `FI` and built sentences from this
  // object; a function left in `FI` is not read at all, so the Finnish silently does
  // not exist and the English shows through. The suite caught it — `no Finnish is
  // left for a sentence that is gone` and D-153's number check both named all four.
  //
  // ⚠️ CHECKED AGAINST THE ENGLISH, WHICH HAS ALREADY PASSED THE RULE, rather than
  // against a Finnish reading of what the build line ought to say. "kysytään
  // palvelimelta" is *is being asked from the server*; "ei saatu yhteyttä" is
  // *contact was not obtained*, which is what "could not reach" claims and no more.
  "diagnostics.proofAt": (ms, bits) => `${ms} ms, ${bits} bittiä`,
  "diagnostics.build.asking": (id) => `${id}, kysytään palvelimelta`,
  "diagnostics.build.failed": (id) => `${id}, palvelimeen ei saatu yhteyttä vertailua varten`,
  "diagnostics.build.current": (id) => `${id}, nykyinen versio`,
  "diagnostics.build.stale": (id, served) =>
    `${id} — VANHA. Palvelimella on ${served}. Lataa tämä sivu uudelleen.`,
  // ── pin
  // ⚠️ SUOMESSA "yritys" TAIPUU SÄÄNNÖLLISESTI, joten englannin epäsäännöllinen
  // try/tries ei toistu tässä — mutta yksikkö ja monikko kirjoitetaan silti erikseen,
  // koska partitiivi eroaa: *1 yritys* ja *3 yritystä*.
  "pin.wrongLeft": (n) =>
    n === 1
      ? `Väärä PIN. Vielä ${n} yritys ennen kuin haamu kysyy AVAINTASI.`
      : `Väärä PIN. Vielä ${n} yritystä ennen kuin haamu kysyy AVAINTASI.`,
  "pin.digit": (i, n) => `Numero ${i} / ${n}`,

  // ── chat
  "keep.two.word": (n) => `Sana ${n}`,
  "keep.two.wrong": (n) => `Sana ${n} ei ole oikein. Tarkista, mitä tallensit, ja yritä uudelleen.`,
  "chat.unreadable": (reason) => `Saapui viesti, jota ei voitu lukea (${reason}).`,

  // ⭐⭐ THE SINGULAR SAYS LESS THAN THE ENGLISH DOES, BY HANNU'S RULING, and it is the one
  // change he made on his read of these thirteen: *"This does not need siinä."* The English
  // says *"until you send a message in it"* and the Finnish now stops at *lähetät viestin* —
  // because at one conversation there is nowhere else the message could go, and Finnish does
  // not need the locative to say so. ⚠️ The plural keeps *kussakin niistä*: at three, "send a
  // message" without "in each of them" is a different instruction.
  //
  // ⚠️ SO THE TWO BRANCHES ARE NOT A TRANSLATION OF THE SAME SHAPE, and that is correct
  // rather than an oversight — a sentence that mirrors the English clause for clause is a
  // sentence written in English with Finnish words.
  "chat.reconnect.some": (n) =>
    n === 1
      ? `${n} keskustelu ei voi vastaanottaa, ennen kuin lähetät viestin.`
      : `${n} keskustelua ei voi vastaanottaa, ennen kuin lähetät kussakin niistä viestin.`,

  // ── deletion
  "deletion.confirmOne": (name) =>
    `Poistetaanko “${name}” kaikkialta?\n\n` +
    "Tämä poistaa sen jokaiselta laitteeltasi, eikä sitä voi perua. Toiselle henkilölle jää hänen oma kopionsa.",

  // ⭐ §7.3.1a's quarantine notice, and the English had no singular here at all until
  // D-156 — *"1 conversations were deleted"*, on the reading `renderQuarantine` produces
  // most often. Finnish would have said *"1 keskustelua poistettiin"*, wrong the same way.
  "deletion.suspect": (n) => `${count(n, "keskustelu", "keskustelua")} poistettiin toiselta laitteelta.`,

  // ── list
  // ⚠️⚠️ D-164 — `laitteella` MEANT "ON THE DEVICE" AND THE ARGUMENT IS A DATE. The English
  // was *"No name yet · started 25.8.2026"* and had no preposition at all; the Finnish put one
  // in and picked the wrong noun, so the list read *"started WITH THE DEVICE 25.8.2026"*.
  // ⭐ `laitteella` is correct in eleven other Finnish sentences in this file, where it really
  // does mean "on this device". It is wrong in exactly the two that interpolate a DATE —
  // D-158's class, and it survived 27 review rounds because both of these are FUNCTIONS,
  // read as templates and never once read with a date substituted in. Hannu confirmed the
  // repair on his own screen, 2026-08-25.
  // ⭐ D-184 ADDS THE TIME. `klo` is the preposition Finnish requires before a clock time and
  // English does not — the mirror image of D-164 above, which is why both entries are written
  // out rather than shared: *aloitettu 30.8.2026 klo 14.32*, never *aloitettu 30.8.2026 14.32*.
  "list.unnamedOn": (when, at) => `Ei vielä nimeä · aloitettu ${when} klo ${at}`,

  "list.noHistory": (writtenAt, channels) =>
    `Tämä laite ei ole nähnyt tätä listaa aiemmin. Sen mukaan se tallennettiin viimeksi ${writtenAt}, ` +
    `ja siinä on ${count(channels, "keskustelu", "keskustelua")}.`,

  // ⚠️ The 2 is fixed in both languages — §7.3.1 rule 4 is about two devices whose clocks
  // were equal, so there is no other number it could be.
  "list.nameUnresolved": (kept) =>
    `2 laitetta nimesi keskustelun uudelleen samalla hetkellä. Tämän nimi on yhä “${kept}”.`,

  // ⚠️ *puuttuu* does not move between the branches, where English moves "is" to "are".
  "list.unexplained": (n) =>
    `${count(n, "keskustelu", "keskustelua")} puuttuu listasta, jonka palvelin lähetti, eikä mikään siinä selitä ` +
    "miksi. Älä muodosta mitään pariliitosta uudelleen, ennen kuin tiedät enemmän.",

  // ── openLink
  "openLink.codeShort": (n) =>
    `Tuossa on ${n} niistä 16 merkistä, jotka koodissa on. Pyydä ystävääsi lukemaan se uudelleen — jokin merkki ` +
    "on voinut jäädä pois tai kuulua I:nä, L:nä tai 1:nä, joita koodissa ei koskaan ole.",

  // ⚠️ The bare 16 at the end has no noun after it, as the English elides "characters".
  // The 1 in the sentence above names a GLYPH and is not a count; both files exempt it by
  // the sentence it lives in rather than by the digit.
  "openLink.codeLong": (n) =>
    `Tuossa on ${n} merkkiä, ja koodissa on 16. Tarkista, että kentässä on vain se yksi koodi.`,

  // ── panic
  // ⚠️⚠️ THE ONE PLACE THE STRUCTURE HAD TO CHANGE. Round 27 read *kerrottiin kolmessa
  // niistä* — "in three of them" — where the NUMERAL itself is inflected. A digit cannot
  // inflect, so that becomes *3:ssa niistä*, a written form nobody wants in a warning.
  // Putting the noun back after the digit gives the case somewhere to live.
  "panic.told": (n, of) =>
    `${count(of, "keskustelu", "keskustelua")} poistettu, ja lopetusilmoitus lähetettiin toiselle henkilölle ${n} keskustelussa.`,

  // ── roster
  // ⚠️ *edellä* / *jäljessä* — ahead / behind. Only the first of these four corners had
  // ever been translated; the behind half, the hours unit and the singular arrived with
  // D-156.
  "roster.failure.clock_skew": (seconds) =>
    `Tämän laitteen kello on noin ${offset(seconds)} palvelinta ${seconds > 0 ? "edellä" : "jäljessä"}, mikä ` +
    "estää yhteyden. Aseta tämän laitteen kello oikeaan aikaan — verkkoajan asetus riittää — ja yritä uudelleen.",
};
