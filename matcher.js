const CrossLockMatcher = (() => {
  const ROMAN_NUMBERS = {
    ii: "2", iii: "3", iv: "4", v: "5", vi: "6",
    vii: "7", viii: "8", ix: "9"
  };
  const EDITION_SUFFIX = / (game of the year(?: edition)?|goty(?: edition)?|(?:complete|definitive|enhanced|ultimate|deluxe|gold|special|standard|anniversary|collector s) edition|director s cut|directors cut|hd remaster|remastered|remake)$/u;

  function normalizeTitle(title) {
    if (typeof title !== "string") return "";
    return title
      .replace(/[™®©]/gu, "")
      .normalize("NFKC")
      .toLowerCase()
      .normalize("NFD")
      .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
      .normalize("NFC")
      .replace(/&/gu, " and ")
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
      .trim()
      .replace(/ (ii|iii|iv|v|vi|vii|viii|ix)(?= |$)/gu, (_, roman) => " " + ROMAN_NUMBERS[roman]);
  }

  function baseTitle(title) {
    return title.replace(EDITION_SUFFIX, "");
  }

  function findBestMatch(targetTitle, libraryGames) {
    const target = normalizeTitle(targetTitle);
    if (!target || !Array.isArray(libraryGames)) return null;

    let editionMatch = null;
    const targetBase = baseTitle(target);
    for (const game of libraryGames) {
      // The norm saved by v1.0.0 discarded editions and non-Latin characters.
      const candidate = normalizeTitle(game?.title);
      if (!candidate) continue;
      if (candidate === target) {
        return { kind: "same-title", matchedGame: game };
      }
      if (!editionMatch && baseTitle(candidate) === targetBase) {
        editionMatch = { kind: "related-version", matchedGame: game };
      }
    }
    return editionMatch;
  }

  return { normalizeTitle, baseTitle, findBestMatch };
})();
