/* What language is the person writing in? Models answer Hinglish (Hindi in Roman letters)
   in English or Devanagari unless told exactly what to do, so we detect it here, without
   a model call, and say so in the prompt. Everything else follows the user's own message. */

// Words that are clearly Hinglish on their own.
const STRONG = new Set(
  ("kya kyu kyun kyon hai hain kaise kaisa kaisi mujhe mujhko mera meri tumhara tumhe aap aapka apka " +
    "nahi nahin nhi karo karu karna karke karta karti karte raha rahi rahe hoga hogi hota hoti hote " +
    "batao bataye batana samjhao samjhana samajh chahiye kaun kaunsa konsa kahan kitna kitne kitni " +
    "lekin matlab wala wali wale yaar bhai accha acha theek thik abhi aaj bahut bohot thoda thora kuch " +
    "isko usko iska uska iske uske yeh woh koi liye mein hoon jaise bhi likho dikhao dedo sakta sakte sakti").split(" "),
);
// Common in Hinglish, but also words in other languages: they only add weight.
const WEAK = new Set("ka ki ke ko se me ho hu hum tum tha thi the ye wo aur kal sab kar toh to ab na par pe mere".split(" "));

export type ReplyLanguage = "hindi" | "hinglish" | "same";

export function detectLanguage(text: string): ReplyLanguage {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const devanagari = text.match(/\p{Script=Devanagari}/gu)?.length ?? 0;
  if (letters > 0 && devanagari / letters > 0.3) return "hindi";

  // Look at the start, the end and the last line: a question often sits around a long
  // pasted passage, or below one of our own English task templates.
  const wordsIn = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];
  const words = wordsIn(text);
  const lastLine = wordsIn(text.trim().split("\n").pop() ?? "").slice(-15);
  return [words.slice(0, 15), words.slice(-15), lastLine].some((part) => {
    const strong = part.filter((w) => STRONG.has(w)).length;
    const weak = part.filter((w) => WEAK.has(w)).length;
    return strong > 0 && (strong + weak) / part.length >= 0.25;
  })
    ? "hinglish"
    : "same";
}

/** Letters from an alphabet nobody asked for (Arabic, Chinese…), which models sometimes slip in.
 *  Any that are in the source material, such as a business name, are fine. */
export function strayScript(text: string, source: string): boolean {
  const odd = text.match(/[^\p{Script=Latin}\p{Script=Devanagari}\p{Script=Common}\p{Script=Inherited}]/gu) ?? [];
  return odd.some((c) => !source.includes(c));
}

/** Is a longer text mostly in this language? Looks at each full sentence or bullet. */
export function mostlyIn(text: string, language: "hinglish" | "hindi" | "english"): boolean {
  const parts = text.split(/[\n.!?।|]+/).filter((p) => (p.match(/\p{L}+/gu)?.length ?? 0) >= 6);
  if (!parts.length) return true;
  const same = parts.filter((p) => detectLanguage(p) === (language === "english" ? "same" : language)).length;
  return same / parts.length >= 0.5;
}

const LANGUAGE_NOTE: Record<ReplyLanguage, string> = {
  hinglish:
    "The user is writing in Hinglish: Hindi in Roman letters. Reply in Hinglish too, in Roman letters only, " +
    "with no Devanagari and no full-English paragraphs. Use the simple spoken Hindi friends use in a chat, never " +
    "formal or Sanskrit-style Hindi, and keep everyday English words in English. Write full, flowing sentences, " +
    "not clipped notes.",
  hindi:
    "The user is writing in Hindi. Reply in simple, everyday spoken Hindi in Devanagari, not bookish Hindi. " +
    "Common English words are fine where people normally use them.",
  same: "Reply in the language and script of the user's latest message.",
};

/* Describe the style above, never demonstrate it. Sample sentences, and even a sample
   phrase, were copied word for word into unrelated replies. */

// Said last, for writing requests only: placed earlier, models ignored it and made up figures.
const DRAFT_NOTE =
  "The user wants a piece of writing they may send as it is. Use only facts they gave you. Do not add any " +
  "amount, percentage, date, name, cause or attachment they did not mention: where the text needs one, put a " +
  "short description of it in square brackets for them to fill in. After the text, add one line saying what to fill in.";

/** The last lines of every system prompt: today's date and the language to reply in. */
export function replyNotes(
  lastUser: string,
  { now = new Date(), timeZone = "UTC", searched = false, drafting = false }: {
    now?: Date; timeZone?: string; searched?: boolean; drafting?: boolean;
  } = {},
): string {
  const today = now.toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone,
  });
  return (
    `\n\nToday is ${today}. ` +
    (searched
      ? ""
      : `What you learned in training may be older than that; if the answer depends on recent facts such ` +
        `as prices, news or versions, say that it may have changed.`) +
    `\n` +
    `${LANGUAGE_NOTE[detectLanguage(lastUser)]} If they ask for a different language, use that one.` +
    (drafting ? `\n${DRAFT_NOTE}` : "")
  );
}
