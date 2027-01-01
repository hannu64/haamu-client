// Is this page open inside another app (Instagram, Facebook Messenger, TikTok…) and not in a browser?
//
// Such a page has a storage of its own that the app may empty when it likes, and an invite link works only once. So the
// friend is asked to open the link in the ordinary browser BEFORE it is spent (STEP_B section 8, point 4).
//
// ⚠️ A GUESS FROM THE BROWSER'S OWN NAME FOR ITSELF, and it may miss: Telegram and others open a page that cannot be told from
// Safari. A miss costs nothing that was not lost before. A false hit would send a person away from a good browser, so every
// rule here names something that a browser does not say.

/** The names apps put into it. `wv` is Android's own mark for a page inside an app. */
const APPS = /\b(FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|Line\/|Snapchat|TikTok|musical_ly|BytedanceWebview|Pinterest\/|LinkedInApp|MicroMessenger)|; wv\)/i;

export function insideAnotherApp(nav = globalThis.navigator) {
  const ua = String(nav?.userAgent ?? "");
  if (APPS.test(ua)) return true;
  // On an iPhone every browser says "Safari/", and a page inside an app does not. haamu on the home screen does not either.
  return /\b(iPhone|iPad|iPod)\b/.test(ua) && /AppleWebKit/.test(ua) && !/Safari\//.test(ua) && nav.standalone !== true;
}
