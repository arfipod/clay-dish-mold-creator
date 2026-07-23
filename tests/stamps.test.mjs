import test from 'node:test';
import assert from 'node:assert/strict';

import { createInitialState, migrateState } from '../src/state.js';
import {
  createGeometricGlyphGrid,
  createStampPart,
  createStampSet,
  resolveStampGeometry,
} from '../src/geometry/stamps.js';
import {
  computeMeshBounds,
  computeMeshesVolume,
  countBoundaryEdges,
  validateMesh,
} from '../src/mesh.js';
import {
  build3mfModelXml,
  layoutPartsOnBed,
  meshesToBinaryStl,
  objectsTo3mfBlob,
  partsToStlZipBlob,
} from '../src/exporters.js';

function geometricState(text = 'A') {
  const state = createInitialState();
  state.molds.quality = 'draft';
  state.stamp.fontMode = 'geometric';
  state.stamp.text = text;
  return state;
}

function assertClosed(mesh, label) {
  assert.deepEqual(validateMesh(mesh), [], `${label}: malla inválida`);
  const edges = countBoundaryEdges(mesh);
  assert.equal(edges.boundary, 0, `${label}: aristas abiertas`);
  assert.equal(edges.nonManifold, 0, `${label}: aristas no manifold`);
  assert.ok(mesh.positions.every((point) => point.every(Number.isFinite)), `${label}: coordenadas no finitas`);
}

test('el autoajuste usa los bounds recortados y conserva los márgenes', () => {
  const state = geometricState('I');
  state.stamp.minFaceWidth = 1;
  state.stamp.minFaceDepth = 1;
  const narrow = resolveStampGeometry(state);
  state.stamp.text = 'W';
  const wide = resolveStampGeometry(state);
  state.stamp.text = 'WW';
  const doubleWide = resolveStampGeometry(state);

  assert.ok(narrow.faceWidth < wide.faceWidth, 'I debe producir una cara más estrecha que W');
  assert.ok(wide.faceWidth < doubleWide.faceWidth, 'WW debe ser más ancho que W');
  assert.ok(Math.abs(wide.faceWidth - (wide.glyphWidth + state.stamp.marginX * 2)) < 1e-9);
  assert.ok(Math.abs(wide.faceDepth - (wide.glyphDepth + state.stamp.marginY * 2)) < 1e-9);
});

test('el autoajuste respeta mínimos y escala con letterSize', () => {
  const state = geometricState('W');
  state.stamp.minFaceWidth = 10;
  state.stamp.minFaceDepth = 11;
  const small = resolveStampGeometry(state);
  assert.equal(small.faceWidth, 10);
  assert.equal(small.faceDepth, 11);
  state.stamp.minFaceWidth = 1;
  state.stamp.minFaceDepth = 1;
  state.stamp.letterSize *= 2;
  const large = resolveStampGeometry(state);
  assert.ok(Math.abs(large.glyphWidth / small.glyphWidth - 2) < 1e-9);
  assert.ok(Math.abs(large.glyphDepth / small.glyphDepth - 2) < 1e-9);
});

test('el modo manual conserva exactamente las dimensiones configuradas', () => {
  const state = geometricState('WW');
  state.stamp.sizingMode = 'manual';
  state.stamp.faceWidth = 9.25;
  state.stamp.faceDepth = 8.75;
  const resolved = resolveStampGeometry(state);
  assert.equal(resolved.faceWidth, 9.25);
  assert.equal(resolved.faceDepth, 8.75);
});

test('matchFace iguala la unión a la cara y produce un cuerpo cerrado', () => {
  const state = geometricState('W');
  state.stamp.handleSizingMode = 'matchFace';
  const part = createStampPart(state);
  const metrics = part.stampGeometry;
  assert.ok(metrics.joinWidth >= metrics.faceWidth);
  assert.ok(metrics.joinDepth >= metrics.faceDepth);
  assert.equal(metrics.gripWidth, metrics.joinWidth);
  assert.equal(metrics.gripDepth, metrics.joinDepth);
  assert.equal(metrics.supportless, true);
  part.meshes.forEach((mesh) => assertClosed(mesh, mesh.name));
});

test('tapered calcula una transición continua dentro del ángulo configurado', () => {
  const state = geometricState('WW');
  state.stamp.handleSizingMode = 'tapered';
  state.stamp.gripWidth = 3;
  state.stamp.gripDepth = 3;
  state.stamp.maxOverhangAngle = 35;
  state.stamp.handleHeight = 1;
  const part = createStampPart(state);
  const metrics = part.stampGeometry;
  assert.ok(metrics.transitionHeight > 1);
  assert.equal(metrics.handleHeight, metrics.transitionHeight);
  assert.ok(metrics.actualOverhangAngle <= 35.001);
  assert.ok(part.warnings.some((warning) => warning.includes('altura efectiva')));
  assert.equal(metrics.supportless, true);
  assertClosed(part.meshes[0], 'cuerpo tapered');
});

test('la orientación coloca en cama el extremo solicitado sin alterar el espejo', () => {
  const handleState = geometricState('L');
  handleState.stamp.mirror = true;
  handleState.stamp.printOrientation = 'handleDown';
  const handleDown = createStampPart(handleState);
  const handleBounds = computeMeshBounds(handleDown.meshes);
  const handleGlyphBounds = computeMeshBounds(handleDown.meshes[1]);
  assert.ok(Math.abs(handleBounds.min[2]) < 1e-9);
  assert.ok(Math.abs(handleGlyphBounds.max[2] - handleBounds.max[2]) < 1e-9);

  const glyphState = geometricState('L');
  glyphState.stamp.mirror = true;
  glyphState.stamp.printOrientation = 'glyphDown';
  const glyphDown = createStampPart(glyphState);
  const glyphBounds = computeMeshBounds(glyphDown.meshes);
  const glyphMeshBounds = computeMeshBounds(glyphDown.meshes[1]);
  assert.ok(Math.abs(glyphBounds.min[2]) < 1e-9);
  assert.ok(Math.abs(glyphMeshBounds.min[2]) < 1e-9);
  assert.deepEqual(
    handleDown.meshes[1].positions.map(([x, y]) => [x, y]),
    glyphDown.meshes[1].positions.map(([x, y]) => [x, y]),
    'cambiar la orientación no debe volver a invertir el texto',
  );
});

test('cuerpo y glifo tienen índices válidos, volumen positivo y bounds coherentes', () => {
  const part = createStampPart(geometricState('CLAY'));
  for (const mesh of part.meshes) assertClosed(mesh, mesh.name);
  assert.ok(computeMeshesVolume(part.meshes) > 0);
  const bounds = computeMeshBounds(part.meshes);
  assert.ok(bounds.size[0] >= part.stampGeometry.faceWidth - 0.01);
  assert.ok(bounds.size[1] >= part.stampGeometry.faceDepth - 0.01);
  assert.ok(bounds.size[2] > 0);
});

test('la cuadrícula inyectable permite probar dimensiones sin canvas ni DOM', () => {
  const state = geometricState('ignorado');
  const grid = [
    [0, 1, 0],
    [0, 1, 0],
    [0, 1, 0],
  ];
  const resolved = resolveStampGeometry(state, undefined, grid);
  assert.equal(resolved.sourceBounds.width, 1);
  assert.equal(resolved.sourceBounds.height, 3);
  assert.equal(createGeometricGlyphGrid('I').length, 7);
  assert.doesNotThrow(() => createStampPart(state, { grid }));
});

test('espacios y caracteres geométricos no soportados generan una estrategia estable', () => {
  const blank = geometricState(' ');
  const blankPart = createStampPart(blank);
  assert.equal(blankPart.stampGeometry.emptyGlyph, true);
  assert.ok(blankPart.warnings.length > 0);
  const unsupported = geometricState('Á');
  const unsupportedPart = createStampPart(unsupported);
  assert.ok(unsupportedPart.warnings.some((warning) => warning.includes('no disponibles')));
});

test('el juego completo usa anchos individuales, no se solapa y toca la cama', () => {
  const state = geometricState('A');
  const set = createStampSet(state);
  assert.equal(set.length, 26);
  const iWidth = set.find((part) => part.label === 'Sello I').stampGeometry.faceWidth;
  const wWidth = set.find((part) => part.label === 'Sello W').stampGeometry.faceWidth;
  assert.ok(iWidth < wWidth);
  const arranged = layoutPartsOnBed(set, 2);
  assert.equal(arranged.length, 26);
  const bounds = arranged.map((object) => computeMeshBounds(object.meshes));
  bounds.forEach((bound) => assert.ok(Math.abs(bound.min[2]) < 1e-8));
  for (let index = 1; index < bounds.length; index += 1) {
    assert.ok(bounds[index - 1].max[0] <= bounds[index].min[0] - 1.999);
  }
  const xml = build3mfModelXml(arranged, 'Juego');
  assert.equal((xml.match(/<object id=/g) || []).length, 26);
  assert.equal((xml.match(/<item objectid=/g) || []).length, 26);
  for (const part of set) {
    const stl = meshesToBinaryStl(part.meshes, part.label);
    assert.ok(stl.byteLength > 84);
    assert.equal(new DataView(stl).getUint32(80, true), part.meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0));
  }
});

test('el ZIP del juego contiene un STL válido por carácter y el 3MF conserva objetos separados', async () => {
  globalThis.self = globalThis;
  await import('../vendor/jszip.min.js');
  const set = createStampSet(geometricState('A'));
  const stlZipBlob = await partsToStlZipBlob(set, 'juego-prueba');
  const stlZip = await globalThis.JSZip.loadAsync(await stlZipBlob.arrayBuffer());
  const stlNames = Object.keys(stlZip.files).filter((name) => name.endsWith('.stl'));
  assert.equal(stlNames.length, 26);
  assert.ok(stlNames.some((name) => name.includes('stamp-49-i')));
  for (const name of stlNames) {
    const bytes = await stlZip.file(name).async('uint8array');
    assert.ok(bytes.byteLength > 84);
    assert.equal(bytes.byteLength, 84 + new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(80, true) * 50);
  }

  const objects = layoutPartsOnBed(set);
  const modelBlob = await objectsTo3mfBlob(objects, 'Juego de prueba');
  const modelZip = await globalThis.JSZip.loadAsync(await modelBlob.arrayBuffer());
  const xml = await modelZip.file('3D/3dmodel.model').async('string');
  assert.equal((xml.match(/<object id=/g) || []).length, 26);
  assert.equal((xml.match(/<item objectid=/g) || []).length, 26);
});

test('la migración v1 conserva medidas, texto, fuente, espejo y alturas', () => {
  const legacy = {
    version: 1,
    projectName: 'heredado',
    stamp: {
      text: 'CLAY',
      fontMode: 'geometric',
      fontFamily: 'Impact',
      mirror: false,
      faceWidth: 12.5,
      faceDepth: 8.5,
      handleWidth: 4.25,
      handleDepth: 5.25,
      handleHeight: 17,
      relief: 1.8,
    },
  };
  const migrated = migrateState(legacy);
  assert.equal(migrated.version, 2);
  assert.equal(migrated.stamp.sizingMode, 'manual');
  assert.equal(migrated.stamp.handleSizingMode, 'manual');
  assert.equal(migrated.stamp.printOrientation, 'glyphDown');
  assert.equal(migrated.stamp.faceWidth, 12.5);
  assert.equal(migrated.stamp.faceDepth, 8.5);
  assert.equal(migrated.stamp.handleWidth, 4.25);
  assert.equal(migrated.stamp.handleDepth, 5.25);
  assert.equal(migrated.stamp.text, 'CLAY');
  assert.equal(migrated.stamp.fontFamily, 'Impact');
  assert.equal(migrated.stamp.mirror, false);
  assert.equal(migrated.stamp.relief, 1.8);
  assert.equal(migrated.stamp.handleHeight, 17);
  const resolved = resolveStampGeometry(migrated);
  assert.equal(resolved.faceWidth, 12.5);
  assert.equal(resolved.faceDepth, 8.5);
});
