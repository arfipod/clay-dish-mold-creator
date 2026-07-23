import test from 'node:test';
import assert from 'node:assert/strict';

import { applyPreset, createInitialState } from '../src/state.js';
import { generateMoldModel, sampleThreadRadius } from '../src/geometry/molds.js';
import { computeMeshBounds, computeMeshVolume, countBoundaryEdges, validateMesh } from '../src/mesh.js';
import { build3mfModelXml, meshesToBinaryStl } from '../src/exporters.js';
import { appearanceForPart, explodedKnobOffset, layoutForView } from '../src/viewer.js';

function threadedState() {
  const state = applyPreset(createInitialState(), 'threadedRound');
  state.molds.quality = 'draft';
  return state;
}

function signedVolume(mesh) {
  let volume = 0;
  for (let index = 0; index < mesh.indices.length; index += 3) {
    const a = mesh.positions[mesh.indices[index]];
    const b = mesh.positions[mesh.indices[index + 1]];
    const c = mesh.positions[mesh.indices[index + 2]];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1])
      + a[1] * (b[2] * c[0] - b[0] * c[2])
      + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return volume;
}

function hasPoint(mesh, point, tolerance = 1e-6) {
  return mesh.positions.some((candidate) => candidate.every((value, axis) => Math.abs(value - point[axis]) < tolerance));
}

test('la cavidad hembra forma parte del molde superior, es helicoidal y conserva la holgura', () => {
  const state = threadedState();
  const model = generateMoldModel(state);
  const upper = model.parts.upper.meshes[0];
  const thread = { ...state.knob.thread, length: model.assembly.actualThreadLength };
  const localZ = thread.length * 0.5;
  const z = model.assembly.upperTopZ - (thread.length - localZ);
  const radiusAtZero = sampleThreadRadius(thread, localZ, 0, true);
  const radiusAtHalfTurn = sampleThreadRadius(thread, localZ, Math.PI, true);
  const femalePoint = [radiusAtZero, 0, z];

  assert.ok(model.inspection.femaleThread.visualOnly);
  assert.ok(hasPoint(upper, femalePoint), 'el perfil de la cavidad está triangulado en el molde superior');
  assert.notEqual(radiusAtZero, radiusAtHalfTurn, 'el radio cambia con el ángulo: no es un cilindro liso');
  assert.notEqual(sampleThreadRadius(thread, localZ, 0, true), sampleThreadRadius(thread, localZ + thread.pitch / 4, 0, true), 'el radio también cambia a lo largo de Z');
  assert.ok(Math.abs(sampleThreadRadius(thread, localZ, 0, true) - sampleThreadRadius(thread, localZ, 0, false) - thread.clearance) < 1e-9, 'la cavidad es mayor que la rosca macho por la holgura radial configurada');
  assert.equal(model.assembly.actualThreadLength, thread.length);
  assert.equal(model.assembly.socketFloor, 6);
});

test('la longitud efectiva se limita para preservar el fondo mínimo del alojamiento', () => {
  const state = threadedState();
  state.knob.thread.length = 40;
  state.molds.minSocketFloor = 3.4;
  const model = generateMoldModel(state);
  assert.ok(model.assembly.actualThreadLength < state.knob.thread.length);
  assert.ok(Math.abs(model.assembly.socketFloor - state.molds.minSocketFloor) < 1e-9);
  assert.ok(model.warnings.some((warning) => warning.includes('conservar el fondo del alojamiento')));
});

test('el molde superior roscado es cerrado, válido, sin NaN y con orientación coherente', () => {
  const model = generateMoldModel(threadedState());
  const upper = model.parts.upper.meshes[0];
  const edges = countBoundaryEdges(upper);
  assert.deepEqual(validateMesh(upper), []);
  assert.equal(edges.boundary, 0);
  assert.equal(edges.nonManifold, 0);
  assert.ok(computeMeshVolume(upper) > 0);
  assert.ok(signedVolume(upper) > 0, 'la orientación global conserva volumen positivo');
});

test('STL y 3MF del molde superior conservan la cavidad y excluyen la ayuda visual', () => {
  const model = generateMoldModel(threadedState());
  const upper = model.parts.upper;
  const threadPoint = model.inspection.femaleThread.meshes[0].positions[96];
  const stl = meshesToBinaryStl(upper.meshes, upper.label);
  const view = new DataView(stl);
  const stlValues = [];
  for (let triangle = 0; triangle < view.getUint32(80, true); triangle += 1) {
    const offset = 84 + triangle * 50 + 12;
    for (let value = 0; value < 9; value += 1) stlValues.push(view.getFloat32(offset + value * 4, true));
  }
  const xml = build3mfModelXml([{ name: upper.label, meshes: upper.meshes }], upper.label);
  assert.equal(view.getUint32(80, true), upper.meshes[0].indices.length / 3);
  assert.ok(stlValues.some((value) => Math.abs(value - threadPoint[0]) < 1e-5));
  assert.ok(xml.includes(`x="${threadPoint[0].toFixed(6)}"`));
  assert.ok(!xml.includes('Volumen visual del alojamiento roscado'));
  assert.deepEqual(Object.keys(model.parts), ['lower', 'dish', 'upper', 'knob']);
});

test('el layout conserva montaje e impresión y desplaza lateralmente el pomo según los límites reales', () => {
  const state = threadedState();
  const model = generateMoldModel(state);
  const originalKnob = computeMeshBounds(model.parts.knob.meshes);
  state.view.layout = 'assembled';
  const assembled = layoutForView(model, state);
  const assembledKnob = computeMeshBounds(assembled.find((part) => part.id === 'knob').meshes);
  assert.equal(assembledKnob.min[0], originalKnob.min[0]);
  assert.equal(assembledKnob.min[2] - originalKnob.min[2], model.assembly.knobZ);
  state.view.layout = 'exploded';
  const exploded = layoutForView(model, state);
  const explodedKnob = computeMeshBounds(exploded.find((part) => part.id === 'knob').meshes);
  const explodedUpper = computeMeshBounds(exploded.find((part) => part.id === 'upper').meshes);
  const [offsetX] = explodedKnobOffset(model, state);
  assert.ok(offsetX > 0);
  assert.equal(explodedKnob.min[0] - originalKnob.min[0], offsetX);
  assert.ok(explodedKnob.min[0] > explodedUpper.max[0], 'la abertura queda libre');
  state.view.layout = 'print';
  state.view.inspectFemaleThread = true;
  const print = layoutForView(model, state);
  assert.equal(print.some((part) => part.id === 'femaleThreadInspection'), false);
  assert.equal(Math.min(...print.find((part) => part.id === 'knob').meshes.flatMap((mesh) => mesh.positions.map((point) => point[2]))), 0);
});

test('el desplazamiento lateral libera la abertura con pomos redondos, elípticos y rectangulares', () => {
  const shapes = [
    { shape: 'round', width: 30, depth: 30 },
    { shape: 'round', width: 38, depth: 22 },
    { shape: 'roundedRect', width: 38, depth: 22 },
  ];
  for (const shape of shapes) {
    const state = threadedState();
    Object.assign(state.knob, shape);
    const model = generateMoldModel(state);
    const layout = layoutForView(model, state);
    const knob = computeMeshBounds(layout.find((part) => part.id === 'knob').meshes);
    const upper = computeMeshBounds(layout.find((part) => part.id === 'upper').meshes);
    assert.ok(knob.min[0] > upper.max[0], `${shape.shape} ${shape.width}×${shape.depth}: abertura libre`);
  }
});

test('la inspección solo cambia la representación y tolera filtros de piezas', () => {
  const state = threadedState();
  const model = generateMoldModel(state);
  const metricsBefore = JSON.stringify(model.metrics);
  state.view.inspectFemaleThread = true;
  state.view.layout = 'exploded';
  const inspected = layoutForView(model, state);
  assert.ok(inspected.some((part) => part.id === 'femaleThreadInspection'));
  assert.equal(appearanceForPart(model.parts.upper, state).opacity, 0.32);
  assert.equal(JSON.stringify(model.metrics), metricsBefore);
  state.view.showKnob = false;
  assert.doesNotThrow(() => layoutForView(model, state));
  state.view.showUpper = false;
  const hiddenUpper = layoutForView(model, state);
  assert.equal(hiddenUpper.some((part) => part.id === 'femaleThreadInspection'), false);

  state.knob.mode = 'integrated';
  state.view.showUpper = true;
  assert.equal(layoutForView(model, state).some((part) => part.id === 'femaleThreadInspection'), false);
  assert.equal(appearanceForPart(model.parts.upper, state).opacity, 0.98);
});
