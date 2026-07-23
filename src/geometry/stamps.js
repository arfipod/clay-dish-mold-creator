import { MeshBuilder } from '../mesh.js';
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
  I: ['11111','00100','00100','00100','00100','00100','11111'],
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

export function createStampBodyMesh(state, quality = QUALITY_LEVELS.medium) {
  const stamp = state.stamp;
  const samples = Math.max(32, Math.floor(quality.angles / 2));
  const face = createRoundedRectContour(stamp.faceWidth, stamp.faceDepth, stamp.faceCornerRadius, samples);
  const handle = createRoundedRectContour(stamp.handleWidth, stamp.handleDepth, stamp.handleCornerRadius, samples);
  const builder = new MeshBuilder('cuerpo-sello');
  const faceBottom = builder.addCap(face, 0, 'down');
  const faceTop = builder.addRing(face, stamp.faceThickness);
  builder.connectRings(faceBottom, faceTop, 'radialOut');
  const handleBottom = builder.addRing(handle, stamp.faceThickness);
  builder.connectRings(handleBottom, faceTop, 'up');
  const handleTopZ = stamp.faceThickness + stamp.handleHeight;
  const handleTop = builder.addRing(handle, handleTopZ);
  builder.connectRings(handleBottom, handleTop, 'radialOut');
  builder.capRing(handle, handleTop, 'up');
  return builder.build({ part: 'stamp-body', color: '#6d6b6a' });
}

function gridFromGeometricText(text) {
  const characters = [...String(text || 'A').toUpperCase()];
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

function cropBinaryGrid(grid) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[y].length; x += 1) {
      if (!grid[y][x]) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (!Number.isFinite(minX)) return [[1]];
  return grid.slice(minY, maxY + 1).map((row) => row.slice(minX, maxX + 1));
}

function systemTextGrid(state, quality) {
  if (typeof document === 'undefined') return gridFromGeometricText(state.stamp.text);
  const resolution = Math.max(24, Math.min(160, state.stamp.rasterResolution || quality.glyphPixels));
  const canvas = document.createElement('canvas');
  canvas.width = resolution * 2;
  canvas.height = resolution * 2;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return gridFromGeometricText(state.stamp.text);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#fff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const family = state.stamp.fontFamily || state.stamp.customFontName || 'Arial Black';
  context.font = `900 ${Math.floor(resolution * 1.35)}px "${family}"`;
  const text = String(state.stamp.text || 'A');
  const metrics = context.measureText(text);
  const maxWidth = resolution * 1.7;
  if (metrics.width > maxWidth) {
    const scale = maxWidth / Math.max(metrics.width, 1);
    context.font = `900 ${Math.floor(resolution * 1.35 * scale)}px "${family}"`;
  }
  context.fillText(text, canvas.width / 2, canvas.height / 2 + resolution * 0.05);
  const image = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const threshold = Math.max(1, Math.min(254, state.stamp.threshold || 120));
  const grid = [];
  for (let y = 0; y < canvas.height; y += 1) {
    const row = [];
    for (let x = 0; x < canvas.width; x += 1) row.push(image[(y * canvas.width + x) * 4 + 3] >= threshold ? 1 : 0);
    grid.push(row);
  }
  return cropBinaryGrid(grid);
}

function resolveDiagonalContacts(gridInput) {
  const grid = gridInput.map((row) => row.slice());
  for (let y = 0; y < grid.length - 1; y += 1) {
    for (let x = 0; x < grid[y].length - 1; x += 1) {
      const a = grid[y][x];
      const b = grid[y][x + 1];
      const c = grid[y + 1][x];
      const d = grid[y + 1][x + 1];
      // Evita contactos únicamente por una arista vertical en la extrusión.
      // Un puente de un píxel produce una malla imprimible y apenas altera el glifo.
      if (a && d && !b && !c) grid[y][x + 1] = 1;
      else if (b && c && !a && !d) grid[y][x] = 1;
    }
  }
  return grid;
}

function extrudeBinaryGrid(gridInput, stamp) {
  let grid = resolveDiagonalContacts(cropBinaryGrid(gridInput));
  if (stamp.mirror) grid = grid.map((row) => row.slice().reverse());
  const height = grid.length;
  const width = grid[0]?.length ?? 1;
  const maxWidth = Math.max(0.5, stamp.faceWidth - 1.2);
  const maxDepth = Math.max(0.5, stamp.faceDepth - 1.2);
  const desiredHeight = Math.min(stamp.letterSize, maxDepth);
  const scale = Math.min(desiredHeight / Math.max(height, 1), maxWidth / Math.max(width, 1));
  const totalWidth = width * scale;
  const totalDepth = height * scale;
  const minZ = -Math.max(0.02, stamp.relief);
  const maxZ = Math.max(0.02, stamp.embed);
  const builder = new MeshBuilder(`letra-${stamp.text || 'A'}`);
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
      const x0 = -totalWidth / 2 + x * scale;
      const x1 = x0 + scale;
      const yTop = totalDepth / 2 - y * scale;
      const yBottom = yTop - scale;

      addQuad([
        [x0, yBottom, maxZ], [x1, yBottom, maxZ],
        [x1, yTop, maxZ], [x0, yTop, maxZ],
      ], 'up');
      addQuad([
        [x0, yBottom, minZ], [x1, yBottom, minZ],
        [x1, yTop, minZ], [x0, yTop, minZ],
      ], 'down');

      if (!filled(x - 1, y)) {
        addQuad([
          [x0, yBottom, minZ], [x0, yTop, minZ],
          [x0, yTop, maxZ], [x0, yBottom, maxZ],
        ], (normal) => normal[0] <= 0);
      }
      if (!filled(x + 1, y)) {
        addQuad([
          [x1, yBottom, minZ], [x1, yTop, minZ],
          [x1, yTop, maxZ], [x1, yBottom, maxZ],
        ], (normal) => normal[0] >= 0);
      }
      if (!filled(x, y - 1)) {
        addQuad([
          [x0, yTop, minZ], [x1, yTop, minZ],
          [x1, yTop, maxZ], [x0, yTop, maxZ],
        ], (normal) => normal[1] >= 0);
      }
      if (!filled(x, y + 1)) {
        addQuad([
          [x0, yBottom, minZ], [x1, yBottom, minZ],
          [x1, yBottom, maxZ], [x0, yBottom, maxZ],
        ], (normal) => normal[1] <= 0);
      }
    }
  }

  return builder.build({ part: 'stamp-glyph', color: '#6d6b6a' });
}

export function createStampGlyphMesh(state, quality = QUALITY_LEVELS.medium) {
  const grid = state.stamp.fontMode === 'geometric'
    ? gridFromGeometricText(state.stamp.text)
    : systemTextGrid(state, quality);
  return extrudeBinaryGrid(grid, state.stamp);
}

export function createStampPart(state) {
  const quality = QUALITY_LEVELS[state.molds.quality] ?? QUALITY_LEVELS.medium;
  const body = createStampBodyMesh(state, quality);
  const glyph = createStampGlyphMesh(state, quality);
  return {
    id: 'stamp',
    label: `Sello ${state.stamp.text || 'A'}`,
    meshes: [body, glyph],
    color: '#6d6b6a',
  };
}

export function createStampSet(state, text = state.stamp.alphabet) {
  const characters = [...new Set([...String(text || '')])].filter((character) => character.trim());
  if (!characters.length) throw new Error('Añade al menos un carácter al juego de sellos.');
  return characters.map((character) => {
    const localState = JSON.parse(JSON.stringify(state));
    localState.stamp.text = character;
    const part = createStampPart(localState);
    part.id = `stamp-${character}`;
    part.label = `Sello ${character}`;
    return part;
  });
}
