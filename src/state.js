export const APP_STATE_VERSION = 2;

export const DEFAULT_EDGE_SYSTEM = {
  enabled: false,
  heightMode: 'auto',
  manualWallHeight: 5,
  lowerWallThickness: 2,
  cutterDepth: 4.5,
  cutterRootThickness: 1.6,
  cutterTipThickness: 0.6,
  lateralClearance: 0.3,
  cutterBottomClearance: 0.25,
  cutterBevelHeight: 1,
  stopOffset: 0,
};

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
      molds: {
        lowerBase: 10,
        upperRoof: 5,
        outerEdgeRadius: 1.2,
        edgeSystem: {
          enabled: true,
          heightMode: 'auto',
          manualWallHeight: 5,
          lowerWallThickness: 2,
          cutterDepth: 4.5,
          cutterRootThickness: 1.6,
          cutterTipThickness: 0.6,
          lateralClearance: 0.3,
          cutterBottomClearance: 0.25,
          cutterBevelHeight: 1,
          stopOffset: 0,
        },
      },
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
    edgeSystem: { ...DEFAULT_EDGE_SYSTEM },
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
  const sourceVersion = Number.isFinite(Number(source.version)) ? Number(source.version) : 1;
  if (sourceVersion > APP_STATE_VERSION) {
    throw new Error(
      `El diseño usa la versión ${sourceVersion}, posterior a la versión ${APP_STATE_VERSION} compatible con esta aplicación.`,
    );
  }
  const hadEdgeSystem = Boolean(source.molds?.edgeSystem);
  if (sourceVersion < 2) {
    source.stamp = source.stamp && typeof source.stamp === 'object' ? source.stamp : {};
    if (!('sizingMode' in source.stamp)) source.stamp.sizingMode = 'manual';
    if (!('handleSizingMode' in source.stamp)) source.stamp.handleSizingMode = 'manual';
    if (!('printOrientation' in source.stamp)) source.stamp.printOrientation = 'glyphDown';
  }
  const migrated = deepMerge(deepClone(DEFAULT_STATE), source);

  // Los diseños v1 no describían este mecanismo. Aunque indiquen el preset
  // sketch110, no se reaplica el preset: así nunca se activa silenciosamente.
  if (sourceVersion < 2 && !hadEdgeSystem) migrated.molds.edgeSystem.enabled = false;
  migrated.version = APP_STATE_VERSION;
  return migrated;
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

function edgeClayThickness(state) {
  const nominal = Math.max(0.05, Number(state.profile.clayThickness) || 0.05);
  const roundingWidth = Math.max(0, Number(state.profile.edgeRoundWidth) || 0);
  if (roundingWidth <= 1e-6) return nominal;
  return Math.min(nominal, Math.max(0.05, Number(state.profile.edgeTipThickness) || 0.05));
}

export function deriveEdgeSystem(state) {
  const config = deepMerge(
    deepClone(DEFAULT_EDGE_SYSTEM),
    state.molds?.edgeSystem ?? {},
  );
  const lowerBase = Number(state.molds?.lowerBase) || 0;
  const rise = Math.max(0, Number(state.profile?.rise) || 0);
  const clayThickness = Math.max(0.05, Number(state.profile?.clayThickness) || 0.05);
  const nominalEdgeGap = edgeClayThickness(state);
  const lowerSurfaceZ = lowerBase + rise + clayThickness / 2 - nominalEdgeGap / 2;
  const upperSurfaceZ = lowerSurfaceZ + nominalEdgeGap;
  const baseWallHeight = config.heightMode === 'manual'
    ? Number(config.manualWallHeight)
    : nominalEdgeGap;
  const wallHeight = baseWallHeight + Number(config.stopOffset);
  const bottomClearance = Math.max(0, Number(config.cutterBottomClearance) || 0);
  const requestedCutterDepth = Math.max(0, Number(config.cutterDepth) || 0);
  const maxCutterDepth = Math.max(0, wallHeight - bottomClearance);
  const cutterDepth = Math.min(requestedCutterDepth, maxCutterDepth);
  const requestedBevelHeight = Math.max(0, Number(config.cutterBevelHeight) || 0);
  const cutterBevelHeight = Math.min(requestedBevelHeight, cutterDepth);
  const contactZ = lowerSurfaceZ + wallHeight;
  const cutterTipZ = contactZ - cutterDepth;
  const upperTopZ = lowerBase + rise + clayThickness + Math.max(0, Number(state.molds?.upperRoof) || 0);
  const maxWallHeight = Math.max(0, upperTopZ - lowerSurfaceZ - 0.2);
  const actualBottomClearance = cutterTipZ - lowerSurfaceZ;
  const cutterEngagement = upperSurfaceZ - cutterTipZ;
  const warnings = [];
  const dimensions = deriveDimensions(state);
  const wallOuterExpansion = Number(config.cutterRootThickness)
    + Number(config.lateralClearance)
    + Number(config.lowerWallThickness);
  const outerExpansion = Math.max(
    wallOuterExpansion,
    Math.max(0, Number(state.molds?.outerMargin) || 0) * dimensions.compensation,
  );

  if (config.enabled && requestedCutterDepth > cutterDepth + 1e-6) {
    warnings.push(
      `La profundidad de cuchilla se limitó de ${requestedCutterDepth.toFixed(2)} a ${cutterDepth.toFixed(2)} mm para conservar ${bottomClearance.toFixed(2)} mm de separación inferior.`,
    );
  }
  if (config.enabled && requestedBevelHeight > cutterBevelHeight + 1e-6) {
    warnings.push(
      `La altura del bisel se limitó a ${cutterBevelHeight.toFixed(2)} mm para no superar la profundidad efectiva de la cuchilla.`,
    );
  }

  return {
    enabled: Boolean(config.enabled),
    heightMode: config.heightMode,
    requestedWallHeight: baseWallHeight,
    wallHeight,
    requestedCutterDepth,
    cutterDepth,
    requestedBevelHeight,
    cutterBevelHeight,
    cutterRootThickness: Number(config.cutterRootThickness),
    cutterTipThickness: Number(config.cutterTipThickness),
    lowerWallThickness: Number(config.lowerWallThickness),
    lateralClearance: Number(config.lateralClearance),
    cutterBottomClearance: bottomClearance,
    actualBottomClearance,
    nominalEdgeGap,
    lowerSurfaceZ,
    upperSurfaceZ,
    contactZ,
    cutterTipZ,
    upperTopZ,
    maxWallHeight,
    cutterEngagement,
    stopOffset: Number(config.stopOffset),
    depthLimited: requestedCutterDepth > cutterDepth + 1e-6,
    bevelLimited: requestedBevelHeight > cutterBevelHeight + 1e-6,
    wallOuterExpansion,
    outerExpansion,
    warnings,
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
  const edge = state.molds.edgeSystem;
  if (edge?.enabled) {
    const finiteParameters = [
      ['altura manual', edge.manualWallHeight],
      ['espesor de pared', edge.lowerWallThickness],
      ['profundidad de cuchilla', edge.cutterDepth],
      ['espesor de raíz', edge.cutterRootThickness],
      ['espesor de punta', edge.cutterTipThickness],
      ['holgura lateral', edge.lateralClearance],
      ['separación inferior', edge.cutterBottomClearance],
      ['altura del bisel', edge.cutterBevelHeight],
      ['corrección del tope', edge.stopOffset],
    ];
    for (const [label, value] of finiteParameters) {
      if (!Number.isFinite(Number(value))) errors.push(`El valor de ${label} debe ser un número finito.`);
    }
    if (!['auto', 'manual'].includes(edge.heightMode)) errors.push('El modo de altura del tope no es válido.');
    if (edge.heightMode === 'manual' && !(edge.manualWallHeight > 0)) errors.push('La altura manual de pared debe ser positiva.');
    if (!(edge.lowerWallThickness > 0)) errors.push('El espesor de la pared inferior debe ser positivo.');
    if (!(edge.cutterDepth > 0)) errors.push('La profundidad de la cuchilla debe ser positiva.');
    if (!(edge.cutterRootThickness > 0)) errors.push('El espesor de raíz de la cuchilla debe ser positivo.');
    if (!(edge.cutterTipThickness > 0)) errors.push('El espesor de punta de la cuchilla debe ser positivo.');
    if (edge.cutterTipThickness > edge.cutterRootThickness) {
      errors.push('El espesor de punta no puede superar el espesor de raíz de la cuchilla.');
    }
    if (!(edge.lateralClearance > 0)) errors.push('La holgura lateral debe ser positiva para evitar el contacto entre cuchilla y guía.');
    if (!(edge.cutterBottomClearance > 0)) errors.push('La separación inferior debe ser positiva para que la punta no actúe como tope.');
    if (!(edge.cutterBevelHeight > 0)) errors.push('La altura del bisel debe ser positiva.');
    const effective = deriveEdgeSystem(state);
    if (effective.wallHeight <= effective.cutterBottomClearance + 0.05) {
      errors.push('La altura del tope no deja espacio para una cuchilla y su separación inferior.');
    }
    if (effective.wallHeight > effective.maxWallHeight + 1e-6) {
      errors.push(
        edge.heightMode === 'manual'
          ? `La pared manual supera el cierre construible (${effective.maxWallHeight.toFixed(2)} mm como máximo).`
          : `La corrección del tope eleva la pared por encima del cierre construible (${effective.maxWallHeight.toFixed(2)} mm como máximo).`,
      );
    }
    if (effective.cutterEngagement <= 0.05) {
      errors.push('La cuchilla no alcanza la línea de corte al llegar al tope.');
    }
    if (edge.cutterBevelHeight > edge.cutterDepth) {
      warnings.push('El bisel supera la profundidad solicitada y se limitará al valor efectivo de la cuchilla.');
    }
    if (effective.wallHeight < 0.8) warnings.push('Una pared inferior menor de 0,8 mm puede no guiar correctamente las piezas.');
    if (edge.cutterTipThickness < 0.4) warnings.push('Una punta menor de 0,4 mm puede resultar frágil o no imprimirse de forma fiable.');
    if (edge.lateralClearance < 0.1) warnings.push('Una holgura lateral menor de 0,10 mm puede bloquear el cierre tras imprimir.');
    warnings.push(...effective.warnings);
  }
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
