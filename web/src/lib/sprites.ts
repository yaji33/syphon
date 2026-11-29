// Modular Sprite Sheet Loader with Border Flood-Fill / Magenta Chroma-Key Transparency & Pixelization
import { assetUrl } from "./assets";

export type BuildingSpriteKey =
  | "bellTower"
  | "windmill"
  | "inn"
  | "conservatory"
  | "blacksmith"
  | "market"
  | "gazebo"
  | "cottage"
  | "shrine"
  | "apothecary"
  | "bakery"
  | "library"
  | "stable"
  | "apiary"
  | "tavern"
  | "campOutpost";

export type PropSpriteKey =
  | "oakTree"
  | "pineTree"
  | "berryBush"
  | "well"
  | "campfire"
  | "pumpkins"
  | "rogue"
  | "mushroom"
  | "chest"
  | "lantern"
  | "barrels"
  | "fox"
  | "bridge"
  | "noticeBoard"
  | "wagon"
  | "scarecrow"
  | "bench"
  | "firewood"
  | "sheep"
  | "chicken"
  | "waystone"
  | "baker"
  | "herbalist"
  | "blacksmithNpc"
  | "elder"
  | "merchant"
  | "farmer"
  | "bard"
  | "cat"
  | "bunny"
  | "rogueFront"
  | "rogueSide"
  | "rogueBack"
  | "wideBridge"
  | "dock"
  | "reeds"
  | "lilyPads"
  | "fernPatch"
  | "mossRock"
  | "signpost"
  | "hayTrough"
  | "duck"
  | "willowTree"
  | "mapleTree"
  | "cedarTree"
  | "mountain";

export interface SpriteAtlas {
  buildings: Record<BuildingSpriteKey, HTMLCanvasElement>;
  props: Record<PropSpriteKey, HTMLCanvasElement>;
}

const PROP_KEYS: PropSpriteKey[] = [
  "oakTree",
  "pineTree",
  "berryBush",
  "well",
  "campfire",
  "pumpkins",
  "rogue",
  "mushroom",
  "chest",
];

const EXTRA_PROP_KEYS: { key: PropSpriteKey; col: number; row: number }[] = [
  { key: "lantern", col: 0, row: 2 },
  { key: "barrels", col: 1, row: 2 },
  { key: "fox", col: 2, row: 2 },
];

const WORLD_DETAIL_KEYS: PropSpriteKey[] = [
  "bridge",
  "noticeBoard",
  "wagon",
  "scarecrow",
  "bench",
  "firewood",
  "sheep",
  "chicken",
  "waystone",
];

const CHARACTER_KEYS: PropSpriteKey[] = [
  "baker",
  "herbalist",
  "blacksmithNpc",
  "elder",
  "merchant",
  "farmer",
  "bard",
  "cat",
  "bunny",
];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

/**
 * Slices a single cell from a 3x3 sprite sheet, flood-fills exterior white background
 * to transparent alpha (preserving interior white highlights like mushroom spots!),
 * feathers the 1px anti-aliased edge, and auto-trims to tight bounds.
 */
function extractTransparentCell(
  img: HTMLImageElement,
  col: number,
  row: number
): HTMLCanvasElement {
  const cellW = Math.floor(img.naturalWidth / 3);
  const cellH = Math.floor(img.naturalHeight / 3);

  const canvas = document.createElement("canvas");
  canvas.width = cellW;
  canvas.height = cellH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, col * cellW, row * cellH, cellW, cellH, 0, 0, cellW, cellH);

  const imgData = ctx.getImageData(0, 0, cellW, cellH);
  const data = imgData.data;
  const visited = new Uint8Array(cellW * cellH);

  const isNearWhite = (idx: number) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);
    return min > 224 && max - min < 26;
  };

  // BFS flood-fill from all 4 outer border edges of the cell
  const queue = new Int32Array(cellW * cellH);
  let head = 0;
  let tail = 0;

  const enqueue = (x: number, y: number) => {
    const p = y * cellW + x;
    if (visited[p]) return;
    const idx = p * 4;
    if (!isNearWhite(idx)) return;
    visited[p] = 1;
    queue[tail++] = p;
  };

  for (let x = 0; x < cellW; x++) {
    enqueue(x, 0);
    enqueue(x, cellH - 1);
  }
  for (let y = 0; y < cellH; y++) {
    enqueue(0, y);
    enqueue(cellW - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % cellW;
    const y = (p - x) / cellW;
    data[p * 4 + 3] = 0; // transparent

    if (x > 0) enqueue(x - 1, y);
    if (x < cellW - 1) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y < cellH - 1) enqueue(x, y + 1);
  }

  // Soft 1px fringe cleanup on pixels bordering transparent background
  for (let y = 1; y < cellH - 1; y++) {
    for (let x = 1; x < cellW - 1; x++) {
      const p = y * cellW + x;
      const idx = p * 4;
      if (data[idx + 3] === 0) continue;
      const hasTransNeighbor =
        data[(p - 1) * 4 + 3] === 0 ||
        data[(p + 1) * 4 + 3] === 0 ||
        data[(p - cellW) * 4 + 3] === 0 ||
        data[(p + cellW) * 4 + 3] === 0;
      if (hasTransNeighbor) {
        const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
        if (lum > 195) {
          data[idx + 3] = Math.max(0, Math.round((255 - lum) * 3.5));
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Tight bounding-box auto-trim
  let minX = cellW;
  let minY = cellH;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      if (data[(y * cellW + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return canvas;

  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;
  const trimmed = document.createElement("canvas");
  trimmed.width = trimW;
  trimmed.height = trimH;
  trimmed.getContext("2d")!.drawImage(canvas, minX, minY, trimW, trimH, 0, 0, trimW, trimH);
  return trimmed;
}

/**
 * Downsamples a trimmed sprite cleanly onto a crisp pixel-art grid with hard alpha edges
 * so every building, prop, and villager shares razor-sharp, unified 16-bit/32-bit pixel density.
 */
function pixelizeSprite(src: HTMLCanvasElement, targetPixelH: number): HTMLCanvasElement {
  const aspect = src.width / src.height;
  const pw = Math.max(12, Math.round(targetPixelH * aspect));
  const ph = Math.max(12, Math.round(targetPixelH));
  const out = document.createElement("canvas");
  out.width = pw;
  out.height = ph;
  const octx = out.getContext("2d", { willReadFrequently: true })!;
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = "medium";
  octx.drawImage(src, 0, 0, pw, ph);

  const imgData = octx.getImageData(0, 0, pw, ph);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 130) {
      d[i + 3] = 0;
    } else {
      d[i + 3] = 255;
      // Subtle color quantization for authentic hand-crafted pixel-art palette crispness
      d[i] = Math.round(d[i] / 8) * 8;
      d[i + 1] = Math.round(d[i + 1] / 8) * 8;
      d[i + 2] = Math.round(d[i + 2] / 8) * 8;
    }
  }
  octx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Slices a 3x1 horizontal turnaround sheet on a solid bright magenta (#FF00FF) key background
 * with crisp chroma-key removal + magenta fringe cleanup and tight auto-trim.
 */
const NATURE_DETAIL_KEYS: PropSpriteKey[] = [
  "wideBridge",
  "dock",
  "reeds",
  "lilyPads",
  "fernPatch",
  "mossRock",
  "signpost",
  "hayTrough",
  "duck",
];

function extractMagentaKeyCell(
  img: HTMLImageElement,
  col: number,
  row: number,
  cols: number,
  rows: number,
  targetH = 56,
  insetPx = 0
): HTMLCanvasElement {
  const rawW = Math.floor(img.naturalWidth / cols);
  const rawH = Math.floor(img.naturalHeight / rows);
  const cellW = Math.max(8, rawW - insetPx * 2);
  const cellH = Math.max(8, rawH - insetPx * 2);
  const canvas = document.createElement("canvas");
  canvas.width = cellW;
  canvas.height = cellH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(
    img,
    col * rawW + insetPx,
    row * rawH + insetPx,
    cellW,
    cellH,
    0,
    0,
    cellW,
    cellH
  );

  const imgData = ctx.getImageData(0, 0, cellW, cellH);
  const d = imgData.data;

  // Remove magenta background & pink JPEG fringe pixels
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const isMagenta = r > 155 && b > 155 && g < Math.min(r, b) - 55;
    if (isMagenta) {
      d[i + 3] = 0;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  let minX = cellW;
  let minY = cellH;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      if (d[(y * cellW + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return canvas;
  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const trimmed = document.createElement("canvas");
  trimmed.width = tw;
  trimmed.height = th;
  trimmed.getContext("2d")!.drawImage(canvas, minX, minY, tw, th, 0, 0, tw, th);
  return pixelizeSprite(trimmed, targetH);
}

let cachedAtlasPromise: Promise<SpriteAtlas> | null = null;

export function loadSpriteAtlas(): Promise<SpriteAtlas> {
  if (cachedAtlasPromise) return cachedAtlasPromise;
  cachedAtlasPromise = Promise.all([
    loadImage(assetUrl("props-sheet.jpg")),
    loadImage(assetUrl("extras-sheet.jpg")),
    loadImage(assetUrl("world-details-sheet.jpg")),
    loadImage(assetUrl("characters-sheet.jpg")),
    loadImage(assetUrl("rogue-turnaround.jpg")),
    loadImage(assetUrl("nature-details-sheet.jpg")),
    loadImage(assetUrl("grand-buildings-1.jpg")),
    loadImage(assetUrl("grand-buildings-2.jpg")),
    loadImage(assetUrl("grand-buildings-3.jpg")),
    loadImage(assetUrl("grand-buildings-4.jpg")),
    loadImage(assetUrl("flora-mountains-sheet.jpg")),
  ]).then(([pImg, eImg, wImg, cImg, rImg, nImg, g1Img, g2Img, g3Img, g4Img, fImg]) => {
    const buildings = {} as Record<BuildingSpriteKey, HTMLCanvasElement>;
    const props = {} as Record<PropSpriteKey, HTMLCanvasElement>;

    // 4 High-Detail 2x2 Grand Building Batches (16 full-scale 16-bit SNES RPG buildings!)
    buildings.inn = extractMagentaKeyCell(g1Img, 0, 0, 2, 2, 162, 2);
    buildings.tavern = extractMagentaKeyCell(g1Img, 1, 0, 2, 2, 158, 2);
    buildings.bakery = extractMagentaKeyCell(g1Img, 0, 1, 2, 2, 156, 2);
    buildings.blacksmith = extractMagentaKeyCell(g1Img, 1, 1, 2, 2, 156, 2);

    buildings.bellTower = extractMagentaKeyCell(g2Img, 0, 0, 2, 2, 178, 8);
    buildings.windmill = extractMagentaKeyCell(g2Img, 1, 0, 2, 2, 176, 8);
    buildings.library = extractMagentaKeyCell(g2Img, 0, 1, 2, 2, 176, 8);
    buildings.conservatory = extractMagentaKeyCell(g2Img, 1, 1, 2, 2, 160, 8);

    buildings.apothecary = extractMagentaKeyCell(g3Img, 0, 0, 2, 2, 158, 2);
    buildings.market = extractMagentaKeyCell(g3Img, 1, 0, 2, 2, 154, 2);
    buildings.gazebo = extractMagentaKeyCell(g3Img, 0, 1, 2, 2, 158, 2);
    buildings.stable = extractMagentaKeyCell(g3Img, 1, 1, 2, 2, 156, 2);

    buildings.cottage = extractMagentaKeyCell(g4Img, 0, 0, 2, 2, 156, 2);
    buildings.apiary = extractMagentaKeyCell(g4Img, 1, 0, 2, 2, 154, 2);
    buildings.shrine = extractMagentaKeyCell(g4Img, 0, 1, 2, 2, 160, 2);
    buildings.campOutpost = extractMagentaKeyCell(g4Img, 1, 1, 2, 2, 152, 2);

    PROP_KEYS.forEach((key, idx) => {
      const raw = extractTransparentCell(pImg, idx % 3, Math.floor(idx / 3));
      const h = key === "oakTree" || key === "pineTree" ? 104 : 56;
      props[key] = pixelizeSprite(raw, h);
    });
    EXTRA_PROP_KEYS.forEach(({ key, col, row }) => {
      const raw = extractTransparentCell(eImg, col, row);
      props[key] = pixelizeSprite(raw, 56);
    });
    WORLD_DETAIL_KEYS.forEach((key, idx) => {
      const raw = extractTransparentCell(wImg, idx % 3, Math.floor(idx / 3));
      const h = key === "bridge" || key === "waystone" || key === "scarecrow" || key === "wagon" ? 72 : 52;
      props[key] = pixelizeSprite(raw, h);
    });
    CHARACTER_KEYS.forEach((key, idx) => {
      const raw = extractTransparentCell(cImg, idx % 3, Math.floor(idx / 3));
      const h = key === "cat" || key === "bunny" ? 42 : 54;
      props[key] = pixelizeSprite(raw, h);
    });

    // 3-View Pixel-Art Rogue Turnaround (Front / Right Side / Back)
    props.rogueFront = extractMagentaKeyCell(rImg, 0, 0, 3, 1, 56);
    props.rogueSide = extractMagentaKeyCell(rImg, 1, 0, 3, 1, 56);
    props.rogueBack = extractMagentaKeyCell(rImg, 2, 0, 3, 1, 56);

    // 3x3 Magenta-Key Nature, Pond & Waterfront Details
    NATURE_DETAIL_KEYS.forEach((key, idx) => {
      const h = key === "wideBridge" || key === "dock" ? 72 : key === "duck" ? 36 : 56;
      props[key] = extractMagentaKeyCell(nImg, idx % 3, Math.floor(idx / 3), 3, 3, h);
    });

    // 2x2 High-Detail Trees & Mountain Ridge
    props.willowTree = extractMagentaKeyCell(fImg, 0, 0, 2, 2, 132, 2);
    props.mapleTree = extractMagentaKeyCell(fImg, 1, 0, 2, 2, 128, 2);
    props.cedarTree = extractMagentaKeyCell(fImg, 0, 1, 2, 2, 146, 2);
    props.mountain = extractMagentaKeyCell(fImg, 1, 1, 2, 2, 152, 2);

    return { buildings, props };
  });
  return cachedAtlasPromise;
}
