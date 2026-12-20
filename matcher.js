const CrossLockMatcher = (() => {
  const ROMAN_MAP = {
    ii: "2",
    iii: "3",
    iv: "4",
    v: "5",
    vi: "6",
    vii: "7",
    viii: "8",
    ix: "9",
    x: "10"
  };

  const EDITION_PATTERNS = [
    /\bgame of the year edition\b/g,
    /\bgame of the year\b/g,
    /\bgoty edition\b/g,
    /\bgoty\b/g,
    /\bcomplete edition\b/g,
    /\bdefinitive edition\b/g,
    /\benhanced edition\b/g,
    /\bdirector s cut\b/g,
    /\bdirectors cut\b/g,
    /\bultimate edition\b/g,
    /\bdeluxe edition\b/g,
    /\bgold edition\b/g,
    /\bspecial edition\b/g,
    /\bstandard edition\b/g,
    /\banniversary edition\b/g,
    /\bhd remaster\b/g,
    /\bremastered\b/g,
    /\bremake\b/g,
    /\bedition\b/g
  ];

  function normalizeTitle(raw) {
    if (!raw || typeof raw !== "string") return "";

    let text = raw
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[™®©]/g, "")
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9\s]/g, " ");

    text = text.replace(/\b(ii|iii|iv|v|vi|vii|viii|ix|x)\b/g, (m) => ROMAN_MAP[m] || m);

    for (const pattern of EDITION_PATTERNS) {
      text = text.replace(pattern, " ");
    }

    return text.replace(/\s+/g, " ").trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;

    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;

    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      [prev, curr] = [curr, prev];
    }
    return prev[n];
  }

  function tokenDice(a, b) {
    const setA = new Set(a.split(" ").filter(Boolean));
    const setB = new Set(b.split(" ").filter(Boolean));
    if (setA.size === 0 || setB.size === 0) return 0;
    let common = 0;
    for (const token of setA) {
      if (setB.has(token)) common++;
    }
    return (2 * common) / (setA.size + setB.size);
  }

  function findBestMatch(targetTitle, libraryGames) {
    const normTarget = normalizeTitle(targetTitle);
    if (!normTarget || !Array.isArray(libraryGames) || libraryGames.length === 0) {
      return null;
    }

    let bestLikely = null;

    for (const game of libraryGames) {
      const normCandidate = game.norm || normalizeTitle(game.title);
      if (!normCandidate) continue;

      if (normTarget === normCandidate) {
        return {
          confidence: "CERTAIN",
          score: 1.0,
          matchedGame: game
        };
      }

      if (normTarget.length < 4 || normCandidate.length < 4) continue;

      const maxLen = Math.max(normTarget.length, normCandidate.length);
      const levSim = 1 - levenshtein(normTarget, normCandidate) / maxLen;
      const diceSim = tokenDice(normTarget, normCandidate);
      const combined = Math.max(levSim, (levSim + diceSim) / 2);

      const isStrongPrefix =
        normTarget.length >= 8 &&
        normCandidate.length >= 8 &&
        (normTarget.startsWith(normCandidate + " ") || normCandidate.startsWith(normTarget + " "));

      const effectiveScore = isStrongPrefix ? Math.max(combined, 0.85) : combined;

      if (effectiveScore >= 0.84 && (!bestLikely || effectiveScore > bestLikely.score)) {
        bestLikely = {
          confidence: "LIKELY",
          score: Number(effectiveScore.toFixed(2)),
          matchedGame: game
        };
      }
    }

    return bestLikely;
  }

  return { normalizeTitle, findBestMatch };
})();
