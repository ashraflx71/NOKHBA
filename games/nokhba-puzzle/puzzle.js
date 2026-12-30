export const LEVELS = {
  easy: { rows: 3, cols: 4, label: "سهل · 12 قطعة" },
  medium: { rows: 4, cols: 6, label: "متوسط · 24 قطعة" },
  hard: { rows: 6, cols: 8, label: "صعب · 48 قطعة" },
  expert: { rows: 8, cols: 12, label: "خبير · 96 قطعة" },
  master: { rows: 12, cols: 12, label: "تحدي النخبة · 144 قطعة" }
};

export const THEMES = {
  egypt: { label: "النيل وأرض مصر", sky: "#f4c66a", land: "#b87935", water: "#197f91", sun: "#fff1b3" },
  space: { label: "رحلة إلى الفضاء", sky: "#101b43", land: "#57469b", water: "#283e72", sun: "#f5d778" },
  ocean: { label: "عالم المحيط", sky: "#0d5270", land: "#1b8e9c", water: "#06354f", sun: "#b4e8dc" }
};

export function makePuzzle(rows, cols, random = Math.random) {
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 2 || cols < 2 || rows * cols > 200) {
    throw new RangeError("Puzzle dimensions must be between 2 and 200 pieces.");
  }
  if (typeof random !== "function") {
    throw new TypeError("Random source must be a function.");
  }
  const pieces = Array.from({ length: rows * cols }, (_, index) => index);
  for (let i = pieces.length - 1; i > 0; i--) {
    const sample = random();
    if (!Number.isFinite(sample) || sample < 0 || sample >= 1) {
      throw new RangeError("Random source must return a number in [0, 1).");
    }
    const j = Math.floor(sample * (i + 1));
    [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
  }
  if (pieces.every((piece, index) => piece === index)) {
    [pieces[0], pieces[1]] = [pieces[1], pieces[0]];
  }
  return pieces;
}

export function swapPieces(pieces, first, second) {
  if (!Array.isArray(pieces) || !Number.isInteger(first) || !Number.isInteger(second) ||
      first < 0 || second < 0 || first >= pieces.length || second >= pieces.length || first === second) {
    return pieces.slice();
  }
  const next = pieces.slice();
  [next[first], next[second]] = [next[second], next[first]];
  return next;
}

export function isSolved(pieces) {
  return Array.isArray(pieces) && pieces.every((piece, index) => piece === index);
}

export function makeArtwork(themeName = "egypt") {
  const theme = THEMES[themeName] || THEMES.egypt;
  const isSpace = themeName === "space";
  const isOcean = themeName === "ocean";
  const background = isSpace
    ? '<circle cx="600" cy="390" r="245" fill="#293b78"/><path d="M0 640 Q300 500 600 650 T1200 610 V800 H0Z" fill="#111a3b"/>'
    : isOcean
      ? '<path d="M0 0H1200V800H0Z" fill="#0a4968"/><path d="M0 500 Q220 420 440 520 T880 490 T1200 520V800H0Z" fill="#087c91"/><path d="M0 680 Q300 590 600 700 T1200 660V800H0Z" fill="#06364e"/>'
      : '<path d="M0 520 Q250 430 500 530 T1000 500 T1200 520V800H0Z" fill="#c18a42"/><path d="M0 630 Q300 580 600 650 T1200 620V800H0Z" fill="#a76d35"/>';
  const focal = isSpace
    ? '<circle cx="820" cy="300" r="105" fill="#e8b95f"/><ellipse cx="820" cy="300" rx="175" ry="42" fill="none" stroke="#f4d78a" stroke-width="18" transform="rotate(-18 820 300)"/><path d="M260 180l18 48 48 18-48 18-18 48-18-48-48-18 48-18zM970 520l12 30 30 12-30 12-12 30-12-30-30-12 30-12z" fill="#fff2b5"/>'
    : isOcean
      ? '<path d="M330 430q110-150 245 0l100 35-100 35q-135 150-245 0l-100-35z" fill="#f2d58c"/><path d="M330 430l-95-95 25 135-25 135 95-105" fill="#e5b967"/><circle cx="500" cy="425" r="10" fill="#142e43"/><path d="M850 560q55-85 110 0t110 0" fill="none" stroke="#c4ede2" stroke-width="18" stroke-linecap="round"/>'
      : '<circle cx="920" cy="190" r="88" fill="#fff0b0"/><path d="M120 590V330h150v260M290 590V250h190v340M520 590V370h150v220" fill="#ead4a0"/><path d="M290 250l95-95 95 95" fill="#a45b32"/><path d="M0 660Q300 610 600 670T1200 650" fill="none" stroke="#e6c17b" stroke-width="20"/>';
  const stars = Array.from({length: 34}, (_, i) => {
    const x = (i * 173 + 47) % 1180 + 10, y = (i * 97 + 31) % 360 + 20;
    return '<circle cx="' + x + '" cy="' + y + '" r="' + (i % 4 === 0 ? 4 : 2) + '" fill="' + theme.sun + '" opacity=".78"/>';
  }).join("");
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="' + theme.sky + '"/><stop offset="1" stop-color="' + theme.water + '"/></linearGradient></defs><rect width="1200" height="800" fill="url(#sky)"/>' + stars + background + focal + '<path d="M0 770 Q300 730 600 770 T1200 760" fill="none" stroke="' + theme.sun + '" stroke-width="8" opacity=".55"/></svg>';
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
