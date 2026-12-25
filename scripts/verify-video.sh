#!/usr/bin/env bash
# Weryfikacja nagrania demonstracyjnego KULINARIA MVP R02.
# Sprawdza metadane (ffprobe), kontener MP4 (faststart), wyciąga klatki i buduje planszę kontaktową.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VIDEO_DIR="$ROOT/artifacts/video"
MP4="$VIDEO_DIR/kulinaria-mvp-r02-demo.mp4"
WEBM="$VIDEO_DIR/kulinaria-mvp-r02-demo.webm"
FRAMES="$VIDEO_DIR/frames"
REPORT="$VIDEO_DIR/verification.txt"
FFMPEG="${FFMPEG_PATH:-/opt/homebrew/bin/ffmpeg}"
FFPROBE="${FFPROBE_PATH:-/opt/homebrew/bin/ffprobe}"
export FFMPEG FFPROBE ROOT VIDEO_DIR MP4 WEBM FRAMES REPORT

cd "$ROOT"
mkdir -p "$FRAMES"
rm -f "$FRAMES"/*.png "$FRAMES"/*.jpg

fail() { echo "BŁĄD: $*" >&2; exit 1; }
[ -f "$MP4" ] || fail "Brak pliku $MP4 (uruchom najpierw npm run record:video)."
[ -f "$WEBM" ] || fail "Brak pliku $WEBM."
[ -x "$FFPROBE" ] || fail "Brak ffprobe pod $FFPROBE."

probe_mp4="$("$FFPROBE" -v error -show_format -show_streams -of json "$MP4")"
probe_webm="$("$FFPROBE" -v error -show_format -show_streams -of json "$WEBM")"
node -e '
const fs = require("fs");
const { MP4, WEBM } = process.env;
const mp4 = JSON.parse(process.argv[1]);
const webm = JSON.parse(process.argv[2]);
fs.writeFileSync(process.env.ROOT + "/artifacts/video/ffprobe.json", JSON.stringify({ mp4, webm }, null, 2) + "\n");
' "$probe_mp4" "$probe_webm"

# Wartości z ffprobe.
read -r MP4_CODEC MP4_PIXFMT MP4_W MP4_H MP4_FPS MP4_PROFILE MP4_AUDIO_STREAMS < <(node -e '
const fs = require("fs");
const p = JSON.parse(fs.readFileSync("artifacts/video/ffprobe.json", "utf8")).mp4;
const v = p.streams.find((s) => s.codec_type === "video");
const audio = p.streams.filter((s) => s.codec_type === "audio").length;
const fps = String(v.avg_frame_rate || "").split("/").reduce((a, b) => (b ? a / Number(b) : a));
console.log([v.codec_name, v.pix_fmt, v.width, v.height, Math.round(fps * 100) / 100, v.profile || "-", audio].join(" "));
')
MP4_DURATION="$(node -e 'console.log(Number(JSON.parse(require("fs").readFileSync("artifacts/video/ffprobe.json","utf8")).mp4.format.duration).toFixed(2))')"
MP4_SIZE="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("artifacts/video/ffprobe.json","utf8")).mp4.format.size)')"
MP4_BITRATE="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("artifacts/video/ffprobe.json","utf8")).mp4.format.bit_rate)')"

read -r WEBM_CODEC WEBM_PIXFMT WEBM_W WEBM_H WEBM_FPS < <(node -e '
const fs = require("fs");
const p = JSON.parse(fs.readFileSync("artifacts/video/ffprobe.json", "utf8")).webm;
const v = p.streams.find((s) => s.codec_type === "video");
const fps = String(v.avg_frame_rate || "").split("/").reduce((a, b) => (b ? a / Number(b) : a));
console.log([v.codec_name, v.pix_fmt, v.width, v.height, Math.round(fps * 100) / 100].join(" "));
')
WEBM_DURATION="$(node -e 'console.log(Number(JSON.parse(require("fs").readFileSync("artifacts/video/ffprobe.json","utf8")).webm.format.duration).toFixed(2))')"
WEBM_SIZE="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("artifacts/video/ffprobe.json","utf8")).webm.format.size)')"

# Kontener MP4: kolejność skrzynek moov (metadane) przed mdat (dane) = faststart.
FASTSTART="$(node -e '
const fs = require("fs");
const buf = fs.readFileSync(process.env.MP4);
const boxes = [];
let offset = 0;
while (offset + 8 <= buf.length) {
  const size = buf.readUInt32BE(offset);
  const type = buf.toString("ascii", offset + 4, offset + 8);
  boxes.push(type);
  if (size < 8) break;
  offset += size;
}
const moov = boxes.indexOf("moov");
const mdat = boxes.indexOf("mdat");
console.log(moov >= 0 && mdat >= 0 && moov < mdat ? "TAK" : "NIE");
')"

# Klatki kontrolne (czas w sekundach + etykieta kroku).
STAMPS=(
  "2|01|Katalog 12 przepisów"
  "8|02|Filtry i wyszukiwanie"
  "17|03|Szczegóły, ulubione, porcje"
  "28|04|Plan tygodnia"
  "38|05|Lista zakupów"
  "47|06|Formularz własnego przepisu"
  "55|07|Tryb offline (Service Worker)"
  "62|08|Dane lokalne w IndexedDB"
  "66|09|Finał"
)
i=0
for entry in "${STAMPS[@]}"; do
  IFS='|' read -r sec num label <<< "$entry"
  i=$((i + 1))
  out="$FRAMES/frame-${num}-${sec}s.png"
  "$FFMPEG" -y -loglevel error -ss "$sec" -i "$MP4" -frames:v 1 -vf "scale=720:450:flags=lanczos" "$out"
  [ -s "$out" ] || fail "Nie udało się wyciągnąć klatki z sekundy $sec."
done

# Plansza kontaktowa 3×3 z podpisami (sharp + SVG).
node -e '
(async () => {
const sharp = require("sharp");
const path = require("path");
const fs = require("fs");
const dir = process.env.FRAMES;
const stamps = [
  ["frame-01-2s.png", "01 · 0:02 — Katalog 12 przepisów"],
  ["frame-02-8s.png", "02 · 0:08 — Filtry i wyszukiwanie"],
  ["frame-03-17s.png", "03 · 0:17 — Szczegóły, ulubione, porcje"],
  ["frame-04-28s.png", "04 · 0:28 — Plan tygodnia"],
  ["frame-05-38s.png", "05 · 0:38 — Lista zakupów"],
  ["frame-06-47s.png", "06 · 0:47 — Formularz własnego przepisu"],
  ["frame-07-55s.png", "07 · 0:55 — Tryb offline (Service Worker)"],
  ["frame-08-62s.png", "08 · 1:02 — Dane lokalne w IndexedDB"],
  ["frame-09-66s.png", "09 · 1:06 — Finał"],
];
const W = 640, H = 400, LABEL = 38, GAP = 14, COLS = 3;
const cellW = W, cellH = H + LABEL;
const sheetW = COLS * cellW + (COLS + 1) * GAP;
const rows = Math.ceil(stamps.length / COLS);
const sheetH = rows * cellH + (rows + 1) * GAP;
const composites = [];
for (let i = 0; i < stamps.length; i++) {
  const [file, label] = stamps[i];
  const col = i % COLS, row = Math.floor(i / COLS);
  const x = GAP + col * (cellW + GAP), y = GAP + row * (cellH + GAP);
  const img = await sharp(path.join(dir, file)).resize(W, H, { fit: "cover" }).png().toBuffer();
  const svg = Buffer.from(`<svg width="${W}" height="${LABEL}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#2a2018"/><text x="14" y="25" font-family="Helvetica, Arial, sans-serif" font-size="15" font-weight="600" fill="#fff7ea">${label.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text></svg>`);
  composites.push({ input: img, left: x, top: y });
  composites.push({ input: svg, left: x, top: y + H });
}
await sharp({ create: { width: sheetW, height: sheetH, channels: 4, background: "#efe6d8" } })
  .composite(composites)
  .png()
  .toFile(path.join(dir, "contact-sheet.png"));
console.log(`${sheetW}x${sheetH}`);
})().catch((error) => { console.error(error); process.exit(1); });
' > /dev/null

# Asercje jakościowe.
STATUS="OK"
NOTES=()
check() { # nazwa, warunek
  if [ "$2" = "1" ]; then NOTES+=("  [OK] $1"); else NOTES+=("  [BŁĄD] $1"); STATUS="BŁĄD"; fi
}
[ "$MP4_CODEC" = "h264" ] && check "MP4: kodek wideo H.264" 1 || check "MP4: kodek wideo H.264 (jest: $MP4_CODEC)" 0
[ "$MP4_PIXFMT" = "yuv420p" ] && check "MP4: pikselformat yuv420p (zgodny z odtwarzaczami i przeglądarkami)" 1 || check "MP4: pikselformat yuv420p (jest: $MP4_PIXFMT)" 0
[ "$MP4_W" = "1440" ] && [ "$MP4_H" = "900" ] && check "MP4: rozdzielczość 1440×900" 1 || check "MP4: rozdzielczość 1440×900 (jest: ${MP4_W}×${MP4_H})" 0
[ "$MP4_FPS" = "25" ] && check "MP4: stałe 25 kl./s" 1 || check "MP4: stałe 25 kl./s (jest: $MP4_FPS)" 0
node -e 'const d=Number(process.argv[1]); process.exit(d >= 60 && d <= 120 ? 0 : 1)' "$MP4_DURATION" && check "MP4: czas trwania 60–120 s (jest: ${MP4_DURATION} s)" 1 || check "MP4: czas trwania 60–120 s (jest: ${MP4_DURATION} s)" 0
[ "$FASTSTART" = "TAK" ] && check "MP4: faststart — skrzynka moov przed mdat (gotowe do strumieniowania)" 1 || check "MP4: faststart — skrzynka moov przed mdat" 0
[ "$MP4_AUDIO_STREAMS" = "0" ] && check "MP4: ścieżka wideo bez dźwięku (napisy polskie wypalone w obrazie)" 1 || check "MP4: brak dodatkowej ścieżki audio (są: $MP4_AUDIO_STREAMS)" 0
[ "$WEBM_CODEC" = "vp9" ] || [ "$WEBM_CODEC" = "vp8" ] && check "WebM: kodek wideo ${WEBM_CODEC} (źródło nagrania Playwright)" 1 || check "WebM: kodek VP8/VP9 (jest: $WEBM_CODEC)" 0
[ "$WEBM_W" = "1440" ] && [ "$WEBM_H" = "900" ] && check "WebM: rozdzielczość 1440×900" 1 || check "WebM: rozdzielczość 1440×900 (jest: ${WEBM_W}×${WEBM_H})" 0
node -e 'const a=Number(process.argv[1]), b=Number(process.argv[2]); process.exit(Math.abs(a-b) < 0.5 ? 0 : 1)' "$MP4_DURATION" "$WEBM_DURATION" && check "Czas MP4 i WebM zgodny (${MP4_DURATION} s vs ${WEBM_DURATION} s)" 1 || check "Czas MP4 i WebM zgodny (${MP4_DURATION} s vs ${WEBM_DURATION} s)" 0
FRAME_COUNT="$(find "$FRAMES" -maxdepth 1 -name 'frame-*.png' | wc -l | tr -d ' ')"
[ "$FRAME_COUNT" = "9" ] && check "Wyciągnięto 9 klatek kontrolnych do artifacts/video/frames/" 1 || check "Liczba klatek kontrolnych = 9 (jest: $FRAME_COUNT)" 0
[ -s "$FRAMES/contact-sheet.png" ] && check "Zbudowano planszę kontaktową artifacts/video/frames/contact-sheet.png" 1 || check "Plansza kontaktowa" 0

{
  echo "WERYFIKACJA WIDEO — KULINARIA MVP R02"
  echo "Data: $(date '+%Y-%m-%d %H:%M:%S %Z')"
  echo
  echo "Pliki:"
  echo "  artifacts/video/kulinaria-mvp-r02-demo.mp4   $((MP4_SIZE / 1024)) KB  (H.264, $MP4_PROFILE, ${MP4_W}×${MP4_H}, ${MP4_FPS} kl./s, ${MP4_DURATION} s, ${MP4_BITRATE} b/s)"
  echo "  artifacts/video/kulinaria-mvp-r02-demo.webm  $((WEBM_SIZE / 1024)) KB  (${WEBM_CODEC}, ${WEBM_W}×${WEBM_H}, ${WEBM_FPS} kl./s, ${WEBM_DURATION} s)"
  echo
  echo "Scenariusz demonstracji (napisy polskie w obrazie):"
  echo "  1. Katalog 12 przepisów — wyszukiwanie „twaróg” (3 wyniki)"
  echo "  2. Filtry: kategoria Obiad, czas do 60 min, sortowanie Najwyżej oceniane, reset"
  echo "  3. Szczegóły „Pierogi ruskie” — ulubione, zmniejszenie porcji 4 → 2, dodanie do listy zakupów"
  echo "  4. Plan tygodnia — przypisanie 3 posiłków (pierogi, curry, żurek)"
  echo "  5. Lista zakupów — scalenie składników z przepisu i planu, odhaczenie 2 pozycji"
  echo "  6. Nowy przepis „Kluski śląskie babci Halinki” — wypełnienie formularza, podgląd składników, zapis"
  echo "  7. Tryb offline — przeładowanie strony bez sieci z cache Service Workera (bez błędów)"
  echo "  8. Powrót do sieci — dane nadal w IndexedDB (lista zakupów, plan, ulubione)"
  echo
  echo "Kluczowe ustalenia:"
  printf '%s\n' "${NOTES[@]}"
  echo
  echo "WYNIK: $STATUS"
} | tee "$REPORT"

[ "$STATUS" = "OK" ] || exit 1
echo "Raport: artifacts/video/verification.txt"
