import * as THREE from "three";

export interface FacadeTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Generates procedural Art-Deco limestone, recessed mullioned windows,
 * roughness, emissive glow, AND a matching bumpMap for real 3D lighting depth.
 */
export function createFacadeTextures(seed: number): FacadeTextureSet {
  const size = 512;

  const colorCanvas = document.createElement("canvas");
  const emCanvas = document.createElement("canvas");
  const rCanvas = document.createElement("canvas");
  const bCanvas = document.createElement("canvas");
  [colorCanvas, emCanvas, rCanvas, bCanvas].forEach((c) => {
    c.width = size;
    c.height = size;
  });

  const cCtx = colorCanvas.getContext("2d")!;
  const eCtx = emCanvas.getContext("2d")!;
  const rCtx = rCanvas.getContext("2d")!;
  const bCtx = bCanvas.getContext("2d")!;

  let s = (seed + 1) * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  // Base carved limestone
  cCtx.fillStyle = "#2d2721";
  cCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "#c8c8c8";
  rCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Horizontal ashlar stone masonry seams + bump grooves
  for (let y = 0; y < size; y += 32) {
    cCtx.fillStyle = y % 64 === 0 ? "rgba(255,240,210,0.045)" : "rgba(0,0,0,0.1)";
    cCtx.fillRect(0, y, size, 2);
    bCtx.fillStyle = "#585858";
    bCtx.fillRect(0, y, size, 2);
  }
  for (let i = 0; i < 1800; i++) {
    const nx = rand() * size;
    const ny = rand() * size;
    const alpha = 0.025 + rand() * 0.045;
    cCtx.fillStyle = rand() > 0.5 ? `rgba(255,235,205,${alpha})` : `rgba(0,0,0,${alpha})`;
    cCtx.fillRect(nx, ny, 3, 2);
    bCtx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";
    bCtx.fillRect(nx, ny, 3, 2);
  }

  const cols = 6;
  const rows = 4;
  const colW = size / cols;
  const rowH = size / rows;

  // Vertical Art-Deco fluted pilasters (raised in bumpMap!)
  for (let c = 0; c < cols; c++) {
    const x = c * colW;
    cCtx.fillStyle = "#3c342b";
    cCtx.fillRect(x, 0, 11, size);
    cCtx.fillStyle = "#191511";
    cCtx.fillRect(x + 11, 0, 3, size);

    bCtx.fillStyle = "#d8d8d8";
    bCtx.fillRect(x, 0, 11, size);
    bCtx.fillStyle = "#303030";
    bCtx.fillRect(x + 11, 0, 3, size);
  }

  // Individual deeply recessed windows with mullions & varied warm lighting
  for (let r = 0; r < rows; r++) {
    const fy = r * rowH;
    // Raised stone floor ledge
    cCtx.fillStyle = "#42392f";
    cCtx.fillRect(0, fy, size, 12);
    cCtx.fillStyle = "#16130f";
    cCtx.fillRect(0, fy + 12, size, 4);

    bCtx.fillStyle = "#e8e8e8";
    bCtx.fillRect(0, fy, size, 12);
    bCtx.fillStyle = "#282828";
    bCtx.fillRect(0, fy + 12, size, 4);

    for (let c = 0; c < cols; c++) {
      const wx = c * colW + 18;
      const wy = fy + 24;
      const ww = colW - 30;
      const wh = rowH - 36;

      // Deeply recessed window well in bumpMap
      bCtx.fillStyle = "#181818";
      bCtx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

      // Dark stone sill & frame
      cCtx.fillStyle = "#13100d";
      cCtx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

      // Glossy glass roughness
      rCtx.fillStyle = "#282828";
      rCtx.fillRect(wx, wy, ww, wh);

      const litRoll = rand();
      if (litRoll < 0.56) {
        const warmth = rand();
        const topColor = warmth > 0.45 ? "#ffd285" : "#ffe0ad";
        const botColor = warmth > 0.45 ? "#c47f30" : "#d4984c";

        const grad = eCtx.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(0, topColor);
        grad.addColorStop(1, botColor);
        eCtx.fillStyle = grad;
        eCtx.fillRect(wx, wy, ww, wh);

        cCtx.fillStyle = "#e4b264";
        cCtx.fillRect(wx, wy, ww, wh);

        // Half-drawn venetian blind shadow
        if (rand() > 0.5) {
          eCtx.fillStyle = "rgba(0,0,0,0.55)";
          eCtx.fillRect(wx, wy, ww, wh * (0.28 + rand() * 0.25));
        }
      } else {
        // Dark reflective midnight window glass
        cCtx.fillStyle = "#181e24";
        cCtx.fillRect(wx, wy, ww, wh);
      }

      // Window mullions (raised frame bars)
      cCtx.fillStyle = "#181410";
      cCtx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      cCtx.fillRect(wx, wy + wh * 0.48, ww, 3);

      eCtx.fillStyle = "#000000";
      eCtx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      eCtx.fillRect(wx, wy + wh * 0.48, ww, 3);

      bCtx.fillStyle = "#a0a0a0";
      bCtx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      bCtx.fillRect(wx, wy + wh * 0.48, ww, 3);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  const bumpMap = new THREE.CanvasTexture(bCanvas);

  [map, emissiveMap, roughnessMap, bumpMap].forEach((tex) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
  });
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap, roughnessMap, bumpMap };
}

/**
 * Generates an Art-Deco geometric limestone courtyard & sidewalk texture for building lots.
 */
export function createCourtyardTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const cCanvas = document.createElement("canvas");
  const bCanvas = document.createElement("canvas");
  cCanvas.width = bCanvas.width = size;
  cCanvas.height = bCanvas.height = size;
  const cCtx = cCanvas.getContext("2d")!;
  const bCtx = bCanvas.getContext("2d")!;

  cCtx.fillStyle = "#26221d";
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#909090";
  bCtx.fillRect(0, 0, size, size);

  // Outer stone curb border
  cCtx.strokeStyle = "#3a332a";
  cCtx.lineWidth = 10;
  cCtx.strokeRect(5, 5, size - 10, size - 10);

  // Limestone paver tiles
  const step = 32;
  cCtx.strokeStyle = "rgba(10,8,6,0.45)";
  cCtx.lineWidth = 1.5;
  bCtx.strokeStyle = "#404040";
  bCtx.lineWidth = 2;

  for (let i = 0; i <= size; i += step) {
    cCtx.beginPath();
    cCtx.moveTo(i, 0);
    cCtx.lineTo(i, size);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, i);
    cCtx.lineTo(size, i);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i, size);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, i);
    bCtx.lineTo(size, i);
    bCtx.stroke();
  }

  // Subtle tile-to-tile tonal variation
  let s = 421;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const tint = rand() > 0.5 ? "rgba(255,240,210,0.03)" : "rgba(0,0,0,0.05)";
      cCtx.fillStyle = tint;
      cCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  bumpMap.anisotropy = 4;
  return { map, bumpMap };
}

/**
 * Generates weathered asphalt road texture with faded brass-ochre center dashes & curbs.
 */
export function createRoadTexture(repeatY = 6): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 128;
  const h = 256;
  const cCanvas = document.createElement("canvas");
  const rCanvas = document.createElement("canvas");
  cCanvas.width = rCanvas.width = w;
  cCanvas.height = rCanvas.height = h;
  const cCtx = cCanvas.getContext("2d")!;
  const rCtx = rCanvas.getContext("2d")!;

  cCtx.fillStyle = "#191714";
  cCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = "#a8a8a8";
  rCtx.fillRect(0, 0, w, h);

  // Subtle asphalt grain
  let s = 777;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 1200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    cCtx.fillStyle = rand() > 0.5 ? "rgba(255,240,215,0.03)" : "rgba(0,0,0,0.08)";
    cCtx.fillRect(x, y, 2, 2);
  }

  // Stone curb strips on left & right edges
  cCtx.fillStyle = "#312b24";
  cCtx.fillRect(0, 0, 8, h);
  cCtx.fillRect(w - 8, 0, 8, h);

  // Subtle faded center ochre lane dashes
  cCtx.fillStyle = "rgba(214, 182, 114, 0.24)";
  cCtx.fillRect(w / 2 - 2, 18, 4, 72);
  cCtx.fillRect(w / 2 - 2, 146, 4, 72);

  // Subtle tire wear sheen tracks in roughnessMap
  rCtx.fillStyle = "#707070";
  rCtx.fillRect(w * 0.24, 0, 14, h);
  rCtx.fillRect(w * 0.65, 0, 14, h);

  const map = new THREE.CanvasTexture(cCanvas);
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  [map, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, repeatY);
    t.anisotropy = 4;
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, roughnessMap };
}

/**
 * Generates a framed mullioned skylight glass texture so treasury roofs look architectural, not solid yellow blocks.
 */
export function createSkylightTexture(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 128;
  const cCanvas = document.createElement("canvas");
  const eCanvas = document.createElement("canvas");
  cCanvas.width = eCanvas.width = w;
  cCanvas.height = eCanvas.height = h;
  const cCtx = cCanvas.getContext("2d")!;
  const eCtx = eCanvas.getContext("2d")!;

  cCtx.fillStyle = "#2b241c";
  cCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, w, h);

  const cols = 6;
  const rows = 3;
  const cw = (w - 16) / cols;
  const rh = (h - 16) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = 8 + c * cw + 3;
      const y = 8 + r * rh + 3;
      const pw = cw - 6;
      const ph = rh - 6;

      cCtx.fillStyle = "#c9954c";
      cCtx.fillRect(x, y, pw, ph);

      eCtx.fillStyle = (r + c) % 2 === 0 ? "#e6ab55" : "#ba8138";
      eCtx.fillRect(x, y, pw, ph);
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  const emissiveMap = new THREE.CanvasTexture(eCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

/**
 * Generates weathered nocturnal terrain texture with subtle earth & grass variation.
 */
export function createGroundTexture(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cCanvas = document.createElement("canvas");
  const rCanvas = document.createElement("canvas");
  cCanvas.width = rCanvas.width = size;
  cCanvas.height = rCanvas.height = size;
  const cCtx = cCanvas.getContext("2d")!;
  const rCtx = rCanvas.getContext("2d")!;

  cCtx.fillStyle = "#181613";
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#c2c2c2";
  rCtx.fillRect(0, 0, size, size);

  let s = 1337;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 8000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = rand();
    cCtx.fillStyle = v > 0.5 ? "rgba(255,242,218,0.025)" : "rgba(0,0,0,0.065)";
    cCtx.fillRect(x, y, 2, 2);

    if (v > 0.965) {
      rCtx.fillStyle = "rgba(75,75,75,0.35)";
      rCtx.beginPath();
      rCtx.arc(x, y, 6 + rand() * 14, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  [map, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 10);
    t.anisotropy = 4;
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, roughnessMap };
}

export function createSoftRadialGlow(innerColor: string, midColor: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(0.7, "rgba(245, 189, 96, 0.04)");
  grad.addColorStop(1.0, "rgba(0, 0, 0, 0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(0,0,0,0.7)");
  grad.addColorStop(0.6, "rgba(0,0,0,0.28)");
  grad.addColorStop(1, "rgba(0,0,0,0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

export function createHeadlightBeamTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, "rgba(255, 232, 178, 0.65)");
  grad.addColorStop(0.35, "rgba(255, 214, 140, 0.25)");
  grad.addColorStop(1, "rgba(255, 214, 140, 0)");

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(w * 0.32, h);
  ctx.lineTo(w * 0.68, h);
  ctx.lineTo(w, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.clip();

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  ctx.globalCompositeOperation = "destination-in";
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0, "rgba(0,0,0,0)");
  hGrad.addColorStop(0.25, "rgba(0,0,0,1)");
  hGrad.addColorStop(0.75, "rgba(0,0,0,1)");
  hGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
