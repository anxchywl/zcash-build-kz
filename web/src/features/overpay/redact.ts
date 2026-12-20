// Masks obvious secrets in a paid text before it goes to the model. The caller learns how many
// were masked, never what. The request hash is taken from the original body elsewhere, so a
// retry of the same text still matches its paid call.

export type Redaction = { text: string; redacted: number };

// Short English words that are not in the BIP39 list: a run that holds one is prose, not a seed.
const PROSE = "the|and|for|was|are|but|his|her|she|its|our|has|had|with|that|this|from|they|were|have|will|what|when";
const SEED_WORD = `(?!(?:${PROSE})\\b)[a-z]{3,8}`;

const luhn = (digits: string) => {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
};

const ibanOk = (raw: string) => {
  const s = raw.replace(/ /g, "");
  if (s.length < 15 || s.length > 34) return false;
  const moved = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (const ch of moved) rest = (rest * 10 + Number(ch)) % 97;
  return rest === 1;
};

const mixed = (s: string) => /[a-z]/.test(s) && /[A-Z]/.test(s) && /\d/.test(s);

// A txid and a raw private key are both 64 hex digits, so only the words around one can tell them apart.
// The name has to stand right before it, with nothing but a few link words, a height or punctuation between.
const HASH_NAME =
  /(?<![\p{L}\p{N}])(?:tx|txids?|txns?|transactions?|blocks?|blockhash|hash(?:es)?|транзакци\p{L}{0,2}|блок|хеш|хэш)(?:[\s:=#,/\d]|(?:id|hash|is|хеш|хэш)(?!\p{L}))*$/iu;
const SECRET_NAME = /key|secret|seed|password|private|token|wallet|ключ|парол|секрет|сид|кошел|кілт|құпия|әмиян/i;
const SENTENCE_END = /[.!?]\s|\n/;

/** True for a transaction or block hash the text names as one, alone or in a list. Anything unclear is a secret. */
const isNamedHash = (hex: string, before: string, after: string) => {
  if (!/^(?:[0-9a-f]{64}|[0-9A-F]{64})$/.test(hex)) return false;
  // a list of hashes keeps the name of its start; every window is short, so a long text costs no time
  const lead = before.slice(-2_000).replace(/\b[0-9a-fA-F]{64}\b[\s,;]*(?:(?:and|и)\s+)?/g, "").slice(-400);
  const sentence = lead.split(SENTENCE_END).pop() ?? "";
  const rest = after.slice(0, 400).split(SENTENCE_END, 1)[0];
  const around = `${sentence} ${lead.slice(-100)} ${after.slice(0, 100)} ${rest}`;
  return !SECRET_NAME.test(around) && HASH_NAME.test(sentence.slice(-60));
};

type Rule = { tag: string; pattern: RegExp; keep?: (match: string, before: string, after: string) => boolean };

const RULES: Rule[] = [
  { tag: "[private-key]", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g },
  {
    tag: "[zcash-key]",
    pattern: /\b(?:secret-extended-key-(?:main|test)|zxviews|zxviewtestsapling|zivks|zivktestsapling|uview|uviewtest|uivk|uivktest)1[02-9ac-hj-np-z]{20,}/g,
  },
  { tag: "[seed]", pattern: new RegExp(`\\b(?:${SEED_WORD}\\s+){23,}${SEED_WORD}\\b`, "g") },
  {
    tag: "[api-key]",
    pattern: /\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|xox[abposr]-[A-Za-z0-9-]{10,})/g,
  },
  { tag: "[iban]", pattern: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?\b/g, keep: (m) => !ibanOk(m) },
  { tag: "[card]", pattern: /\b\d(?:[ -]?\d){12,18}\b/g, keep: (m) => !luhn(m.replace(/[ -]/g, "")) },
  { tag: "[email]", pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { tag: "[secret]", pattern: /\b[0-9a-fA-F]{32,}\b/g, keep: isNamedHash },
  { tag: "[secret]", pattern: /[A-Za-z0-9+/_-]{40,}={0,2}/g, keep: (m) => !mixed(m) },
];

export function redact(input: string): Redaction {
  let redacted = 0;
  let text = input;
  for (const { tag, pattern, keep } of RULES) {
    text = text.replace(pattern, (match: string, offset: number, whole: string) => {
      if (keep?.(match, whole.slice(0, offset), whole.slice(offset + match.length))) return match;
      redacted++;
      return tag;
    });
  }
  return { text, redacted };
}
