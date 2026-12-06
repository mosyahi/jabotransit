/**
 * Lightweight, zero-dependency Indonesian & English profanity + spam moderation.
 * Used both client-side (instant gentle warning) and server-side (strict enforcement).
 */

export interface ModerationResult {
  ok: boolean;
  reason?: "profanity" | "spam" | "link";
  message?: string;
}

// Indonesian & English profanity / slurs (matched on normalized word boundaries)
const BANNED_EXACT_WORDS = new Set<string>([
  // Indonesian profanity & slurs
  "anjing",
  "anjink",
  "anjir",
  "anjay",
  "anjg",
  "ajg",
  "asu",
  "babi",
  "bangsat",
  "bgst",
  "bgsd",
  "bajingan",
  "bacot",
  "bacod",
  "bencong",
  "bego",
  "begok",
  "bodo",
  "bodoh",
  "brengsek",
  "brngsk",
  "cacat",
  "cibai",
  "cok",
  "cuk",
  "dancok",
  "dancuk",
  "jancok",
  "jancuk",
  "jncok",
  "jncuk",
  "goblok",
  "gblk",
  "goblog",
  "guoblok",
  "idiot",
  "jablay",
  "jembut",
  "jmbt",
  "kampret",
  "kampang",
  "keparat",
  "kimak",
  "kontol",
  "kntl",
  "kntol",
  "kunyuk",
  "lonte",
  "lonthe",
  "memek",
  "mmk",
  "meki",
  "monyet",
  "mampus",
  "ngentot",
  "ngentod",
  "ngtd",
  "ngewe",
  "ngocok",
  "pantek",
  "panteq",
  "perek",
  "pepek",
  "peler",
  "pler",
  "pukimak",
  "puki",
  "setan",
  "sialan",
  "sinting",
  "sontoloyo",
  "sundal",
  "taik",
  "tai",
  "tae",
  "tempik",
  "titit",
  "toket",
  "tolol",
  "tll",
  "tlol",
  "udik",
  // English profanity & slurs
  "fuck",
  "fucking",
  "fucker",
  "fck",
  "fuk",
  "shit",
  "bullshit",
  "bitch",
  "bastard",
  "asshole",
  "dick",
  "cock",
  "pussy",
  "cunt",
  "whore",
  "slut",
  "motherfucker",
  "retard",
  "nigger",
  "nigga",
  "faggot",
  "porn",
  "porno",
  "bokep",
]);

// High-confidence compound roots (checked even when glued inside longer tokens, e.g., "dasaranjing", "kontolmu")
const BANNED_SUBSTRINGS = [
  "anjing",
  "bangsat",
  "bajingan",
  "brengsek",
  "dancok",
  "dancuk",
  "jancok",
  "jancuk",
  "goblok",
  "goblog",
  "jembut",
  "kontol",
  "memek",
  "ngentot",
  "ngentod",
  "pukimak",
  "pantek",
  "motherfuck",
  "asshole",
  "bokep",
];

// Online gambling / spam promotional patterns
const SPAM_KEYWORDS = [
  "judol",
  "judi online",
  "slot gacor",
  "gacor",
  "maxwin",
  "scatter",
  "togel",
  "zeus88",
  "pragmatic",
  "depo",
  "deposit pulsa",
  "pinjol",
  "open bo",
  "vcs",
  "jual followers",
  "cek bio",
];

const URL_REGEX =
  /(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|id|xyz|site|online|vip|club|top|shop|bet|win|link|me)\b|wa\.me\/|t\.me\/|bit\.ly\/)/i;

const PHONE_REGEX = /(?:\+62|62|0)8[1-9][0-9\-\s]{7,13}/;

function normalizeBasic(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u200B-\u200D\uFEFF]/g, "")
    .replace(/[@4]/g, "a")
    .replace(/3/g, "e")
    .replace(/[1!|]/g, "i")
    .replace(/0/g, "o")
    .replace(/[5$]/g, "s")
    .replace(/7/g, "t");
}

function collapseRepeats(token: string): string {
  return token.replace(/(.)\1{1,}/g, "$1");
}

function collapseToDouble(token: string): string {
  return token.replace(/(.)\1{2,}/g, "$1$1");
}

/**
 * Checks user-submitted text for profanity, slurs, gambling spam, or disallowed URLs.
 */
export function moderateUserText(
  text: string,
  options?: { allowLinks?: boolean }
): ModerationResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true };

  // 1. Block URLs & phone numbers on public boards/reports
  if (!options?.allowLinks) {
    if (URL_REGEX.test(trimmed) || PHONE_REGEX.test(trimmed)) {
      return {
        ok: false,
        reason: "link",
        message:
          "Tautan, domain, atau nomor telepon/WA tidak diperbolehkan demi mencegah spam.",
      };
    }
  }

  const lower = trimmed.toLowerCase();
  const normalized = normalizeBasic(trimmed);

  // 2. Check gambling / promo spam phrases
  for (const kw of SPAM_KEYWORDS) {
    if (lower.includes(kw) || normalized.includes(kw)) {
      return {
        ok: false,
        reason: "spam",
        message:
          "Pesan terdeteksi mengandung kata promosi/spam yang tidak diperbolehkan.",
      };
    }
  }

  // 3. Token-level check (handles normal words + repeated letters + leetspeak)
  const rawTokens = normalized.split(/[^a-z]+/).filter(Boolean);
  for (const tok of rawTokens) {
    const collapsed1 = collapseRepeats(tok);
    const collapsed2 = collapseToDouble(tok);

    if (
      BANNED_EXACT_WORDS.has(tok) ||
      BANNED_EXACT_WORDS.has(collapsed1) ||
      BANNED_EXACT_WORDS.has(collapsed2)
    ) {
      return {
        ok: false,
        reason: "profanity",
        message:
          "Mohon gunakan bahasa yang sopan tanpa kata kasar agar nyaman dibaca semua komuter.",
      };
    }

    for (const root of BANNED_SUBSTRINGS) {
      if (
        tok.includes(root) ||
        collapsed1.includes(root) ||
        collapsed2.includes(root)
      ) {
        return {
          ok: false,
          reason: "profanity",
          message:
            "Mohon gunakan bahasa yang sopan tanpa kata kasar agar nyaman dibaca semua komuter.",
        };
      }
    }
  }

  // 4. Catch obfuscated spaced/punctuated profanity like "a.n.j.i.n.g" or "k o n t o l"
  // Only glue runs of single/short letters separated by spaces/symbols
  const spacedObfuscation = normalized.replace(
    /\b(?:[a-z][\s._\-*]+){3,}[a-z]\b/g,
    (match) => match.replace(/[^a-z]/g, "")
  );
  if (spacedObfuscation !== normalized) {
    const gluedTokens = spacedObfuscation.split(/[^a-z]+/).filter(Boolean);
    for (const tok of gluedTokens) {
      const collapsed = collapseRepeats(tok);
      if (
        BANNED_EXACT_WORDS.has(tok) ||
        BANNED_EXACT_WORDS.has(collapsed) ||
        BANNED_SUBSTRINGS.some((r) => tok.includes(r) || collapsed.includes(r))
      ) {
        return {
          ok: false,
          reason: "profanity",
          message:
            "Mohon gunakan bahasa yang sopan tanpa kata kasar agar nyaman dibaca semua komuter.",
        };
      }
    }
  }

  return { ok: true };
}
