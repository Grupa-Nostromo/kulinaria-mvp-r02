/**
 * Generuje ikony PWA (SVG -> PNG) oraz favicon.
 * Uruchomienie: node scripts/generate-icons.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = resolve(root, 'public');
const iconsDir = resolve(publicDir, 'icons');

function iconSvg({ maskable = false } = {}) {
  const radius = maskable ? 0 : 112;
  const inner = `
    <g>
      <ellipse cx="256" cy="378" rx="148" ry="34" fill="#3B1A0D" opacity="0.28" />
      <ellipse cx="256" cy="366" rx="166" ry="42" fill="#FFF6E7" />
      <ellipse cx="256" cy="360" rx="150" ry="32" fill="#F3E3CC" />
      <ellipse cx="256" cy="356" rx="132" ry="24" fill="#FFF9EF" />
      <path d="M122 350 C 122 248 180 172 256 172 C 332 172 390 248 390 350 C 390 356 385 360 378 360 L134 360 C 127 360 122 356 122 350 Z" fill="url(#cloche)" />
      <path d="M122 350 C 122 248 180 172 256 172 C 332 172 390 248 390 350" fill="none" stroke="#E0C6A2" strokeWidth="6" strokeLinecap="round" />
      <path d="M164 292 C 176 236 214 206 262 202" fill="none" stroke="#FFFFFF" strokeWidth="16" strokeLinecap="round" opacity="0.7" />
      <path d="M336 262 C 348 286 352 310 350 334" fill="none" stroke="#E9D3B3" strokeWidth="9" strokeLinecap="round" opacity="0.65" />
      <rect x="236" y="126" width="40" height="42" rx="14" fill="#E9C896" />
      <circle cx="256" cy="120" r="28" fill="#F6DBA9" />
      <circle cx="248" cy="111" r="10" fill="#FFF3D8" opacity="0.85" />
      <g transform="translate(338 214) rotate(24)">
        <path d="M0 0 C 22 -34 66 -40 92 -10 C 66 22 24 26 0 0 Z" fill="#6E9A55" />
        <path d="M4 0 C 30 -10 58 -12 84 -9" fill="none" stroke="#DCEBCB" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
      </g>
      <g transform="translate(354 246) rotate(-16)">
        <path d="M0 0 C 16 -24 46 -28 66 -8 C 46 15 18 18 0 0 Z" fill="#86AE69" />
        <path d="M4 0 C 22 -7 40 -8 58 -6" fill="none" stroke="#E7F1D8" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
      </g>
      <circle cx="96" cy="132" r="7" fill="#FFE9C9" opacity="0.6" />
      <circle cx="418" cy="122" r="10" fill="#FFE9C9" opacity="0.38" />
      <circle cx="430" cy="372" r="7" fill="#FFE9C9" opacity="0.45" />
      <circle cx="84" cy="288" r="5" fill="#FFE9C9" opacity="0.5" />
      <g fill="none" stroke="#FFE9C9" strokeWidth="7" strokeLinecap="round" opacity="0.5">
        <path d="M92 92 q 12 -16 24 0 q 12 -16 24 0" />
      </g>
    </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#D46C3F" />
      <stop offset="0.55" stop-color="#C4552F" />
      <stop offset="1" stop-color="#9A3A1D" />
    </linearGradient>
    <radialGradient id="glow" cx="0.22" cy="0.16" r="0.7">
      <stop offset="0" stop-color="#FFD9A8" stop-opacity="0.5" />
      <stop offset="1" stop-color="#FFD9A8" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="cloche" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#FFF9EE" />
      <stop offset="0.6" stop-color="#F6E6CD" />
      <stop offset="1" stop-color="#E9D2AE" />
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="${radius}" fill="url(#bg)" />
  <rect width="512" height="512" rx="${radius}" fill="url(#glow)" />
  <circle cx="430" cy="70" r="130" fill="#FFFFFF" opacity="0.08" />
  <circle cx="60" cy="450" r="110" fill="#3B1A0D" opacity="0.12" />
  ${maskable ? `<g transform="translate(256 256) scale(0.76) translate(-256 -256)">${inner}</g>` : inner}
</svg>`;
}

async function main() {
  await mkdir(iconsDir, { recursive: true });
  const standard = iconSvg();
  const maskable = iconSvg({ maskable: true });
  await writeFile(resolve(publicDir, 'favicon.svg'), standard, 'utf8');
  await writeFile(resolve(publicDir, 'icons', 'icon.svg'), standard, 'utf8');

  const jobs = [
    { svg: standard, file: resolve(iconsDir, 'icon-192.png'), size: 192, maskable: false },
    { svg: standard, file: resolve(iconsDir, 'icon-512.png'), size: 512, maskable: false },
    { svg: maskable, file: resolve(iconsDir, 'icon-maskable-512.png'), size: 512, maskable: true },
    { svg: standard, file: resolve(publicDir, 'apple-touch-icon.png'), size: 180, maskable: true },
  ];
  for (const job of jobs) {
    await sharp(Buffer.from(job.svg))
      .resize(job.size, job.size)
      .png({ compressionLevel: 9 })
      .toFile(job.file);
    console.log(`✓ ${job.file.replace(root + '/', '')} (${job.size}×${job.size})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
