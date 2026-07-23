import { MeshBuilder, computeMeshesVolume, scaleMeshData, translateMeshData } from '../mesh.js';
import { QUALITY_LEVELS } from '../state.js';
import { createRoundedRectContour } from './outlines.js';

const FONT_5X7 = {
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  B: ['11110','10001','10001','11110','10001','10001','11110'],
  C: ['01111','10000','10000','10000','10000','10000','01111'],
  D: ['11110','10001','10001','10001','10001','10001','11110'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  F: ['11111','10000','10000','11110','10000','10000','10000'],
  G: ['01111','10000','10000','10111','10001','10001','01111'],
  H: ['10001','10001','10001','11111','10001','10001','10001'],
  I: ['00100','00100','00100','00100','00100','00100','00100'],
  J: ['00111','00010','00010','00010','10010','10010','01100'],
  K: ['10001','10010','10100','11000','10100','10010','10001'],
  L: ['10000','10000','10000','10000','10000','10000','11111'],
  M: ['10001','11011','10101','10101','10001','10001','10001'],
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  O: ['01110','10001','10001','10001','10001','10001','01110'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  Q: ['01110','10001','10001','10001','10101','10010','01101'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  S: ['01111','10000','10000','01110','00001','00001','11110'],
  T: ['11111','00100','00100','00100','00100','00100','00100'],
  U: ['10001','10001','10001','10001','10001','10001','01110'],
  V: ['10001','10001','10001','10001','10001','01010','00100'],
  W: ['10001','10001','10001','10101','10101','10101','01010'],
  X: ['10001','10001','01010','00100','01010','10001','10001'],
  Y: ['10001','10001','01010','00100','00100','00100','00100'],
  Z: ['11111','00001','00010','00100','01000','10000','11111'],
  0: ['01110','10001','10011','10101','11001','10001','01110'],
  1: ['00100','01100','00100','00100','00100','00100','01110'],
  2: ['01110','10001','00001','00010','00100','01000','11111'],
  3: ['11110','00001','00001','01110','00001','00001','11110'],
  4: ['00010','00110','01010','10010','11111','00010','00010'],
  5: ['11111','10000','10000','11110','00001','00001','11110'],
  6: ['01110','10000','10000','11110','10001','10001','01110'],
  7: ['11111','00001','00010','00100','01000','01000','01000'],
  8: ['01110','10001','10001','01110','10001','10001','01110'],
  9: ['01110','10001','10001','01111','00001','00001','01110'],
  '-': ['00000','00000','00000','11111','00000','00000','00000'],
  '.': ['00000','00000','00000','00000','00000','00110','00110'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000'],
};

const EPSILON = 1e-6;

function positive(value, fallback, minimum = 0.05) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(minimum, number) : fallback;
}

function clampRadius(radius, width, depth) {
  return Math.max(0, Math.min(Number(radius) || 0, Math.min(width, depth) / 2 - EPSILON));
}

export function createGeometricGlyphGrid(text = 'A') {
  const characters = [...String(text || '')].map((character) => character.toUpperCase());
  const rows = Array.from({ length: 7 }, () => []);
  characters.forEach((character, index) => {
    const glyph = FONT_5X7[character] ?? FONT_5X7[' '];
    for (let row = 0; row < 7; row += 1) {
      if (index > 0) rows[row].push(0);
      rows[row].push(...glyph[row].split('').map(Number));
    }
  });
  return rows;
}

export function cropBinaryGrid(gridInput) {
  const grid = Array.isArray(gridInput) ? gridInput : [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < (grid[y]?.length ?? 0); x += 1) {
      if (!grid[y][x]) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (!Number.isFinite(minX)) {
    return {
      grid: [[1]],
      bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 1, height: 1 },
      empty: true,
    };
  }
  return {
    grid: grid.slice(minY, maxY + 1).map((row) => row.slice(minX, maxX + 1).map(Number)),
    bounds: { minX, minY, maxX, maxY, width: maxX - minX + 1, height: maxY - minY + 1 },
    empty: false,
  };
}

function systemTextGrid(state, quality) {
  if (typeof document === 'undefined') return createGeometricGlyphGrid(state.stamp.text);
  const resolution = Math.max(24, Math.min(160, state.stamp.rasterResolution || quality.glyphPixels));
  const text = String(state.stamp.text || '');
  const family = state.stamp.fontFamily || state.stamp.customFontName || 'Arial Black';
  const sizingCanvas = document.createElement('canvas');
  const sizingContext = sizingCanvas.getContext('2d');
  if (!sizingContext) return createGeometricGlyphGrid(text);
  const fontSize = Math.floor(resolution * 1.35);
  sizingContext.font = `900 ${fontSize}px "${family}"`;
  const metrics = sizingContext.measureText(text);
  const padding = Math.ceil(resolution * 0.35);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(resolution, Math.ceil(metrics.width) + padding * 2);
  canvas.height = resolution * 2;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return createGeometricGlyphGrid(text);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#fff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `900 ${fontSize}px "${family}"`;
  context.fillText(text, canvas.width / 2, canvas.height / 2 + resolution * 0.05);
  const image = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const threshold = Math.max(1, Math.min(254, state.stamp.threshold || 120));
  const grid = [];
  for (let y = 0; y < canvas.height; y += 1) {
    const row = [];
    for (let x = 0; x < canvas.width; x += 1) row.push(image[(y * canvas.width + x) * 4 + 3] >= threshold ? 1 : 0);
    grid.push(row);
  }
  return grid;
}

function unsupportedGeometricCharacters(text) {
  const characters = [...String(text || '')].map((character) => character.toUpperCase());
  return [...new Set(characters.filter((character) => !(character in FONT_5X7)))];
}

export function resolveStampGeometry(state, quality = QUALITY_LEVELS.medium, providedGrid = null) {
  const stamp = state.stamp;
  const sourceGrid = providedGrid ?? (stamp.fontMode === 'geometric'
    ? createGeometricGlyphGrid(stamp.text)
    : systemTextGrid(state, quality));
  const cropped = cropBinaryGrid(sourceGrid);
  const warnings = [];
  if (cropped.empty) warnings.push('El texto no contiene píxeles imprimibles; se usará una marca mínima de referencia.');
  if (stamp.fontMode === 'geometric') {
    const unsupported = unsupportedGeometricCharacters(stamp.text);
    if (unsupported.length) warnings.push(`Caracteres no disponibles en 5×7: ${unsupported.join(', ')}.`);
  }

  const sizingMode = stamp.sizingMode === 'manual' ? 'manual' : 'auto';
  const nominalHeight = positive(stamp.letterSize, 6);
  const referenceHeight = cropped.empty ? 7 : cropped.bounds.height;
  let scale = nominalHeight / Math.max(referenceHeight, 1);
  const marginX = Math.max(0, Number(stamp.marginX) || 0);
  const marginY = Math.max(0, Number(stamp.marginY) || 0);
  const manualFaceWidth = positive(stamp.faceWidth, 9);
  const manualFaceDepth = positive(stamp.faceDepth, 9);

  if (sizingMode === 'manual') {
    const availableWidth = Math.max(0.2, manualFaceWidth - Math.max(1.2, marginX * 2));
    const availableDepth = Math.max(0.2, manualFaceDepth - Math.max(1.2, marginY * 2));
    scale = Math.min(scale, availableWidth / cropped.bounds.width, availableDepth / cropped.bounds.height);
  }

  const glyphWidth = cropped.bounds.width * scale;
  const glyphDepth = cropped.bounds.height * scale;
  const faceWidth = sizingMode === 'auto'
    ? Math.max(positive(stamp.minFaceWidth, 5), glyphWidth + marginX * 2)
    : manualFaceWidth;
  const faceDepth = sizingMode === 'auto'
    ? Math.max(positive(stamp.minFaceDepth, 7), glyphDepth + marginY * 2)
    : manualFaceDepth;
  const faceThickness = positive(stamp.faceThickness, 2);
  const faceCornerRadius = clampRadius(stamp.faceCornerRadius, faceWidth, faceDepth);
  const handleHeightRequested = positive(stamp.handleHeight, 20);
  const handleSizingMode = ['matchFace', 'tapered', 'manual'].includes(stamp.handleSizingMode)
    ? stamp.handleSizingMode
    : 'matchFace';
  const printOrientation = stamp.printOrientation === 'glyphDown' ? 'glyphDown' : 'handleDown';

  let joinWidth;
  let joinDepth;
  let gripWidth;
  let gripDepth;
  let transitionHeight = 0;
  let handleHeight = handleHeightRequested;
  let supportless = true;
  const maxOverhangAngle = Math.max(1, Math.min(89, Number(stamp.maxOverhangAngle) || 45));

  if (handleSizingMode === 'manual') {
    joinWidth = positive(stamp.handleWidth, 5);
    joinDepth = positive(stamp.handleDepth, 5);
    gripWidth = joinWidth;
    gripDepth = joinDepth;
    supportless = printOrientation === 'glyphDown'
      || (joinWidth + EPSILON >= faceWidth && joinDepth + EPSILON >= faceDepth);
    if (!supportless) {
      warnings.push('El mango manual deja un escalón bajo la cara; usa “Igualar a la cara” o “Troncopiramidal”.');
    }
  } else if (handleSizingMode === 'tapered') {
    joinWidth = faceWidth;
    joinDepth = faceDepth;
    gripWidth = Math.min(joinWidth, positive(stamp.gripWidth, 5));
    gripDepth = Math.min(joinDepth, positive(stamp.gripDepth, 5));
    const radialExpansion = Math.max((joinWidth - gripWidth) / 2, (joinDepth - gripDepth) / 2, 0);
    transitionHeight = radialExpansion / Math.tan(maxOverhangAngle * Math.PI / 180);
    if (transitionHeight > handleHeightRequested + EPSILON) {
      handleHeight = transitionHeight;
      warnings.push(`La altura efectiva del mango aumenta a ${handleHeight.toFixed(2)} mm para respetar ${maxOverhangAngle.toFixed(1)}°.`);
    }
  } else {
    joinWidth = faceWidth;
    joinDepth = faceDepth;
    gripWidth = faceWidth;
    gripDepth = faceDepth;
  }

  const actualOverhangAngle = transitionHeight > EPSILON
    ? Math.atan(Math.max((joinWidth - gripWidth) / 2, (joinDepth - gripDepth) / 2) / transitionHeight) * 180 / Math.PI
    : 0;
  if (actualOverhangAngle > maxOverhangAngle + 0.01) {
    supportless = false;
    warnings.push(`La transición alcanza ${actualOverhangAngle.toFixed(1)}°, por encima del máximo configurado.`);
  }

  const relief = positive(stamp.relief, 2, 0.02);
  const embed = Math.max(0, Math.min(faceThickness - 0.05, Number(stamp.embed) || 0));
  const totalHeight = handleHeight + faceThickness + relief;

  return {
    grid: cropped.grid,
    sourceBounds: cropped.bounds,
    emptyGlyph: cropped.empty,
    scale,
    glyphWidth,
    glyphDepth,
    faceWidth,
    faceDepth,
    faceThickness,
    faceCornerRadius,
    sizingMode,
    handleSizingMode,
    joinWidth,
    joinDepth,
    gripWidth,
    gripDepth,
    handleHeightRequested,
    handleHeight,
    transitionHeight,
    straightGripHeight: Math.max(0, handleHeight - transitionHeight),
    maxOverhangAngle,
    actualOverhangAngle,
    handleCornerRadius: clampRadius(stamp.handleCornerRadius, gripWidth, gripDepth),
    joinCornerRadius: clampRadius(Math.max(stamp.handleCornerRadius || 0, faceCornerRadius), joinWidth, joinDepth),
    relief,
    embed,
    printOrientation,
    totalHeight,
    supportless,
    warnings,
  };
}

function reverseForGlyphDown(mesh, topZ) {
  return translateMeshData(scaleMeshData(mesh, 1, 1, -1, mesh.name), 0, 0, topZ, mesh.name);
}

function sameSection(aWidth, aDepth, bWidth, bDepth) {
  return Math.abs(aWidth - bWidth) < EPSILON && Math.abs(aDepth - bDepth) < EPSILON;
}

export function createStampBodyMesh(state, quality = QUALITY_LEVELS.medium, resolved = resolveStampGeometry(state, quality)) {
  const samples = Math.max(32, Math.floor(quality.angles / 2));
  const face = createRoundedRectContour(resolved.faceWidth, resolved.faceDepth, resolved.faceCornerRadius, samples);
  const grip = createRoundedRectContour(resolved.gripWidth, resolved.gripDepth, resolved.handleCornerRadius, samples);
  const join = createRoundedRectContour(resolved.joinWidth, resolved.joinDepth, resolved.joinCornerRadius, samples);
  const builder = new MeshBuilder('cuerpo-sello');
  const gripBottom = builder.addCap(grip, 0, 'down');
  let previous = gripBottom;

  if (resolved.straightGripHeight > EPSILON) {
    const gripTop = builder.addRing(grip, resolved.straightGripHeight);
    builder.connectRings(previous, gripTop, 'radialOut');
    previous = gripTop;
  }

  const requiresTransition = !sameSection(resolved.gripWidth, resolved.gripDepth, resolved.joinWidth, resolved.joinDepth);
  if (requiresTransition || resolved.straightGripHeight <= EPSILON) {
    const joinTop = builder.addRing(join, resolved.handleHeight);
    builder.connectRings(previous, joinTop, 'radialOut');
    previous = joinTop;
  }

  let faceBottom = previous;
  if (!sameSection(resolved.joinWidth, resolved.joinDepth, resolved.faceWidth, resolved.faceDepth)) {
    faceBottom = builder.addRing(face, resolved.handleHeight);
    builder.connectRings(previous, faceBottom, resolved.joinWidth < resolved.faceWidth || resolved.joinDepth < resolved.faceDepth ? 'down' : 'up');
  }
  const faceTopZ = resolved.handleHeight + resolved.faceThickness;
  const faceTop = builder.addRing(face, faceTopZ);
  builder.connectRings(faceBottom, faceTop, 'radialOut');
  builder.capRing(face, faceTop, 'up');
  let mesh = builder.build({
    part: 'stamp-body',
    color: '#6d6b6a',
    joinWidth: resolved.joinWidth,
    joinDepth: resolved.joinDepth,
  });
  if (resolved.printOrientation === 'glyphDown') mesh = reverseForGlyphDown(mesh, resolved.totalHeight);
  return mesh;
}

function resolveDiagonalContacts(gridInput, enabled = true) {
  const grid = gridInput.map((row) => row.slice());
  if (!enabled) return grid;
  for (let y = 0; y < grid.length - 1; y += 1) {
    for (let x = 0; x < grid[y].length - 1; x += 1) {
      const a = grid[y][x];
      const b = grid[y][x + 1];
      const c = grid[y + 1][x];
      const d = grid[y + 1][x + 1];
      if (a && d && !b && !c) grid[y][x + 1] = 1;
      else if (b && c && !a && !d) grid[y][x] = 1;
    }
  }
  return grid;
}

function extrudeBinaryGrid(gridInput, stamp, resolved) {
  let grid = resolveDiagonalContacts(gridInput, stamp.pixelMerge !== false);
  if (stamp.mirror) grid = grid.map((row) => row.slice().reverse());
  const height = grid.length;
  const width = grid[0]?.length ?? 1;
  const totalWidth = width * resolved.scale;
  const totalDepth = height * resolved.scale;
  const baseZ = resolved.handleHeight + resolved.faceThickness;
  const minZ = baseZ - resolved.embed;
  const maxZ = baseZ + resolved.relief;
  const builder = new MeshBuilder(`letra-${stamp.text || 'marca'}`);
  const vertexCache = new Map();

  const vertex = (x, y, z) => {
    const key = `${x.toFixed(8)}|${y.toFixed(8)}|${z.toFixed(8)}`;
    if (!vertexCache.has(key)) vertexCache.set(key, builder.addVertex([x, y, z]));
    return vertexCache.get(key);
  };
  const addQuad = (points, orientation) => {
    const ids = points.map(([x, y, z]) => vertex(x, y, z));
    builder.addTriangle(ids[0], ids[1], ids[2], orientation);
    builder.addTriangle(ids[0], ids[2], ids[3], orientation);
  };
  const filled = (x, y) => y >= 0 && y < height && x >= 0 && x < width && Boolean(grid[y][x]);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!grid[y][x]) continue;
      const x0 = -totalWidth / 2 + x * resolved.scale;
      const x1 = x0 + resolved.scale;
      const yTop = totalDepth / 2 - y * resolved.scale;
      const yBottom = yTop - resolved.scale;
      addQuad([[x0,yBottom,maxZ],[x1,yBottom,maxZ],[x1,yTop,maxZ],[x0,yTop,maxZ]], 'up');
      addQuad([[x0,yBottom,minZ],[x1,yBottom,minZ],[x1,yTop,minZ],[x0,yTop,minZ]], 'down');
      if (!filled(x - 1, y)) addQuad([[x0,yBottom,minZ],[x0,yTop,minZ],[x0,yTop,maxZ],[x0,yBottom,maxZ]], (normal) => normal[0] <= 0);
      if (!filled(x + 1, y)) addQuad([[x1,yBottom,minZ],[x1,yTop,minZ],[x1,yTop,maxZ],[x1,yBottom,maxZ]], (normal) => normal[0] >= 0);
      if (!filled(x, y - 1)) addQuad([[x0,yTop,minZ],[x1,yTop,minZ],[x1,yTop,maxZ],[x0,yTop,maxZ]], (normal) => normal[1] >= 0);
      if (!filled(x, y + 1)) addQuad([[x0,yBottom,minZ],[x1,yBottom,minZ],[x1,yBottom,maxZ],[x0,yBottom,maxZ]], (normal) => normal[1] <= 0);
    }
  }
  let mesh = builder.build({ part: 'stamp-glyph', color: '#6d6b6a', mirrorApplied: Boolean(stamp.mirror) });
  if (resolved.printOrientation === 'glyphDown') mesh = reverseForGlyphDown(mesh, resolved.totalHeight);
  return mesh;
}

export function createStampGlyphMesh(state, quality = QUALITY_LEVELS.medium, resolved = resolveStampGeometry(state, quality)) {
  return extrudeBinaryGrid(resolved.grid, state.stamp, resolved);
}

export function createStampPart(state, options = {}) {
  const quality = options.quality ?? QUALITY_LEVELS[state.molds.quality] ?? QUALITY_LEVELS.medium;
  const resolved = resolveStampGeometry(state, quality, options.grid ?? null);
  const body = createStampBodyMesh(state, quality, resolved);
  const glyph = createStampGlyphMesh(state, quality, resolved);
  const meshes = [body, glyph];
  return {
    id: 'stamp',
    label: `Sello ${state.stamp.text || 'marca'}`,
    meshes,
    color: '#6d6b6a',
    stampGeometry: {
      ...resolved,
      grid: undefined,
      volumeMm3: computeMeshesVolume(meshes),
    },
    warnings: resolved.warnings.slice(),
  };
}

export function createStampSet(state, text = state.stamp.alphabet) {
  const characters = [...new Set([...String(text || '')])].filter((character) => character.trim());
  if (!characters.length) throw new Error('Añade al menos un carácter al juego de sellos.');
  return characters.map((character) => {
    const localState = JSON.parse(JSON.stringify(state));
    localState.stamp.text = character;
    const part = createStampPart(localState);
    part.id = `stamp-${character.codePointAt(0).toString(16)}-${character}`;
    part.label = `Sello ${character}`;
    return part;
  });
}
