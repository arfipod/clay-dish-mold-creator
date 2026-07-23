import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import {
  APP_STATE_VERSION,
  applyPreset,
  createInitialState,
  deriveDimensions,
  deriveEdgeSystem,
  migrateState,
  validateState,
} from '../src/state.js';
import { generateMoldModel } from '../src/geometry/molds.js';
import {
  build3mfModelXml,
  layoutPartsOnBed,
  meshesToBinaryStl,
  objectsTo3mfBlob,
} from '../src/exporters.js';
import {
  assertSolidMesh,
  meshHasPoint,
  readBinaryStl,
} from './helpers/mesh-assertions.mjs';

const BASELINE_DISABLED_DRAFT = {
  lower: {
    hash: '7f2a74f0fa0fe63fcc30fc23e8cb97577fc894c6e0f1d45aadf08e126c031b14',
    positions: 1154,
    triangles: 2304,
    volumeMm3: 116551.32549993176,
    boundsSize: [110, 109.99999999999999, 15],
  },
  dish: {
    hash: '2473e2bf45241d87aa2a12dd42fa547c1f6dfff14fd5a8ef4d263ee6bdc92283',
    positions: 1794,
    triangles: 3584,
    volumeMm3: 47440.29591950732,
    boundsSize: [110, 109.99999999999999, 10],
  },
  upper: {
    hash: '1f120bf307ff5e6a92e371444caabe0d89c9d88bf8cb453404a5ae28f3d938d3',
    positions: 1282,
    triangles: 2560,
    volumeMm3: 83159.71403392564,
    boundsSize: [110, 109.99999999999999, 30],
  },
};

function draftPreset(presetId = 'sketch110') {
  const state = applyPreset(createInitialState(), presetId);
  state.molds.quality = 'draft';
  return state;
}

function meshHash(mesh) {
  return createHash('sha256')
    .update(JSON.stringify({ positions: mesh.positions, indices: mesh.indices }))
    .digest('hex');
}

function assertClose(actual, expected, tolerance, message) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message}: esperado ${expected}, obtenido ${actual}`,
  );
}

function contourBounds(points) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return {
    width: Math.max(...xs) - Math.min(...xs),
    depth: Math.max(...ys) - Math.min(...ys),
  };
}

function starPolygon(pointCount = 16) {
  return Array.from({ length: pointCount }, (_, index) => {
    const angle = (index / pointCount) * Math.PI * 2;
    const radius = index % 2 ? 42 : 50;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}

function orientationProblemPolygon() {
  const startAngle = 6.080479197687237;
  const radii = [
    33.19368, 27.4412, 27.54668, 29.47358, 29.68348, 31.77752, 34.17493,
    33.39367, 31.79271, 28.81856, 24.34539, 21.72641, 22.02893, 25.33087,
    28.08992, 24.99831, 18.69678, 15.7543, 17.36008, 21.11396, 27.50034,
    35.01836, 36.33235, 33.07332, 33.11785, 32.76341, 27.53353, 22.35308,
    19.40923, 17.28842, 19.41163, 28.57704, 38.26232, 39.57783,
  ];
  return radii.map((radius, index) => {
    const angle = startAngle + (index / radii.length) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}

function sampleExampleFlowerSvg(stepsPerCurve = 16) {
  const svg = readFileSync(new URL('../examples/borde-flor.svg', import.meta.url), 'utf8');
  const pathData = svg.match(/<path[^>]*\sd="([^"]+)"/s)?.[1];
  assert.ok(pathData && /z\s*$/i.test(pathData), 'el SVG de ejemplo debe contener un path cerrado');
  const values = [...pathData.matchAll(/-?(?:\d+(?:\.\d*)?|\.\d+)/g)].map((match) => Number(match[0]));
  assert.equal((values.length - 2) % 6, 0, 'el path de ejemplo debe usar segmentos cúbicos');

  let current = [values[0], -values[1]];
  const points = [current];
  for (let offset = 2; offset < values.length; offset += 6) {
    const start = current;
    const control1 = [values[offset], -values[offset + 1]];
    const control2 = [values[offset + 2], -values[offset + 3]];
    const end = [values[offset + 4], -values[offset + 5]];
    for (let step = 1; step <= stepsPerCurve; step += 1) {
      const t = step / stepsPerCurve;
      const inverse = 1 - t;
      points.push([
        inverse ** 3 * start[0]
          + 3 * inverse ** 2 * t * control1[0]
          + 3 * inverse * t ** 2 * control2[0]
          + t ** 3 * end[0],
        inverse ** 3 * start[1]
          + 3 * inverse ** 2 * t * control1[1]
          + 3 * inverse * t ** 2 * control2[1]
          + t ** 3 * end[1],
      ]);
    }
    current = end;
  }
  if (Math.hypot(
    points[0][0] - points.at(-1)[0],
    points[0][1] - points.at(-1)[1],
  ) < 1e-8) points.pop();
  return points;
}

function loadBundledJsZip() {
  const source = readFileSync(new URL('../vendor/jszip.min.js', import.meta.url), 'utf8');
  const module = { exports: {} };
  runInNewContext(source, {
    module,
    exports: module.exports,
    Buffer,
    Blob,
    Promise,
    setImmediate,
    clearImmediate,
    setTimeout,
    clearTimeout,
  }, { filename: 'vendor/jszip.min.js' });
  return module.exports;
}

test('el preset Ø110 activa pared, cuchilla y tope sin reducir el plato', () => {
  const state = draftPreset();
  const dimensions = deriveDimensions(state);
  const model = generateMoldModel(state);
  const lower = model.parts.lower.meshes[0];
  const upper = model.parts.upper.meshes[0];
  const edge = model.edgeSystem;

  assert.equal(state.molds.edgeSystem.enabled, true);
  assert.equal(dimensions.width, 110);
  assert.equal(dimensions.depth, 110);
  assert.deepEqual(contourBounds(edge.contours.nominal), {
    width: 110,
    depth: 109.99999999999999,
  });
  assert.equal(edge.enabled, true);
  assert.equal(lower.metadata.edgeSystem.role, 'guide-wall');
  assert.equal(upper.metadata.edgeSystem.role, 'cutter-and-stop-shoulder');
  assert.equal(lower.metadata.edgeSystem.wallHeight, edge.effective.wallHeight);
  assert.equal(upper.metadata.edgeSystem.cutterDepth, edge.effective.cutterDepth);
  assert.equal(lower.metadata.edgeSystem.contactZ, upper.metadata.edgeSystem.contactZ);
  assert.equal(
    meshHash(model.parts.dish.meshes[0]),
    BASELINE_DISABLED_DRAFT.dish.hash,
    'activar el mecanismo no debe alterar la malla nominal del plato',
  );

  const first = 0;
  assert.ok(meshHasPoint(lower, [
    ...edge.contours.wallInner[first],
    edge.effective.lowerSurfaceZ,
  ]), 'la pared inferior debe arrancar en la superficie inferior');
  assert.ok(meshHasPoint(lower, [
    ...edge.contours.wallOuter[first],
    edge.effective.contactZ,
  ]), 'la pared inferior debe alcanzar el plano de tope');
  assert.ok(meshHasPoint(upper, [
    ...edge.contours.nominal[first],
    edge.effective.cutterTipZ,
  ]), 'la cara interior de la cuchilla debe terminar en la línea nominal');
  assert.ok(meshHasPoint(upper, [
    ...edge.contours.cutterTipOuter[first],
    edge.effective.cutterTipZ,
  ]), 'la punta exterior debe formar parte de la malla superior');

  assertSolidMesh(lower, 'Ø110/molde inferior');
  assertSolidMesh(upper, 'Ø110/molde superior');
  assert.ok(model.metrics.lower.volumeMm3 > 0);
  assert.ok(model.metrics.upper.volumeMm3 > 0);
});

test('el sistema apagado reproduce exactamente las mallas baseline', () => {
  const state = draftPreset();
  state.molds.edgeSystem.enabled = false;
  const model = generateMoldModel(state);

  assert.deepEqual(model.edgeSystem, { enabled: false });
  assert.equal(model.contours.edgeSystem, null);

  for (const [partId, baseline] of Object.entries(BASELINE_DISABLED_DRAFT)) {
    const mesh = model.parts[partId].meshes[0];
    assert.equal(mesh.positions.length, baseline.positions, `${partId}: número de vértices`);
    assert.equal(mesh.indices.length / 3, baseline.triangles, `${partId}: número de triángulos`);
    assert.equal(meshHash(mesh), baseline.hash, `${partId}: contenido geométrico baseline`);
    assertClose(model.metrics[partId].volumeMm3, baseline.volumeMm3, 1e-8, `${partId}: volumen`);
    baseline.boundsSize.forEach((expected, axis) => {
      assertClose(model.metrics[partId].bounds.size[axis], expected, 1e-10, `${partId}: bounds eje ${axis}`);
    });
  }
});

test('los demás presets conservan el mecanismo desactivado', () => {
  for (const presetId of ['threadedRound', 'roundedSquare']) {
    const state = draftPreset(presetId);
    assert.equal(state.molds.edgeSystem.enabled, false, presetId);
    assert.deepEqual(generateMoldModel(state).edgeSystem, { enabled: false });
  }
});

test('el contorno redondo conserva la holgura lateral configurada', () => {
  const state = draftPreset();
  const model = generateMoldModel(state);
  const { cutterRootOuter, wallInner } = model.edgeSystem.contours;
  const expected = state.molds.edgeSystem.lateralClearance;

  assert.equal(cutterRootOuter.length, wallInner.length);
  const gaps = cutterRootOuter.map((point, index) => Math.hypot(
    wallInner[index][0] - point[0],
    wallInner[index][1] - point[1],
  ));
  assert.ok(Math.min(...gaps) >= expected - 1e-6);
  assert.ok(Math.max(...gaps) <= expected + 1e-3);
  assertClose(model.edgeSystem.effective.actualBottomClearance, 0.5, 1e-9, 'separación inferior efectiva');
  assert.ok(
    model.edgeSystem.effective.actualBottomClearance
      >= state.molds.edgeSystem.cutterBottomClearance,
    'la punta debe respetar la separación inferior mínima',
  );
});

test('el contorno cuadrangular redondeado genera ambos moldes cerrados', () => {
  const state = draftPreset('roundedSquare');
  state.molds.edgeSystem.enabled = true;
  const model = generateMoldModel(state);

  assert.equal(model.dimensions.width, 120);
  assert.equal(model.dimensions.depth, 120);
  assert.equal(model.edgeSystem.enabled, true);
  assert.ok(model.metrics.lower.bounds.size[0] > 120);
  assert.ok(model.metrics.upper.bounds.size[1] > 120);
  assertSolidMesh(model.parts.lower.meshes[0], 'cuadrangular/molde inferior');
  assertSolidMesh(model.parts.upper.meshes[0], 'cuadrangular/molde superior');
});

test('un SVG estrellado válido genera pared y cuchilla exportables', () => {
  const state = draftPreset();
  state.shape.type = 'custom';
  state.shape.custom.targetWidth = 128;
  state.shape.custom.targetDepth = 104;
  state.shape.custom.preserveAspect = false;
  state.shape.custom.polygon = starPolygon();

  const model = generateMoldModel(state);
  assert.equal(model.edgeSystem.enabled, true);
  assert.equal(model.edgeSystem.contours.nominal.length, model.quality.angles);
  assertSolidMesh(model.parts.lower.meshes[0], 'SVG válido/molde inferior');
  assertSolidMesh(model.parts.upper.meshes[0], 'SVG válido/molde superior');
});

test('el SVG de ejemplo genera pared y cuchilla exportables', () => {
  const state = draftPreset();
  state.shape.type = 'custom';
  state.shape.custom.targetWidth = 120;
  state.shape.custom.targetDepth = 120;
  state.shape.custom.preserveAspect = true;
  state.shape.custom.polygon = sampleExampleFlowerSvg();

  const model = generateMoldModel(state);
  assert.equal(model.edgeSystem.enabled, true);
  assertSolidMesh(model.parts.lower.meshes[0], 'SVG de ejemplo/molde inferior');
  assertSolidMesh(model.parts.upper.meshes[0], 'SVG de ejemplo/molde superior');
});

test('un SVG con pinzamiento estrecho falla de forma controlada', () => {
  const state = draftPreset();
  state.shape.type = 'custom';
  state.shape.custom.targetWidth = 120;
  state.shape.custom.targetDepth = 120;
  state.shape.custom.preserveAspect = false;
  state.shape.custom.polygon = [
    [-50, -50],
    [50, -50],
    [50, 50],
    [1, 50],
    [1, 0],
    [-1, 0],
    [-1, 50],
    [-50, 50],
  ];

  assert.throws(
    () => generateMoldModel(state),
    (error) => (
      error instanceof Error
      && /contorno SVG/i.test(error.message)
      && /(offset|autointersect|estrellado|concavidad)/i.test(error.message)
    ),
  );
});

test('un SVG que invierte la orientación de una tira falla antes de exportar', () => {
  const state = draftPreset();
  state.shape.type = 'custom';
  state.shape.custom.targetWidth = 120;
  state.shape.custom.targetDepth = 85;
  state.shape.custom.preserveAspect = false;
  state.shape.custom.polygon = orientationProblemPolygon();

  assert.throws(
    () => generateMoldModel(state),
    /contorno SVG.*malla cerrada y orientada.*corte perimetral/i,
  );
});

test('profundidad y bisel excesivos se limitan con valores efectivos y avisos', () => {
  const state = draftPreset();
  state.molds.edgeSystem.cutterDepth = 50;
  state.molds.edgeSystem.cutterBevelHeight = 100;

  const validation = validateState(state);
  const derived = deriveEdgeSystem(state);
  const model = generateMoldModel(state);

  assert.deepEqual(validation.errors, []);
  assert.equal(derived.depthLimited, true);
  assert.equal(derived.bevelLimited, true);
  assertClose(derived.cutterDepth, 4.75, 1e-9, 'profundidad limitada');
  assertClose(derived.cutterBevelHeight, 4.75, 1e-9, 'bisel limitado');
  assertClose(derived.actualBottomClearance, 0.25, 1e-9, 'separación mínima');
  assert.equal(model.edgeSystem.effective.cutterDepth, derived.cutterDepth);
  assert.equal(model.edgeSystem.effective.cutterBevelHeight, derived.cutterBevelHeight);
  assert.ok(model.warnings.some((warning) => /profundidad de cuchilla se limit/i.test(warning)));
  assert.ok(model.warnings.some((warning) => /altura del bisel se limit/i.test(warning)));
  assertSolidMesh(model.parts.upper.meshes[0], 'cuchilla limitada/molde superior');
});

test('punta mayor que raíz y parámetros negativos bloquean la geometría', () => {
  const thickerTip = draftPreset();
  thickerTip.molds.edgeSystem.cutterRootThickness = 1;
  thickerTip.molds.edgeSystem.cutterTipThickness = 1.2;
  assert.ok(validateState(thickerTip).errors.some((error) => /punta.*raíz/i.test(error)));
  assert.throws(() => generateMoldModel(thickerTip), /punta.*raíz/i);

  const invalidCases = [
    ['lowerWallThickness', -1],
    ['cutterDepth', -1],
    ['cutterRootThickness', -1],
    ['cutterTipThickness', -1],
    ['lateralClearance', -0.1],
    ['cutterBottomClearance', -0.1],
    ['cutterBevelHeight', -1],
  ];
  for (const [parameter, value] of invalidCases) {
    const state = draftPreset();
    state.molds.edgeSystem[parameter] = value;
    assert.ok(
      validateState(state).errors.length > 0,
      `${parameter}: un valor negativo debe producir un error`,
    );
    assert.throws(
      () => generateMoldModel(state),
      Error,
      `${parameter}: no debe generar una malla`,
    );
  }

  const manualHeight = draftPreset();
  manualHeight.molds.edgeSystem.heightMode = 'manual';
  manualHeight.molds.edgeSystem.manualWallHeight = -1;
  assert.ok(validateState(manualHeight).errors.some((error) => /altura manual/i.test(error)));

  const excessiveManualHeight = draftPreset();
  excessiveManualHeight.molds.edgeSystem.heightMode = 'manual';
  excessiveManualHeight.molds.edgeSystem.manualWallHeight = 100;
  assert.ok(
    validateState(excessiveManualHeight).errors.some((error) => /cierre construible/i.test(error)),
  );
  assert.throws(() => generateMoldModel(excessiveManualHeight), /cierre construible/i);
});

test('STL y 3MF contienen las superficies nuevas y excluyen ayudas visuales', async () => {
  const enabledState = draftPreset();
  const disabledState = draftPreset();
  disabledState.molds.edgeSystem.enabled = false;
  const enabled = generateMoldModel(enabledState);
  const disabled = generateMoldModel(disabledState);

  for (const partId of ['lower', 'upper']) {
    const mesh = enabled.parts[partId].meshes[0];
    const parsed = readBinaryStl(meshesToBinaryStl([mesh], partId));
    assert.equal(parsed.triangleCount, mesh.indices.length / 3);
    assert.ok(parsed.triangleCount > disabled.metrics[partId].triangles);
    for (let axis = 0; axis < 3; axis += 1) {
      assertClose(
        parsed.bounds.size[axis],
        enabled.metrics[partId].bounds.size[axis],
        2e-5,
        `${partId}: bounds STL eje ${axis}`,
      );
    }
    assert.ok(parsed.bounds.size[0] > disabled.metrics[partId].bounds.size[0]);
    assert.ok(parsed.bounds.size[1] > disabled.metrics[partId].bounds.size[1]);
  }

  const objects = Object.values(enabled.parts).map((part) => ({
    name: part.label,
    meshes: part.meshes,
  }));
  const xml = build3mfModelXml(objects, 'Prueba corte perimetral');
  const objectPattern = /<object id="(\d+)"[^>]*><mesh><vertices>(.*?)<\/vertices><triangles>(.*?)<\/triangles><\/mesh><\/object>/g;
  const objectMatches = [...xml.matchAll(objectPattern)];

  assert.match(xml, /unit="millimeter"/);
  assert.equal(objectMatches.length, objects.length);
  assert.equal((xml.match(/<item objectid=/g) ?? []).length, objects.length);
  objectMatches.forEach((match, objectIndex) => {
    const vertexCount = (match[2].match(/<vertex /g) ?? []).length;
    const triangles = [...match[3].matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"\/>/g)];
    assert.equal(
      vertexCount,
      objects[objectIndex].meshes.reduce((sum, mesh) => sum + mesh.positions.length, 0),
    );
    assert.equal(
      triangles.length,
      objects[objectIndex].meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0),
    );
    for (const triangle of triangles) {
      for (const rawIndex of triangle.slice(1)) {
        const index = Number(rawIndex);
        assert.ok(Number.isInteger(index) && index >= 0 && index < vertexCount);
      }
    }
  });

  for (const part of Object.values(enabled.parts)) {
    assert.notEqual(part.visualOnly, true);
    for (const mesh of part.meshes) assert.notEqual(mesh.metadata?.visualOnly, true);
  }
  assert.doesNotMatch(xml, /visualOnly/i);

  const JSZipClass = loadBundledJsZip();
  globalThis.JSZip = JSZipClass;
  try {
    const arranged = layoutPartsOnBed(Object.values(enabled.parts));
    const blob = await objectsTo3mfBlob(arranged, 'Prueba corte perimetral');
    const archive = await JSZipClass.loadAsync(Buffer.from(await blob.arrayBuffer()));
    const entries = Object.keys(archive.files).sort();
    assert.deepEqual(entries, [
      '3D/',
      '3D/3dmodel.model',
      '[Content_Types].xml',
      '_rels/',
      '_rels/.rels',
    ]);
    const archivedModel = await archive.file('3D/3dmodel.model').async('text');
    assert.equal((archivedModel.match(/<object id=/g) ?? []).length, objects.length);
    assert.equal((archivedModel.match(/<item objectid=/g) ?? []).length, objects.length);
  } finally {
    delete globalThis.JSZip;
  }
});

test('migrateState abre un JSON v1 sin edgeSystem y lo deja desactivado', () => {
  const legacy = {
    version: 1,
    preset: 'sketch110',
    projectName: 'diseño-legado',
    molds: {
      lowerBase: 11,
      quality: 'draft',
    },
    profile: {
      clayThickness: 4.25,
    },
  };
  const migrated = migrateState(legacy);

  assert.equal(migrated.version, APP_STATE_VERSION);
  assert.equal(migrated.projectName, legacy.projectName);
  assert.equal(migrated.molds.lowerBase, 11);
  assert.equal(migrated.profile.clayThickness, 4.25);
  assert.equal(migrated.molds.edgeSystem.enabled, false);
  assert.doesNotThrow(() => generateMoldModel(migrated));
  assert.deepEqual(generateMoldModel(migrated).edgeSystem, { enabled: false });
  assert.throws(
    () => migrateState({ version: APP_STATE_VERSION + 1 }),
    /versión .* posterior/i,
  );
});
