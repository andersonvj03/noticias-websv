/** Lowercase, no accents, straight quotes, single spaces: "Régimen  de Excepción" → "regimen de excepcion". */
export function foldText(text: string): string {
  return foldWithMap(text).text;
}

export interface FoldedText {
  text: string;
  /** `map[i]` is the index in the original string of folded character `i`. */
  map: number[];
}

const QUOTES: Record<string, string> = {
  "“": '"',
  "”": '"',
  "«": '"',
  "»": '"',
  "‘": "'",
  "’": "'",
};

/**
 * Folds `text` like `foldText` but remembers where each character came from, so a match
 * found in the folded text can be checked against the original (e.g. capitalization).
 */
export function foldWithMap(text: string): FoldedText {
  let out = "";
  const map: number[] = [];
  let lastWasSpace = true; // trims leading spaces
  for (let i = 0; i < text.length; i++) {
    const original = text[i];
    if (/\s/.test(original)) {
      if (!lastWasSpace) {
        out += " ";
        map.push(i);
        lastWasSpace = true;
      }
      continue;
    }
    const folded = (QUOTES[original] ?? original)
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
    for (const ch of folded) {
      out += ch;
      map.push(i);
    }
    lastWasSpace = false;
  }
  if (out.endsWith(" ")) {
    out = out.slice(0, -1);
    map.pop();
  }
  return { text: out, map };
}
