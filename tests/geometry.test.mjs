import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PRESETS,
  applyPreset,
  createInitialState,
  deriveDimensions,
  validateState,
} from '../src/state.js';
import { generateMoldModel } from '../src/geometry/molds.js';
import { createStampPart, createStampSet } from '../src/geometry/stamps.js';
import {
  countBoundaryEdges,
  validateMesh,
} from '../src/mesh.js';
import {
  build3mfModelXml,
  meshesToBinaryStl,
} from '../src/exporters.js';

function assertWatertight(mesh, label) {
  assert.deepEqual(validateMesh(mesh), [], `${label}: estructura de malla inválida`);
  const edges = countBoundaryEdges(mesh);
  assert.equal(edges.boundary, 0, `${label}: hay aristas abiertas`);
  assert.equal(edges.nonManifold, 0, `${label}: hay aristas no manifold`);
}

test('el preajuste del croquis conserva Ø110 y sus zonas radiales', () => {
  const state = createInitialState();
  const dimensions = deriveDimensions(state);
  assert.equal(dimensions.width, 110);
  assert.equal(dimensions.depth, 110);
  assert.equal(dimensions.flatWidth, 60);
  assert.equal(dimensions.curve, 20);
  assert.equal(dimensions.rim, 5);
  assert.deepEqual(validateState(state).errors, []);
});

test('los preajustes principales generan piezas cerradas', () => {
  for (const presetId of ['sketch110', 'threadedRound', 'roundedSquare']) {
    const state = applyPreset(createInitialState(), presetId);
    state.molds.quality = 'draft';
    const model = generateMoldModel(state);
    for (const [partId, part] of Object.entries(model.parts)) {
      for (const mesh of part.meshes) assertWatertight(mesh, `${presetId}/${partId}`);
    }
  }
});

test('el volumen de arcilla del croquis es estable', () => {
  const model = generateMoldModel(createInitialState());
  assert.ok(Math.abs(model.metrics.dish.volumeCm3 - 47.4827) < 0.03);
  assert.ok(Math.abs(model.metrics.dish.volumeCm3 * 1.8 - 85.4689) < 0.08);
});

test('un contorno SVG ya muestreado puede generar el modo experimental', () => {
  const state = createInitialState();
  state.molds.quality = 'draft';
  state.shape.type = 'custom';
  state.shape.custom.targetWidth = 128;
  state.shape.custom.targetDepth = 104;
  state.shape.custom.preserveAspect = false;
  state.shape.custom.polygon = Array.from({ length: 16 }, (_, index) => {
    const angle = (index / 16) * Math.PI * 2;
    const radius = index % 2 ? 42 : 50;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
  const model = generateMoldModel(state);
  assert.equal(model.dimensions.width, 128);
  assert.equal(model.dimensions.depth, 104);
  for (const part of Object.values(model.parts)) {
    for (const mesh of part.meshes) assertWatertight(mesh, `custom/${part.id}`);
  }
});

test('el sello geométrico produce cuerpo y glifo cerrados', () => {
  const state = createInitialState();
  state.molds.quality = 'draft';
  state.stamp.fontMode = 'geometric';
  state.stamp.text = 'Á8';
  const stamp = createStampPart(state);
  assert.equal(stamp.meshes.length, 2);
  stamp.meshes.forEach((mesh) => assertWatertight(mesh, `stamp/${mesh.name}`));
});


test('el juego alfabético completo genera 26 sellos cerrados', () => {
  const state = createInitialState();
  state.molds.quality = 'draft';
  state.stamp.fontMode = 'geometric';
  const set = createStampSet(state);
  assert.equal(set.length, 26);
  for (const part of set) {
    for (const mesh of part.meshes) assertWatertight(mesh, `stamp-set/${part.id}/${mesh.name}`);
  }
});

test('el STL binario declara y contiene todos sus triángulos', () => {
  const state = createInitialState();
  state.molds.quality = 'draft';
  const model = generateMoldModel(state);
  const mesh = model.parts.lower.meshes[0];
  const buffer = meshesToBinaryStl([mesh], 'prueba');
  const view = new DataView(buffer);
  const count = view.getUint32(80, true);
  assert.equal(count, mesh.indices.length / 3);
  assert.equal(buffer.byteLength, 84 + count * 50);
});

test('el XML 3MF usa milímetros y registra todos los objetos', () => {
  const state = createInitialState();
  state.molds.quality = 'draft';
  const model = generateMoldModel(state);
  const objects = Object.values(model.parts).map((part) => ({ name: part.label, meshes: part.meshes }));
  const xml = build3mfModelXml(objects, 'Prueba 3MF');
  assert.match(xml, /unit="millimeter"/);
  assert.match(xml, /<metadata name="Title">Prueba 3MF<\/metadata>/);
  assert.equal((xml.match(/<object id=/g) || []).length, objects.length);
  assert.equal((xml.match(/<item objectid=/g) || []).length, objects.length);
});

test('el repositorio conserva el nombre solicitado', () => {
  assert.ok(PRESETS.custom);
});
