// QR code for the booking link: drawn on screen as SVG, and saved as a PNG poster
// that the practice can print and put on the wall or the reception desk.
import qrcode from './vendor/qrcode-generator.js'; // disimpan di repo: QR tetap jalan tanpa CDN
import { escapeHtml } from './format.js';

const INK = '#141413';
const PAPAN = '#8A361D'; // oranye bata papan praktik (--papan di js/tailwind-setup.js)
const FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
const QUIET = 2; // empty modules around the code, so phones can find its edges

function makeQr(text) {
  const qr = qrcode(0, 'M'); // type 0 = smallest size that fits; M = medium error correction
  qr.addData(text);
  qr.make();
  return qr;
}

/** SVG markup of the QR code (dark on white, scales to its container). */
export function qrSvg(text, label = 'QR code') {
  const qr = makeQr(text);
  const size = qr.getModuleCount();
  let path = '';
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (qr.isDark(row, col)) path += `M${col + QUIET} ${row + QUIET}h1v1h-1z`;
    }
  }
  const box = size + QUIET * 2;
  return `<svg viewBox="0 0 ${box} ${box}" role="img" aria-label="${escapeHtml(label)}" shape-rendering="crispEdges">
    <rect width="${box}" height="${box}" fill="#fff"/><path d="${path}" fill="${INK}"/></svg>`;
}

/** Save a printable PNG: practice name, "Scan untuk booking", the QR code and the link. */
export async function downloadQrPoster(text, { title, fileName = 'qr-booking.png' }) {
  await document.fonts?.ready;
  const qr = makeQr(text);
  const size = qr.getModuleCount();
  const width = 1080;
  const height = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;

  // Kepala poster: papan praktik dengan garis bingkai di dalamnya.
  await document.fonts?.load(`800 60px ${FONT}`).catch(() => {});
  ctx.font = `800 64px ${FONT}`;
  const names = wrap(ctx, title, width - 260).slice(0, 2);
  const board = 210 + names.length * 78;
  ctx.fillStyle = PAPAN;
  ctx.beginPath();
  ctx.roundRect(60, 60, width - 120, board, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 238, 228, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(78, 78, width - 156, board - 36, 18);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  let y = 180;
  for (const line of names) {
    ctx.fillText(line, width / 2, y);
    y += 78;
  }
  ctx.font = `500 38px ${FONT}`;
  ctx.fillStyle = '#FDEEE4';
  ctx.fillText('Scan untuk booking online', width / 2, y + 6);
  y = 60 + board;

  // Whole-pixel squares: fractional sizes leave thin seams that confuse phone cameras.
  const cell = Math.floor(720 / (size + QUIET * 2));
  const qrSize = cell * (size + QUIET * 2);
  const left = Math.round((width - qrSize) / 2);
  const top = Math.round(y + 40);
  ctx.fillStyle = INK;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (qr.isDark(row, col)) ctx.fillRect(left + (col + QUIET) * cell, top + (row + QUIET) * cell, cell, cell);
    }
  }

  ctx.font = `500 28px ${FONT}`;
  ctx.fillStyle = '#6B6962';
  let linkY = top + qrSize + 70;
  for (const line of wrap(ctx, text, width - 160)) {
    ctx.fillText(line, width / 2, linkY);
    linkY += 38;
  }
  ctx.font = `600 28px ${FONT}`;
  ctx.fillText('Dibuat dengan NAKESA', width / 2, height - 60);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Split text into lines that fit `maxWidth` (long words such as links are split by character). */
function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const char of word) {
      if (ctx.measureText(line + char).width > maxWidth) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}
