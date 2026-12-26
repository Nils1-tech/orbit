/* Does this question need the web? Everyday mode searches only when the answer changes over
   time, because the free search tier is small (about 1,000 a month). Rules, not a model
   call, so it costs nothing. When unsure, don't search. */

import { detectLanguage } from "./language";

export type SearchPlan = {
  query: string;
  /** Set when the question is about one website: only that site's results count. */
  site?: string;
};

const EXPLICIT =
  /\b(search (the )?(web|internet|online|net)|google (it|this|karo|karke|kar ke|kar lo)|look (it |this |that )?up online|check online|(web|internet|net|online|google) (pe|par|se|me|mein) (dekho|dekh|dhundo|dhoondo|search|check)|search (karo|karke|kar ke|kar lo))\b/i;

// Writing and editing jobs work on what the person gives us, whatever words they contain.
const DRAFTING =
  /^\W*((please|pls|can you|could you|help me|i want you to)\s+)*(to\s+)?(write|draft|rewrite|rephrase|summari[sz]e|translate|proofread|compose|shorten|paraphrase|edit|correct)\b|\b(likho|likh do|likhdo|likh ke do|translate kar(o| do)|rewrite kar(o| do)|summary bana(o| do))\b/i;

const COMMODITY =
  "gold|silver|sona|sone|chandi|petrol|diesel|cng|lpg|cylinder|dollar|usd|euro|pound|dirham|bitcoin|btc|ethereum|crypto|onion|tomato|pyaz|tamatar";
const PRICE = "price|prices|rate|rates|bhav|bhaav|kimat|keemat|qeemat|daam|kitna|kitne|kitni|value|cost";
const OFFICE = "ceo|president|prime minister|chief minister|pm|cm|governor|chairman|captain|coach|rashtrapati|pradhan mantri|mukhyamantri";
const PRODUCT =
  "phone|phones|mobile|mobiles|smartphone|smartphones|laptop|laptops|tablet|tv|earbuds|headphones|smartwatch|car|cars|bike|bikes|scooter|camera|ac|fridge|credit card|credit cards|mutual fund|mutual funds|fd|broadband|recharge plan";

// Their dates move every year, so a date from memory is often last year's.
const FESTIVAL =
  "diwali|deepavali|holi|eid|ramadan|ramzan|raksha ?bandhan|rakhi|navratri|navaratri|dussehra|dasara|durga puja|ganesh chaturthi|janmashtami|karwa chauth|dhanteras|bhai dooj|chhath|onam|pongal|ugadi|gudi padwa|akshaya tritiya|makar sankranti|baisakhi|easter";
const OCCASION = "festivals?|tyohaa?rs?|tyoharon|occasions?";
const FESTIVAL_HI =
  "दिवाली|दीवाली|दीपावली|होली|ईद|राखी|रक्षाबंधन|नवरात्रि|दशहरा|छठ|धनतेरस|करवा चौथ|गणेश चतुर्थी|जन्माष्टमी|मकर संक्रांति";
const FESTIVAL_DATE = [
  new RegExp(`\\b(${FESTIVAL})\\b.{0,20}\\b(kab|date|tarikh|tareekh)\\b|\\b(when|what date|which day|kab|date of)\\b.{0,20}\\b(${FESTIVAL})\\b`, "i"),
  new RegExp(`(${FESTIVAL_HI}).{0,15}(कब|तारीख)`),
];
const NEXT_OCCASION = [
  new RegExp(`\\b(next|upcoming|coming up|agla|agle|agli|aane ?wala|aane ?wale)\\b.{0,30}\\b(${OCCASION})\\b|\\b(${OCCASION})\\b.{0,40}\\b(next|coming up|aane ?wala|aane ?wale|aa raha|aa rahe)\\b`, "i"),
  /(अगल|आने वाल).{0,20}(त्योहार|त्यौहार|पर्व)/,
];

// Enough on their own: the answer is different every day or week.
const LIVE = [
  new RegExp(`\\b(${COMMODITY})\\b.{0,25}\\b(${PRICE})\\b`, "i"),
  new RegExp(`\\b(price|prices|rate|rates|bhav|kimat|keemat|daam)\\b.{0,15}\\b(${COMMODITY})\\b`, "i"),
  /\b(share|stock) (price|market)\b|\b(nifty|sensex|exchange rate|repo rate|live score|breaking news|headlines|admit card|exam date|election results?|release date|bank holidays?)\b/i,
  /\b(weather|mausam|temperature|barish|rain|aqi)\b.{0,30}\b(today|tonight|tomorrow|now|forecast|this|aaj|kal|abhi|kaisa|kaisi|hogi|hoga)\b|\b(today|tonight|tomorrow|aaj|kal|abhi)\b.{0,30}\b(weather|mausam|temperature|barish|rain|aqi)\b|\bweather (in|at|for)\b/i,
  /\b(who (just )?won|who is winning|kaun jeeta|kon jeeta|kisne jeeta|score kya)\b/i,
  /\b(kab (release|launch|aayega|aayegi|aa raha|aa rahi)|when (is|does|will) .{1,50}\b(release|releasing|launch|launching|come out|coming out))\b/i,
  ...FESTIVAL_DATE,
  ...NEXT_OCCASION,
  new RegExp(`\\b(who is|who's|whos|current|abhi ka|naya|new)\\b.{0,30}\\b(${OFFICE})\\b|\\b(${OFFICE})\\b.{0,20}\\b(kaun|kon) (hai|h)\\b`, "i"),
  new RegExp(`\\b(best|top|sabse (accha|acha|achha|sasta|badhiya)|budget)\\b.{0,30}\\b(${PRODUCT})\\b`, "i"),
  /मौसम|(सोन|चांदी|चाँदी|पेट्रोल|डीज़?ल|डॉलर|प्याज).{0,20}(भाव|रेट|दाम|कीमत|क़ीमत)|(आज|अभी|ताज़ा|ताजा).{0,30}(भाव|रेट|दाम|कीमत|खबर|ख़बर|समाचार|मैच|स्कोर)|(कौन|किसने) जीत|(प्रधानमंत्री|मुख्यमंत्री|राष्ट्रपति) कौन/,
];

// Need both a "now" word and a subject that moves.
const RECENT = /\b(latest|newest|recent|recently|upcoming|right now|currently|as of now|this (week|weekend|month|year|season)|these days|nowadays|taaza|taza|aaj ?kal|iss? (hafte|mahine|saal))\b/i;
const TODAY = /\b(today|todays|today's|tonight|yesterday|tomorrow|aaj|kal|abhi|current)\b/i;
const MOVES =
  /\b(news|khabar|khabrein|price|prices|rate|rates|bhav|kimat|keemat|daam|market|match|matches|score|ipl|cricket|football|stocks?|shares?|ipo|holiday|traffic|strike|sale|offers?)\b/i;
const MOVES_SLOWLY =
  /\b(movies?|films?|series|shows?|laws?|rules?|schemes?|yojana|policy|tax|slabs?|versions?|models?|ai|elections?|war|jobs?|vacancy|vacancies|bharti|trends?|trending|startups?|funding|developments?|research|technology|tech|government|sarkar|visa|interest)\b/i;
const PERSONAL = /\b(my|mera|meri|mere|apna|apni|apne|our|hamara|hamari|hamare)\b/i;

const DOMAIN =
  /(?<![@\w.-])(?:https?:\/\/)?(?:www\.)?((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|in|org|net|io|ai|co|app|dev|edu|gov|info|shop|store|xyz|online|site|tech|me|uk|us))(?![\w@-])/i;

/** Is the person asking us to write or edit something? */
export function isDrafting(text: string): boolean {
  return DRAFTING.test(text.trim());
}

/** The website a message asks about, if it names one. */
export function siteIn(text: string): string | undefined {
  return text.match(DOMAIN)?.[1].toLowerCase();
}

/** Would a good answer to this message need current information? */
export function needsWeb(text: string, now = new Date()): boolean {
  const t = text.trim().replace(/[’‘]/g, "'");
  if (EXPLICIT.test(t)) return true;
  // Long messages are pasted material to work on, not a lookup.
  if (t.length > 400 || DRAFTING.test(t)) return false;
  if (siteIn(t)) return true;
  if (LIVE.some((re) => re.test(t))) return true;
  if (PERSONAL.test(t)) return false;

  const thisYear = now.getUTCFullYear();
  const recent = RECENT.test(t) || (t.match(/\b20\d\d\b/g) ?? []).some((y) => Number(y) >= thisYear);
  if (/\b(latest|newest)\b/i.test(t)) return true;
  if (recent) return MOVES.test(t) || MOVES_SLOWLY.test(t);
  return TODAY.test(t) && MOVES.test(t);
}

/* Search engines find little for Hinglish wording, so look it up in English. The reply is
   still written in the user's own language. */
const TO_ENGLISH: Record<string, string> = {
  aaj: "today", abhi: "now", taaza: "latest", taza: "latest", naya: "new", nayi: "new",
  sona: "gold", sone: "gold", chandi: "silver", pyaz: "onion", tamatar: "tomato",
  bhav: "price", bhaav: "price", kimat: "price", keemat: "price", qeemat: "price", daam: "price",
  mausam: "weather", barish: "rain", khabar: "news", khabrein: "news", kaun: "who", kon: "who",
  jeeta: "won", kab: "when", sasta: "cheapest", accha: "good", acha: "good", achha: "good", aur: "",
};
const FILLER = new Set(
  ("ka ki ke ko kya hai hain h me mein se pe par batao bataye bata do dedo yaar bhai mujhe please plz kaisa kaisi " +
    "kitna kitne kitni ho hua hui raha rahi rahe hoga hogi kal bare baare karo karke sabse andar wala wali").split(" "),
);
function forSearch(text: string): string {
  if (detectLanguage(text) !== "hinglish") return text;
  const words = text.split(/\s+/).flatMap((w) => {
    const bare = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    if (FILLER.has(bare)) return [];
    return TO_ENGLISH[bare] ?? w.replace(/[?!,]+$/, "");
  }).filter(Boolean);
  // Prices differ by country, and people writing Hinglish mean India unless they say otherwise.
  const priced = new RegExp(`\\b(${COMMODITY}|price|rate)\\b`, "i").test(words.join(" "));
  return words.join(" ") + (priced && !/\bindia\b/i.test(text) ? " India" : "");
}

const FOLLOW_UP = /^(aur|and|or|ya|what about|how about)\b/i;

/** Search words for a festival question. Late in the year the next one is usually next year's,
 *  so today's month would find the wrong date. */
function festivalQuery(text: string, now: Date, timeZone = "UTC"): string | null {
  const where = /^Asia\/(Kolkata|Calcutta)$/.test(timeZone) ? " India" : "";
  if (FESTIVAL_DATE.some((r) => r.test(text))) {
    const name = text.match(new RegExp(`\\b(${FESTIVAL})\\b`, "i"))?.[0] ?? text.match(new RegExp(FESTIVAL_HI))?.[0] ?? "";
    const year = now.getFullYear();
    return `${name} date${where} ${text.match(/\b20\d\d\b/)?.[0] ?? `${year} ${year + 1}`}`;
  }
  if (!NEXT_OCCASION.some((r) => r.test(text))) return null;
  const month = (ahead: number) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + ahead, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  return `festivals calendar${where} ${month(0)} ${month(1)}`;
}

/** What to search for, or null when the web isn't needed. */
export function searchPlan(
  messages: { role: string; content: string }[],
  opts: { always: boolean; timeZone?: string; now?: Date },
): SearchPlan | null {
  const asked = messages.filter((m) => m.role === "user").map((m) => m.content.trim());
  const last = asked.at(-1) ?? "";
  if (!last) return null;
  const now = opts.now ?? new Date();
  const before = asked.at(-2) ?? "";
  const words = last.split(/\s+/).length;

  // "And silver?" or "google it" only make sense with the question before them.
  const leansOnPrevious =
    !!before && words <= 7 && !siteIn(last) &&
    ((FOLLOW_UP.test(last) && needsWeb(before, now)) || EXPLICIT.test(last));

  if (!opts.always && !leansOnPrevious && !needsWeb(last, now)) return null;

  const site = siteIn(last);
  const text = (leansOnPrevious ? `${before.slice(0, 200)} ${last}` : last).replace(/\s+/g, " ").slice(0, 300);
  if (site || opts.always) return { query: text, site };
  const festive = festivalQuery(text, now, opts.timeZone);
  if (festive) return { query: festive };
  // Pin time-sensitive questions to today, or old pages win.
  const date = now.toLocaleDateString("en-GB", {
    ...(TODAY.test(text) ? { day: "numeric" as const } : {}),
    month: "long", year: "numeric", timeZone: opts.timeZone ?? "UTC",
  });
  return { query: `${forSearch(text)} ${date}` };
}
