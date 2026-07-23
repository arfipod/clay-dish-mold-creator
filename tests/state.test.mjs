import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_STATE,
  MATERIAL_PRESETS,
  applyPreset,
  createInitialState,
  deepClone,
  deepMerge,
  deriveDimensions,
  sanitizeFileName,
} from '../src/state.js';

test('deepMerge conserva ramas por defecto y aplica cambios', () => {
  const merged = deepMerge(deepClone(DEFAULT_STATE), {
    profile: { clayThickness: 3.25 },
    shape: { type: 'quad' },
  });
  assert.equal(merged.profile.clayThickness, 3.25);
  assert.equal(merged.profile.curveWidth, DEFAULT_STATE.profile.curveWidth);
  assert.equal(merged.shape.type, 'quad');
});

test('seleccionar Personalizado no destruye el diseño', () => {
  const state = createInitialState();
  state.profile.rise = 8.5;
  const custom = applyPreset(state, 'custom');
  assert.equal(custom.profile.rise, 8.5);
  assert.equal(custom.preset, 'custom');
});

test('los nombres de archivo quedan normalizados', () => {
  assert.equal(sanitizeFileName('Plato Ángel / 110 mm'), 'plato-angel-110-mm');
  assert.equal(sanitizeFileName('***', 'pieza'), 'pieza');
});

test('los materiales orientativos tienen densidad positiva y aviso', () => {
  for (const preset of Object.values(MATERIAL_PRESETS)) {
    assert.ok(preset.density > 0);
    assert.ok(preset.note.length > 10);
  }
});


test('el SVG con proporción conserva sus dimensiones exteriores reales', () => {
  const state = createInitialState();
  state.shape.type = 'custom';
  state.shape.custom.targetWidth = 120;
  state.shape.custom.targetDepth = 120;
  state.shape.custom.preserveAspect = true;
  state.shape.custom.polygon = [[-2, -1], [2, -1], [2, 1], [-2, 1]];
  const dimensions = deriveDimensions(state);
  assert.equal(dimensions.width, 120);
  assert.equal(dimensions.depth, 60);
});
