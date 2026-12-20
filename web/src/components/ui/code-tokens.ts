export type CodeLang = "ts" | "json" | "bash" | "http";
export type TokenKind = "comment" | "string" | "key" | "number" | "keyword";
export type Token = { text: string; kind?: TokenKind };

const STRING = String.raw`"(?:[^"\\]|\\.)*"`;
const JSON_PARTS = String.raw`(?<key>${STRING}(?=\s*:))|(?<string>${STRING})|(?<number>\b\d+\b)`;

/** One pattern per language. The first alternative that matches at a place wins, and no token spans two lines. */
const PATTERNS: Record<CodeLang, string> = {
  ts: String.raw`(?<comment>\/\/.*)|(?<string>${STRING})|(?<number>\b\d[\d_]*\b)|(?<keyword>\b(?:import|from|export|const|async|await|return)\b)`,
  json: String.raw`${JSON_PARTS}|(?<keyword>\b(?:true|false|null)\b)`,
  bash: String.raw`(?<comment>(?<=^|\s)#.*)|(?<string>${STRING}|'[^']*')|(?<key>(?<=\s)--?[a-zA-Z][\w-]*)|(?<keyword>(?<=^|\(|\|\s)(?:curl|printf|base64|tr|git|cd|npm)\b)`,
  http: String.raw`(?<comment>^#.*)|(?<keyword>^(?:POST|GET|HTTP\/\d) \S+|^[A-Z-]+(?=:))|${JSON_PARTS}`,
};

/** Splits one line of code for coloring. The texts of the tokens always join back to the line. */
export function tokenizeLine(line: string, lang: CodeLang): Token[] {
  const tokens: Token[] = [];
  let end = 0;
  for (const match of line.matchAll(new RegExp(PATTERNS[lang], "g"))) {
    if (match.index > end) tokens.push({ text: line.slice(end, match.index) });
    const kind = Object.entries(match.groups ?? {}).find(([, text]) => text !== undefined)?.[0] as TokenKind;
    tokens.push({ text: match[0], kind });
    end = match.index + match[0].length;
  }
  if (end < line.length) tokens.push({ text: line.slice(end) });
  return tokens;
}
