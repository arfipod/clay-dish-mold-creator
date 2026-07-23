export const APP_STATE_VERSION = 2;

export const QUALITY_LEVELS = {
  draft: { angles: 64, curveLayers: 10, rimLayers: 3, threadStepsPerTurn: 10, glyphPixels: 28, label: 'Borrador' },
  medium: { angles: 96, curveLayers: 18, rimLayers: 5, threadStepsPerTurn: 16, glyphPixels: 40, label: 'Media' },
  high: { angles: 144, curveLayers: 28, rimLayers: 8, threadStepsPerTurn: 24, glyphPixels: 56, label: 'Alta' },
  ultra: { angles: 216, curveLayers: 42, rimLayers: 12, threadStepsPerTurn: 32, glyphPixels: 72, label: 'Ultra' },
};

export const MATERIAL_PRESETS = {
  custom: { label: 'Personalizada', density: 1.8, note: 'Introduce la densidad medida o indicada por el fabricante.' },
  wetStoneware: { label: 'Gres húmedo · orientativo', density: 1.85, note: 'Calibra con tu pasta concreta para afinar el resultado.' },
  wetEarthenware: { label: 'Loza roja húmeda · orientativo', density: 1.75, note: 'Calibra con tu pasta concreta para afinar el resultado.' },
  porcelain: { label: 'Porcelana húmeda · orientativo', density: 1.9, note: 'Calibra con tu pasta concreta para afinar el resultado.' },
  cariocaDeco: { label: 'CARIOCA Déco Clay · estimación', name: 'CARIOCA Déco Clay', density: 1.55, note: 'La densidad no figura en la información pública del producto. 1,55 g/cm³ es solo un punto de partida: calibra una muestra del paquete real.' },
  airDryClay: { label: 'Arcilla de secado al aire · orientativo', density: 1.55, note: 'Las formulaciones varían mucho; usa la calibración.' },
};

export const PRESETS = {
  custom: { label: 'Personalizado', patch: null },
  sketch110: {
    label: 'Croquis original · Ø110 mm',
    patch: {
      shape: { type: 'round', round: { flatDiameter: 60 } },
      profile: { curveWidth: 20, rimWidth: 5, rise: 5, clayThickness: 5, edgeRoundWidth: 0, edgeTipThickness: 5 },
      molds: { lowerBase: 10, upperRoof: 5, outerEdgeRadius: 1.2 },
      knob: { mode: 'integrated', shape: 'roundedRect', width: 23, depth: 23, height: 20, cornerRadius: 2.5 },
      stamp: { handleWidth: 5, handleDepth: 5, handleHeight: 20, faceWidth: 9, faceDepth: 9, faceThickness: 2, relief: 2, letterSize: 6 },
    },
  },
  threadedRound: {
    label: 'Redondo · pomo roscado',
    patch: {
      shape: { type: 'round', round: { flatDiameter: 70 } },
      profile: { curveWidth: 22, rimWidth: 7, rise: 7, clayThickness: 4.5, edgeRoundWidth: 2, edgeTipThickness: 1.4 },
      molds: { lowerBase: 12, upperRoof: 8, outerEdgeRadius: 1.8 },
      knob: {
        mode: 'threaded', shape: 'round', width: 30, depth: 30, height: 24, cornerRadius: 4,
        thread: { diameter: 12, pitch: 2.5, length: 9, depth: 0.85, clearance: 0.32, handedness: 'right', leadIn: 1.25 },
      },
    },
  },
  roundedSquare: {
    label: 'Cuadrado redondeado · 120 mm',
    patch: {
      shape: { type: 'quad', quad: { flatWidth: 70, flatDepth: 70, cornerRadius: 16 } },
      profile: { curveWidth: 18, rimWidth: 7, rise: 7, clayThickness: 4, edgeRoundWidth: 2, edgeTipThickness: 1.2 },
      molds: { lowerBase: 12, upperRoof: 7, outerEdgeRadius: 1.8 },
      knob: { mode: 'threaded', shape: 'roundedRect', width: 30, depth: 24, height: 24, cornerRadius: 4 },
    },
  },
};

export const DEFAULT_STATE = {
  version: APP_STATE_VERSION,
  projectName: 'plato-pequeno-110',
  preset: 'sketch110',
  shape: {
    type: 'round',
    round: { flatDiameter: 60 },
    quad: { flatWidth: 70, flatDepth: 70, cornerRadius: 14 },
    custom: {
      targetWidth: 120,
      targetDepth: 120,
      preserveAspect: true,
      sourceName: '',
      polygon: null,
      sourceSvg: '',
      diagnostic: '',
    },
  },
  profile: {
    curveWidth: 20,
    rimWidth: 5,
    rise: 5,
    clayThickness: 5,
    edgeRoundWidth: 0,
    edgeTipThickness: 5,
    curveType: 'cosine',
    curvePower: 2,
    shrinkagePercent: 0,
  },
  molds: {
    lowerBase: 10,
    upperRoof: 5,
    outerMargin: 0,
    outerEdgeRadius: 1.2,
    minSocketFloor: 2.2,
    quality: 'medium',
  },
  knob: {
    mode: 'integrated',
    shape: 'roundedRect',
    width: 23,
    depth: 23,
    height: 20,
    cornerRadius: 2.5,
    thread: {
      diameter: 11,
      pitch: 2.5,
      length: 8,
      depth: 0.8,
      clearance: 0.3,
      handedness: 'right',
      leadIn: 1.2,
    },
  },
  stamp: {
    text: 'A',
    alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    fontMode: 'system',
    fontFamily: 'Arial Black',
    customFontName: '',
    mirror: true,
    sizingMode: 'auto',
    marginX: 0.8,
    marginY: 0.8,
    minFaceWidth: 5,
    minFaceDepth: 7,
    faceWidth: 9,
    faceDepth: 9,
    faceThickness: 2,
    faceCornerRadius: 1,
    handleSizingMode: 'matchFace',
    handleWidth: 5,
    handleDepth: 5,
    handleHeight: 20,
    handleCornerRadius: 0.8,
    gripWidth: 5,
    gripDepth: 5,
    maxOverhangAngle: 45,
    printOrientation: 'handleDown',
    letterSize: 6,
    relief: 2,
    rasterResolution: 48,
    pixelMerge: true,
    threshold: 120,
    embed: 0.16,
  },
  material: {
    preset: 'custom',
    name: 'Arcilla / pasta personalizada',
    density: 1.8,
    extraPercent: 8,
    calibrationMass: 100,
    calibrationVolume: 55.6,
  },
  view: {
    layout: 'exploded',
    explodedGap: 14,
    showLower: true,
    showDish: true,
    showUpper: true,
    showKnob: true,
    showStamp: false,
    wireframe: false,
    showGrid: true,
    showAxes: false,
    transparentDish: true,
    inspectFemaleThread: false,
  },
};

export function deepClone(value) {
  return typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
}

export function deepMerge(target, source) {
  if (source === null || source === undefined) return target;
  if (Array.isArray(source)) return source.map((item) => deepClone(item));
  if (typeof source !== 'object') return source;
  const output = typeof target === 'object' && target !== null && !Array.isArray(target) ? { ...target } : {};
  for (const [key, value] of Object.entries(source)) {
    output[key] = value && typeof value === 'object' && !Array.isArray(value)
      ? deepMerge(output[key], value)
      : deepClone(value);
  }
  return output;
}

export function createInitialState() {
  return deepMerge(deepClone(DEFAULT_STATE), PRESETS.sketch110.patch);
}

export function migrateState(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('El archivo no contiene un diseño válido.');
  }
  const source = deepClone(input);
  const version = Number.isFinite(Number(source.version)) ? Number(source.version) : 1;
  if (version > APP_STATE_VERSION) {
    throw new Error(`El diseño usa la versión ${version}, más reciente que la versión compatible ${APP_STATE_VERSION}.`);
  }
  if (version < 2) {
    source.stamp = source.stamp && typeof source.stamp === 'object' ? source.stamp : {};
    if (!('sizingMode' in source.stamp)) source.stamp.sizingMode = 'manual';
    if (!('handleSizingMode' in source.stamp)) source.stamp.handleSizingMode = 'manual';
    if (!('printOrientation' in source.stamp)) source.stamp.printOrientation = 'glyphDown';
  }
  source.version = APP_STATE_VERSION;
  return deepMerge(deepClone(DEFAULT_STATE), source);
}

export function applyPreset(currentState, presetId) {
  const preset = PRESETS[presetId];
  if (!preset) return deepClone(currentState);
  if (!preset.patch) {
    const next = deepClone(currentState);
    next.preset = presetId;
    return next;
  }
  const next = deepMerge(deepClone(DEFAULT_STATE), preset.patch);
  next.preset = presetId;
  next.projectName = currentState.projectName || next.projectName;
  next.material = deepMerge(next.material, currentState.material);
  next.view = deepMerge(next.view, currentState.view);
  return next;
}

export function deriveDimensions(state) {
  const compensation = 1 + Math.max(0, Number(state.profile.shrinkagePercent) || 0) / 100;
  const curve = Math.max(0, state.profile.curveWidth) * compensation;
  const rim = Math.max(0, state.profile.rimWidth) * compensation;
  if (state.shape.type === 'round') {
    const flatWidth = Math.max(1, state.shape.round.flatDiameter) * compensation;
    const width = flatWidth + 2 * (curve + rim);
    return { width, depth: width, flatWidth, flatDepth: flatWidth, curve, rim, compensation };
  }
  if (state.shape.type === 'quad') {
    const flatWidth = Math.max(1, state.shape.quad.flatWidth) * compensation;
    const flatDepth = Math.max(1, state.shape.quad.flatDepth) * compensation;
    return { width: flatWidth + 2 * (curve + rim), depth: flatDepth + 2 * (curve + rim), flatWidth, flatDepth, curve, rim, compensation };
  }
  const targetWidth = Math.max(5, state.shape.custom.targetWidth) * compensation;
  const targetDepth = Math.max(5, state.shape.custom.targetDepth) * compensation;
  let width = targetWidth;
  let depth = targetDepth;
  const polygon = state.shape.custom.polygon;
  if (state.shape.custom.preserveAspect && Array.isArray(polygon) && polygon.length >= 3) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const point of polygon) {
      if (!Array.isArray(point) || point.length < 2) continue;
      minX = Math.min(minX, Number(point[0]));
      minY = Math.min(minY, Number(point[1]));
      maxX = Math.max(maxX, Number(point[0]));
      maxY = Math.max(maxY, Number(point[1]));
    }
    const sourceWidth = maxX - minX;
    const sourceDepth = maxY - minY;
    if (Number.isFinite(sourceWidth) && Number.isFinite(sourceDepth) && sourceWidth > 1e-8 && sourceDepth > 1e-8) {
      const scale = Math.min(targetWidth / sourceWidth, targetDepth / sourceDepth);
      width = sourceWidth * scale;
      depth = sourceDepth * scale;
    }
  }
  return {
    width,
    depth,
    flatWidth: null,
    flatDepth: null,
    curve,
    rim,
    compensation,
  };
}

export function sanitizeFileName(value, fallback = 'modelo') {
  const safe = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return safe || fallback;
}

export function validateState(state) {
  const errors = [];
  const warnings = [];
  const dimensions = deriveDimensions(state);
  const minHalf = Math.min(dimensions.width, dimensions.depth) / 2;
  if (state.profile.curveWidth <= 0) errors.push('La parte curva debe medir más de 0 mm.');
  if (state.profile.rimWidth < 0) errors.push('El ala recta exterior no puede ser negativa.');
  if (state.profile.rise < 0) errors.push('La elevación no puede ser negativa.');
  if (state.profile.clayThickness <= 0) errors.push('El grosor de arcilla debe ser positivo.');
  if (dimensions.curve + dimensions.rim >= minHalf - 0.5) errors.push('Curva y ala exterior dejan sin zona central utilizable.');
  if (state.profile.edgeTipThickness > state.profile.clayThickness) warnings.push('El espesor del canto se limitará al grosor nominal.');
  if (state.shape.type === 'custom' && !state.shape.custom.polygon) errors.push('Carga un SVG cerrado para usar el contorno experimental.');
  if (state.molds.lowerBase < 1) warnings.push('Una base inferior menor de 1 mm puede resultar frágil.');
  if (state.molds.upperRoof < 1) warnings.push('Un techo superior menor de 1 mm puede resultar frágil.');
  if (state.knob.mode === 'threaded') {
    const thread = state.knob.thread;
    if (thread.diameter <= 0 || thread.pitch <= 0 || thread.length <= 0) errors.push('Diámetro, paso y longitud de rosca deben ser positivos.');
    if (thread.depth <= 0 || thread.depth >= thread.diameter / 3) warnings.push('La profundidad de rosca parece extrema para ese diámetro.');
    if (thread.clearance < 0) errors.push('La holgura de rosca no puede ser negativa.');
    if (Math.min(state.knob.width, state.knob.depth) <= thread.diameter + 2) warnings.push('El pomo deja poco material alrededor de la rosca.');
  }
  if (state.material.density <= 0) errors.push('La densidad debe ser mayor que 0 g/cm³.');
  if (!['auto', 'manual'].includes(state.stamp.sizingMode)) errors.push('El tamaño del sello debe ser automático o manual.');
  if (!['matchFace', 'tapered', 'manual'].includes(state.stamp.handleSizingMode)) errors.push('Selecciona un tipo de mango válido.');
  if (!['handleDown', 'glyphDown'].includes(state.stamp.printOrientation)) errors.push('Selecciona una orientación de impresión válida.');
  if (state.stamp.marginX < 0 || state.stamp.marginY < 0) errors.push('Los márgenes del sello no pueden ser negativos.');
  if (state.stamp.minFaceWidth <= 0 || state.stamp.minFaceDepth <= 0) errors.push('Los mínimos de la cara deben ser positivos.');
  if (state.stamp.maxOverhangAngle <= 0 || state.stamp.maxOverhangAngle >= 90) errors.push('El ángulo máximo debe estar entre 0° y 90°.');
  if (state.stamp.handleSizingMode === 'manual' && state.stamp.printOrientation === 'handleDown'
    && (state.stamp.handleWidth < state.stamp.faceWidth || state.stamp.handleDepth < state.stamp.faceDepth)) {
    warnings.push('El mango manual puede dejar un escalón bajo la cara en orientación “mango abajo”.');
  }
  return { errors, warnings, dimensions };
}
