/** Lowercase a header or status label and collapse punctuation to spaces. */
export function normalizeLabel(value: string) {
  return value
    .replace(/^\uFEFF/g, "")
    .toLowerCase()
    .replace(/[_/|+.-]+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function containsPhrase(text: string, phrase: string) {
  const textWords = text.split(" ").filter(Boolean);
  const phraseWords = phrase.split(" ").filter(Boolean);
  if (phraseWords.length === 0 || phraseWords.length > textWords.length) return false;
  for (let index = 0; index <= textWords.length - phraseWords.length; index += 1) {
    let matches = true;
    for (let offset = 0; offset < phraseWords.length; offset += 1) {
      if (textWords[index + offset] !== phraseWords[offset]) {
        matches = false;
        break;
      }
    }
    if (matches) return true;
  }
  return false;
}
