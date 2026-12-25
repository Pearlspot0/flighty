import type * as maplibregl from 'maplibre-gl';

const AIRCRAFT_PATHS: Record<string, string> = {
  // Commercial jetliner (swept wings + twin engine silhouette)
  'ac-commercial':
    'M32 4c1.9 0 3.2 2.2 3.2 5.4v12.8l19.4 11.4c1 .6 1.4 1.3 1.4 2.4v2.3c0 .8-.7 1.2-1.5 1L35.2 33.8v11.6l7.2 4.8c.5.3.8.9.8 1.5v2c0 .6-.6 1-1.2.8L32 51.6l-10 2.9c-.6.2-1.2-.2-1.2-.8v-2c0-.6.3-1.2.8-1.5l7.2-4.8V33.8L9.5 39.3c-.8.2-1.5-.2-1.5-1V36c0-1.1.4-1.8 1.4-2.4l19.4-11.4V9.4C28.8 6.2 30.1 4 32 4z',
  // Widebody / 4-engine freighter silhouette
  'ac-cargo':
    'M32 3c2.2 0 3.8 2.4 3.8 5.8v11.5l20.8 12.2c.9.5 1.4 1.3 1.4 2.4v2.6c0 .8-.7 1.3-1.6 1l-11.6-3.4v2.5c0 .7-.6 1.2-1.3 1.2h-1.4c-.7 0-1.3-.5-1.3-1.2v-3.7l-5-1.4v12.4l8.4 5.2c.5.3.8.9.8 1.5v2.2c0 .7-.6 1.1-1.3.9L32 52.2l-11.7 3.5c-.7.2-1.3-.2-1.3-.9v-2.2c0-.6.3-1.2.8-1.5l8.4-5.2V32.5l-5 1.4v3.7c0 .7-.6 1.2-1.3 1.2h-1.4c-.7 0-1.3-.5-1.3-1.2v-2.5L7.6 38.5c-.9.3-1.6-.2-1.6-1v-2.6c0-1.1.5-1.9 1.4-2.4l20.8-12.2V8.8C28.2 5.4 29.8 3 32 3z',
  // Military transport / tactical silhouette
  'ac-military':
    'M32 5c2.2 0 3.6 2.5 3.6 6v10.5l19 8.5c1 .5 1.4 1.2 1.4 2.3v2.5c0 .8-.7 1.2-1.5 1L35.6 31.8v15.4l10.2 3.8c.6.2 1 .8 1 1.4v2c0 .6-.5 1-1.2.9L32 52.8l-13.6 2.5c-.7.1-1.2-.3-1.2-.9v-2c0-.6.4-1.2 1-1.4l10.2-3.8V31.8L9.5 35.8c-.8.2-1.5-.2-1.5-1v-2.5c0-1.1.4-1.8 1.4-2.3l19-8.5V11c0-3.5 1.4-6 3.6-6z',
  // Sleek Business Jet / General Aviation
  'ac-ga':
    'M32 7c1.4 0 2.5 2 2.5 5v12.2l16.5 9.2c.8.5 1 1.1 1 2v1.6c0 .7-.6 1.1-1.3.9l-16.2-4.6v11.8l6.8 4c.4.3.7.7.7 1.3v1.6c0 .6-.5.9-1.1.8L32 50.6l-8.9 2.2c-.6.1-1.1-.2-1.1-.8v-1.6c0-.6.3-1 .7-1.3l6.8-4V33.3l-16.2 4.6c-.7.2-1.3-.2-1.3-.9v-1.6c0-.9.2-1.5 1-2l16.5-9.2V12c0-3 1.1-5 2.5-5z',
};

/** Synchronously renders a crisp white Path2D silhouette into raw ImageData for MapLibre SDF coloring. */
function renderAircraftImageData(pathData: string, size = 64): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return new ImageData(size, size);
  }
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#FFFFFF';
  const path = new Path2D(pathData);
  ctx.fill(path);
  return ctx.getImageData(0, 0, size, size);
}

/** Synchronously generates a meteorological wind barb icon (rotated by windDirDeg on map). */
function renderWindBarbImageData(speedKts: number): ImageData {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new ImageData(size, size);

  const cx = size / 2;
  const bottomY = size - 14;
  const topY = 10;

  ctx.strokeStyle = '#38BDF8';
  ctx.fillStyle = '#38BDF8';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Station dot
  ctx.beginPath();
  ctx.arc(cx, bottomY, 3.4, 0, Math.PI * 2);
  ctx.fill();

  // Wind staff
  ctx.beginPath();
  ctx.moveTo(cx, bottomY);
  ctx.lineTo(cx, topY);
  ctx.stroke();

  let remaining = Math.round(speedKts / 5) * 5;
  let y = topY;

  // 50-knot pennants
  while (remaining >= 50 && y < bottomY - 12) {
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + 15, y + 3);
    ctx.lineTo(cx, y + 8);
    ctx.closePath();
    ctx.fill();
    y += 10;
    remaining -= 50;
  }

  // 10-knot full barbs
  while (remaining >= 10 && y < bottomY - 6) {
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + 14, y - 4);
    ctx.stroke();
    y += 5.5;
    remaining -= 10;
  }

  // 5-knot half barb
  if (remaining >= 5 && y < bottomY - 4) {
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + 8, y - 2.5);
    ctx.stroke();
  }

  return ctx.getImageData(0, 0, size, size);
}

/** Synchronously registers all aircraft SDF silhouettes and wind barb sprites onto the MapLibre instance. */
export function registerMapIconsSync(map: maplibregl.Map): void {
  for (const [id, pathData] of Object.entries(AIRCRAFT_PATHS)) {
    if (!map.hasImage(id)) {
      const imgData = renderAircraftImageData(pathData, 64);
      map.addImage(id, imgData, { sdf: true, pixelRatio: 2 });
    }
  }

  const buckets = [35, 50, 70, 85, 100, 115, 130, 145, 160];
  for (const kts of buckets) {
    const id = `wind-barb-${kts}`;
    if (!map.hasImage(id)) {
      const imgData = renderWindBarbImageData(kts);
      map.addImage(id, imgData, { pixelRatio: 2 });
    }
  }
}

export function getWindBarbIconId(speedKts: number): string {
  const buckets = [35, 50, 70, 85, 100, 115, 130, 145, 160];
  let best = buckets[0];
  let minDiff = Math.abs(speedKts - best);
  for (const b of buckets) {
    const diff = Math.abs(speedKts - b);
    if (diff < minDiff) {
      minDiff = diff;
      best = b;
    }
  }
  return `wind-barb-${best}`;
}
