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
  const scratch = document.createElement("canvas");
  scratch.width = pw;
  scratch.height = ph;
  const sctx = scratch.getContext("2d", { willReadFrequently: true })!;
  // Nearest-neighbor keeps pixel edges razor-sharp even at 2.2x max zoom
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(src, 0, 0, pw, ph);

  const imgData = sctx.getImageData(0, 0, pw, ph);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 130) {
      d[i + 3] = 0;
    } else {
      d[i + 3] = 255;
      // Subtle color quantization for authentic hand-crafted pixel-art palette crispness
      d[i] = Math.round(d[i] / 6) * 6;
      d[i + 1] = Math.round(d[i + 1] / 6) * 6;
      d[i + 2] = Math.round(d[i + 2] / 6) * 6;
    }
  }
  sctx.putImageData(imgData, 0, 0);

  // Blit to a GPU-backed canvas (no willReadFrequently) for fast 60fps drawImage
  const out = document.createElement("canvas");
  out.width = pw;
  out.height = ph;
  const octx = out.getContext("2d")!;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(scratch, 0, 0);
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
    const isMagenta = r > 145 && b > 145 && g < Math.min(r, b) - 42;
    if (isMagenta) {
      d[i + 3] = 0;
    }
  }

  // 1px border despill: strip residual purple/pink JPEG compression halo on roof/foliage outlines
  for (let y = 1; y < cellH - 1; y++) {
    for (let x = 1; x < cellW - 1; x++) {
      const p = y * cellW + x;
      const idx = p * 4;
      if (d[idx + 3] === 0) continue;
      const touchesTrans =
        d[(p - 1) * 4 + 3] === 0 ||
        d[(p + 1) * 4 + 3] === 0 ||
        d[(p - cellW) * 4 + 3] === 0 ||
        d[(p + cellW) * 4 + 3] === 0;
      if (!touchesTrans) continue;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];
      if (r > g + 18 && b > g + 18) {
        if (r + b > 260 && g < 130) {
          // Bright pink/magenta fringe pixel -> transparent
          d[idx + 3] = 0;
        } else {
          // Dark purple-tinted outline -> clean warm dark pixel-art outline
          const avg = Math.min(62, Math.round((r + g + b) / 3.8));
          d[idx] = Math.min(255, avg + 10);
          d[idx + 1] = avg;
          d[idx + 2] = Math.max(0, avg - 6);
        }
      }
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

    // 4 High-Detail 2x2 Grand Building Batches (high native pixel density for crisp 2.2x max zoom)
    buildings.inn = extractMagentaKeyCell(g1Img, 0, 0, 2, 2, 272, 2);
    buildings.tavern = extractMagentaKeyCell(g1Img, 1, 0, 2, 2, 266, 2);
    buildings.bakery = extractMagentaKeyCell(g1Img, 0, 1, 2, 2, 264, 2);
    buildings.blacksmith = extractMagentaKeyCell(g1Img, 1, 1, 2, 2, 264, 2);

    buildings.bellTower = extractMagentaKeyCell(g2Img, 0, 0, 2, 2, 296, 8);
    buildings.windmill = extractMagentaKeyCell(g2Img, 1, 0, 2, 2, 292, 8);
    buildings.library = extractMagentaKeyCell(g2Img, 0, 1, 2, 2, 292, 8);
    buildings.conservatory = extractMagentaKeyCell(g2Img, 1, 1, 2, 2, 268, 8);

    buildings.apothecary = extractMagentaKeyCell(g3Img, 0, 0, 2, 2, 266, 2);
    buildings.market = extractMagentaKeyCell(g3Img, 1, 0, 2, 2, 260, 2);
    buildings.gazebo = extractMagentaKeyCell(g3Img, 0, 1, 2, 2, 266, 2);
    buildings.stable = extractMagentaKeyCell(g3Img, 1, 1, 2, 2, 264, 2);

    buildings.cottage = extractMagentaKeyCell(g4Img, 0, 0, 2, 2, 264, 2);
    buildings.apiary = extractMagentaKeyCell(g4Img, 1, 0, 2, 2, 260, 2);
    buildings.shrine = extractMagentaKeyCell(g4Img, 0, 1, 2, 2, 268, 2);
    buildings.campOutpost = extractMagentaKeyCell(g4Img, 1, 1, 2, 2, 258, 2);

    PROP_KEYS.forEach((key, idx) => {
      const raw = extractTransparentCell(pImg, idx % 3, Math.floor(idx / 3));
      const h = key === "oakTree" || key === "pineTree" ? 148 : 68;
      props[key] = pixelizeSprite(raw, h);
    });
    EXTRA_PROP_KEYS.forEach(({ key, col, row }) => {
      const raw = extractTransparentCell(eImg, col, row);
      props[key] = pixelizeSprite(raw, 68);
    });
    WORLD_DETAIL_KEYS.forEach((key, idx) => {
      const raw = extractTransparentCell(wImg, idx % 3, Math.floor(idx / 3));
      const h = key === "bridge" || key === "waystone" || key === "scarecrow" || key === "wagon" ? 88 : 64;
      props[key] = pixelizeSprite(raw, h);
    });
    CHARACTER_KEYS.forEach((key, idx) => {
      const raw = extractTransparentCell(cImg, idx % 3, Math.floor(idx / 3));
      const h = key === "cat" || key === "bunny" ? 48 : 62;
      props[key] = pixelizeSprite(raw, h);
    });

    // 3-View Pixel-Art Rogue Turnaround (Front / Right Side / Back)
    props.rogueFront = extractMagentaKeyCell(rImg, 0, 0, 3, 1, 64);
    props.rogueSide = extractMagentaKeyCell(rImg, 1, 0, 3, 1, 64);
    props.rogueBack = extractMagentaKeyCell(rImg, 2, 0, 3, 1, 64);

    // 3x3 Magenta-Key Nature, Pond & Waterfront Details
    NATURE_DETAIL_KEYS.forEach((key, idx) => {
      const h = key === "wideBridge" || key === "dock" ? 88 : key === "duck" ? 42 : 68;
      props[key] = extractMagentaKeyCell(nImg, idx % 3, Math.floor(idx / 3), 3, 3, h);
    });

    // 2x2 High-Detail Trees & Mountain Ridge
    props.willowTree = extractMagentaKeyCell(fImg, 0, 0, 2, 2, 184, 2);
    props.mapleTree = extractMagentaKeyCell(fImg, 1, 0, 2, 2, 180, 2);
    props.cedarTree = extractMagentaKeyCell(fImg, 0, 1, 2, 2, 204, 2);
    props.mountain = extractMagentaKeyCell(fImg, 1, 1, 2, 2, 224, 2);

    return { buildings, props };
  }).catch((err) => {
    cachedAtlasPromise = null;
    throw err;
  });
  return cachedAtlasPromise;
}

export type BiomeSpriteKind = "building" | "tree" | "prop" | "mountain";

const biomeSpriteCache = new Map<string, HTMLCanvasElement>();
const warmedBiomes = new Set<string>(["spring"]);

export function isBiomeSpritesWarmed(biomeId: string): boolean {
  return warmedBiomes.has(biomeId);
}

/**
 * Warms all themed sprites for a biome asynchronously in small per-frame chunks
 * so the loading spinner & progress bar stay 60fps with zero main-thread freeze.
 */
export async function prewarmBiomeSpritesAsync(
  atlas: SpriteAtlas,
  biomeId: string,
  onProgress?: (ratio: number, stage: string) => void,
  signal?: { cancelled: boolean }
): Promise<void> {
  if (warmedBiomes.has(biomeId)) {
    onProgress?.(1, "Ready");
    return;
  }

  const tasks: { canvas: HTMLCanvasElement; key: string; kind: BiomeSpriteKind; stage: string }[] = [];

  const buildingStage =
    biomeId === "winter"
      ? "Snow-capping roofs & chimneys..."
      : biomeId === "autumn"
      ? "Warming village timber & roofs..."
      : "Lighting twilight lanterns...";

  (Object.keys(atlas.buildings) as BuildingSpriteKey[]).forEach((key) => {
    tasks.push({ canvas: atlas.buildings[key], key, kind: "building", stage: buildingStage });
  });

  const floraStage =
    biomeId === "winter"
      ? "Frosting alpine pines & peaks..."
      : biomeId === "autumn"
      ? "Coloring autumn woodland..."
      : "Shading moonlit sanctuary...";

  const treeKeys: PropSpriteKey[] =
    biomeId === "winter"
      ? ["pineTree", "cedarTree"]
      : ["pineTree", "cedarTree", "mapleTree"];
  treeKeys.forEach((key) => {
    tasks.push({ canvas: atlas.props[key], key, kind: "tree", stage: floraStage });
  });

  tasks.push({ canvas: atlas.props.mountain, key: "mountain", kind: "mountain", stage: floraStage });

  const propKeys: PropSpriteKey[] = [
    "waystone",
    "noticeBoard",
    "bench",
    "signpost",
    "bridge",
    "wideBridge",
    "dock",
    "mossRock",
    "firewood",
    "barrels",
    "wagon",
    "berryBush",
    "fernPatch",
    "scarecrow",
    "hayTrough",
    "reeds",
    "lilyPads",
  ];
  propKeys.forEach((key) => {
    tasks.push({ canvas: atlas.props[key], key, kind: "prop", stage: "Placing woodland props..." });
  });

  const CHUNK_SIZE = 3;
  for (let i = 0; i < tasks.length; i += CHUNK_SIZE) {
    if (signal?.cancelled) return;
    const end = Math.min(i + CHUNK_SIZE, tasks.length);
    for (let j = i; j < end; j++) {
      const t = tasks[j];
      getBiomeThemedSprite(t.canvas, t.key, biomeId, t.kind);
    }
    onProgress?.(end / tasks.length, tasks[end - 1].stage);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }

  if (!signal?.cancelled) {
    warmedBiomes.add(biomeId);
  }
}

/**
 * Procedurally adapts any sprite to the active biome weather:
 * - winter: crisp pixel-art snow caps on roofs, pine boughs, mountains, and props + cool winter tone
 * - autumn: shifts bright spring greens on foliage/props toward warm russet & amber
 * - twilight: subtle cool moonlit teal/indigo tint while preserving warm glowing windows/lanterns
 */
export function getBiomeThemedSprite(
  base: HTMLCanvasElement,
  spriteKey: string,
  biomeId: string,
  kind: BiomeSpriteKind
): HTMLCanvasElement {
  if (biomeId === "spring" && spriteKey !== "mapleTree") return base;
  const cacheKey = `${biomeId}:${kind}:${spriteKey}`;
  const existing = biomeSpriteCache.get(cacheKey);
  if (existing) return existing;

  const w = base.width;
  const h = base.height;
  const scratch = document.createElement("canvas");
  scratch.width = w;
  scratch.height = h;
  const ctx = scratch.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(base, 0, 0);

  const finalizeGpu = (data: ImageData) => {
    ctx.putImageData(data, 0, 0);
    const gpuCanvas = document.createElement("canvas");
    gpuCanvas.width = w;
    gpuCanvas.height = h;
    const gctx = gpuCanvas.getContext("2d")!;
    gctx.imageSmoothingEnabled = false;
    gctx.drawImage(scratch, 0, 0);
    biomeSpriteCache.set(cacheKey, gpuCanvas);
    return gpuCanvas;
  };

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Convert mapleTree's warm autumn canopy into lush emerald woodland leaves for Spring & Twilight
  if (spriteKey === "mapleTree" && (biomeId === "spring" || biomeId === "twilight")) {
    const canopyMaxY = Math.floor(h * 0.72);
    for (let y = 0; y < canopyMaxY; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 3] === 0) continue;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        // Identify vibrant autumn leaf pixels (orange, gold, amber, crimson) while preserving dark brown bark
        const isAutumnLeaf = r > b + 32 && r > 96 && g < r + 6 && (r - b > 45 || g > 90);
        const isTrunkCenter = y > h * 0.56 && Math.abs(x - w * 0.5) < w * 0.22;
        if (isAutumnLeaf && !isTrunkCenter) {
          const lum = (r * 0.36 + g * 0.54 + b * 0.1) / 255;
          if (biomeId === "spring") {
            d[i] = Math.max(24, Math.min(255, Math.round(lum * 138 + 14)));
            d[i + 1] = Math.max(46, Math.min(255, Math.round(lum * 204 + 28)));
            d[i + 2] = Math.max(22, Math.min(255, Math.round(lum * 92 + 10)));
          } else {
            // Moonlit emerald-teal woodland canopy for Twilight
            d[i] = Math.max(18, Math.min(255, Math.round(lum * 82 + 12)));
            d[i + 1] = Math.max(48, Math.min(255, Math.round(lum * 168 + 24)));
            d[i + 2] = Math.max(42, Math.min(255, Math.round(lum * 144 + 26)));
          }
        }
      }
    }
    if (biomeId === "spring") {
      return finalizeGpu(imgData);
    }
  }

  if (biomeId === "winter") {
    // 1. Subtle cool winter air shift on non-glowing pixels
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Preserve warm glowing windows, lanterns, fires, and potions
      const isWarmGlow = r > 200 && g > 130 && b < 115;
      const isPotionGlow = g > 180 && b > 140 && r < 120;
      if (isWarmGlow || isPotionGlow) continue;

      if (kind === "tree") {
        // Cool frosty evergreen tint
        d[i] = Math.max(0, Math.round(r * 0.88 + 10));
        d[i + 1] = Math.min(255, Math.round(g * 0.96 + 8));
        d[i + 2] = Math.min(255, Math.round(b * 1.08 + 18));
      } else {
        d[i] = Math.max(0, Math.round(r * 0.94 + 4));
        d[i + 1] = Math.min(255, Math.round(g * 0.97 + 6));
        d[i + 2] = Math.min(255, Math.round(b * 1.05 + 12));
      }
    }

    // 2. Crisp pixel-art snowdrifts on top-facing silhouettes & tiered pine boughs
    const maxSnowY = Math.floor(
      h * (kind === "building" ? 0.62 : kind === "tree" ? 0.78 : kind === "mountain" ? 0.64 : 0.48)
    );
    const baseDepth =
      kind === "building" ? 7 : kind === "mountain" ? 10 : kind === "tree" ? 6 : 4;

    const paintSnowPixel = (idx: number, layer: number, depth: number) => {
      if (layer === 0) {
        // Soft ice-blue upper contour
        d[idx] = 204;
        d[idx + 1] = 224;
        d[idx + 2] = 238;
      } else if (layer < Math.max(2, Math.floor(depth * 0.58))) {
        // Bright sunlit snow
        d[idx] = 240;
        d[idx + 1] = 247;
        d[idx + 2] = 252;
      } else {
        // Shaded snow drift underside
        d[idx] = 198;
        d[idx + 1] = 218;
        d[idx + 2] = 232;
      }
    };

    for (let x = 0; x < w; x++) {
      let openSkyCount = 4;
      const wave = Math.round(Math.sin(x * 0.16) * 1.8 + Math.cos(x * 0.41) * 1.1);
      const driftDepth = Math.max(2, baseDepth + wave);

      for (let y = 0; y < maxSnowY; y++) {
        const p = y * w + x;
        const a = d[p * 4 + 3];
        if (a === 0) {
          openSkyCount++;
          continue;
        }

        // Top-facing surface exposed to falling snow
        if (openSkyCount >= 2) {
          for (let k = 0; k < driftDepth && y + k < maxSnowY; k++) {
            const sp = (y + k) * w + x;
            const sIdx = sp * 4;
            if (d[sIdx + 3] === 0) break;
            // Don't overwrite bright warm windows on buildings
            if (kind === "building" && d[sIdx] > 205 && d[sIdx + 1] > 140 && d[sIdx + 2] < 110) {
              break;
            }
            paintSnowPixel(sIdx, k, driftDepth);
          }
          y += driftDepth - 1;
          openSkyCount = 0;
          continue;
        }
        openSkyCount = 0;

        // For pine/cedar trees & mountains: also frost internal horizontal bough ledges / ridges
        if (kind === "tree" && y > Math.floor(h * 0.14) && y < Math.floor(h * 0.74)) {
          const prevIdx = ((y - 1) * w + x) * 4;
          const curIdx = p * 4;
          const prevLum = d[prevIdx] * 0.3 + d[prevIdx + 1] * 0.59 + d[prevIdx + 2] * 0.11;
          const curLum = d[curIdx] * 0.3 + d[curIdx + 1] * 0.59 + d[curIdx + 2] * 0.11;
          // Sharp dark-to-lit vertical transition marks the upper edge of a lower pine bough tier
          if (prevLum < 58 && curLum > 72 && d[curIdx + 1] > d[curIdx]) {
            const boughDepth = Math.max(2, 3 + Math.round(Math.sin(x * 0.28 + y * 0.12)));
            for (let k = 0; k < boughDepth && y + k < maxSnowY; k++) {
              const sp = (y + k) * w + x;
              const sIdx = sp * 4;
              if (d[sIdx + 3] === 0) break;
              paintSnowPixel(sIdx, k + 1, boughDepth + 1);
            }
            y += boughDepth + 4;
          }
        }
      }
    }
  } else if (biomeId === "autumn") {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      if (kind === "tree" || kind === "prop") {
        // Warm bright spring greens toward autumn amber/ochre/russet
        if (g > r + 10 && g > b + 14) {
          d[i] = Math.min(255, Math.round(r * 1.18 + g * 0.38));
          d[i + 1] = Math.min(255, Math.round(g * 0.86 + r * 0.12));
          d[i + 2] = Math.max(0, Math.round(b * 0.76));
        }
      } else if (kind === "building") {
        // Gentle golden-hour warmth on roofs & ivy
        if (g > r + 14 && g > b + 14) {
          d[i] = Math.min(255, Math.round(r * 1.2 + g * 0.28));
          d[i + 1] = Math.min(255, Math.round(g * 0.88));
          d[i + 2] = Math.max(0, Math.round(b * 0.82));
        } else {
          d[i] = Math.min(255, Math.round(r * 1.03 + 3));
          d[i + 1] = Math.min(255, Math.round(g * 0.99));
          d[i + 2] = Math.max(0, Math.round(b * 0.94));
        }
      }
    }
  } else if (biomeId === "twilight") {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const isWarmGlow = r > 195 && g > 125 && b < 115;
      const isPotionGlow = g > 170 && b > 130 && r < 120;
      if (isWarmGlow || isPotionGlow) continue;
      d[i] = Math.max(0, Math.round(r * 0.84));
      d[i + 1] = Math.min(255, Math.round(g * 0.92 + 4));
      d[i + 2] = Math.min(255, Math.round(b * 1.08 + 16));
    }
  }

  return finalizeGpu(imgData);
}
