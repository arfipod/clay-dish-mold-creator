import { clamp, interpolateContours, offsetPolygon } from '../math.js';
import {
  MeshBuilder,
  computeMeshBounds,
  computeMeshSurfaceArea,
  computeMeshVolume,
  computeSignedMeshVolume,
  countMeshOrientationIssues,
} from '../mesh.js';
import { QUALITY_LEVELS, deriveDimensions, validateState } from '../state.js';
import { createDishContours, createKnobContour } from './outlines.js';
import { plateSurfaceZ, smoothstep01 } from './profile.js';

const TAU = Math.PI * 2;
const EPS = 1e-6;

function addDishSurface(
  builder,
  contours,
  state,
  quality,
  side,
  zBase,
  orientation,
  consistentWinding = false,
) {
  const curveWidth = contours.dimensions.curve;
  const rimWidth = contours.dimensions.rim;
  const centralDistance = curveWidth + rimWidth;
  const centerZ = zBase + plateSurfaceZ(state, 0, centralDistance, side);
  let previousPoints = contours.flat;
  let previousRing = builder.addCap(previousPoints, centerZ, orientation);

  for (let layer = 1; layer <= quality.curveLayers; layer += 1) {
    const t = layer / quality.curveLayers;
    const points = interpolateContours(contours.flat, contours.curveEnd, t);
    const distanceFromOuter = rimWidth + curveWidth * (1 - t);
    const z = zBase + plateSurfaceZ(state, t, distanceFromOuter, side);
    const ring = builder.addRing(points, z);
    if (consistentWinding && orientation === 'down') builder.connectRings(ring, previousRing);
    else builder.connectRings(previousRing, ring, consistentWinding ? null : orientation);
    previousPoints = points;
    previousRing = ring;
  }

  if (rimWidth > EPS) {
    for (let layer = 1; layer <= quality.rimLayers; layer += 1) {
      const t = layer / quality.rimLayers;
      const points = interpolateContours(contours.curveEnd, contours.outer, t);
      const distanceFromOuter = rimWidth * (1 - t);
      const z = zBase + plateSurfaceZ(state, 1, distanceFromOuter, side);
      const ring = builder.addRing(points, z);
      if (consistentWinding && orientation === 'down') builder.connectRings(ring, previousRing);
      else builder.connectRings(previousRing, ring, consistentWinding ? null : orientation);
      previousPoints = points;
      previousRing = ring;
    }
  }

  return { outerRing: previousRing, outerPoints: previousPoints };
}

function connectFlange(builder, innerRing, outerPoints, z, orientation) {
  const outerRing = builder.addRing(outerPoints, z);
  builder.connectRings(innerRing, outerRing, orientation);
  return outerRing;
}

function addBottomFillet(
  builder,
  outerPoints,
  topRing,
  topZ,
  bottomZ,
  radius,
  quality,
  warnings,
  consistentWinding = false,
) {
  const maxRadius = Math.max(0, topZ - bottomZ - 0.2);
  const usableRadius = clamp(radius, 0, maxRadius);
  if (radius > usableRadius + EPS) {
    warnings.push(`El radio exterior inferior se limitó a ${usableRadius.toFixed(2)} mm por la altura disponible.`);
  }
  if (usableRadius <= EPS) {
    const bottomRing = builder.addRing(outerPoints, bottomZ);
    if (consistentWinding) builder.connectRings(topRing, bottomRing);
    else builder.connectRings(bottomRing, topRing, 'radialOut');
    builder.capRing(outerPoints, bottomRing, 'down');
    return;
  }

  const layers = Math.max(3, Math.ceil(quality.rimLayers / 2));
  let previousRing = null;
  let firstRing = null;
  let firstPoints = null;
  for (let layer = 0; layer <= layers; layer += 1) {
    const theta = (layer / layers) * (Math.PI / 2);
    const inset = usableRadius * Math.cos(theta);
    const z = bottomZ + usableRadius * Math.sin(theta);
    const offset = inset > EPS ? offsetPolygon(outerPoints, inset) : { points: outerPoints };
    if (offset.warning && layer === 0) warnings.push(`Redondeo inferior: ${offset.warning}`);
    const points = offset.points;
    const ring = builder.addRing(points, z);
    if (!firstRing) {
      firstRing = ring;
      firstPoints = points;
    }
    if (previousRing) {
      if (consistentWinding) builder.connectRings(ring, previousRing);
      else builder.connectRings(previousRing, ring, 'radialOut');
    }
    previousRing = ring;
  }
  if (consistentWinding) builder.connectRings(topRing, previousRing);
  else builder.connectRings(previousRing, topRing, 'radialOut');
  builder.capRing(firstPoints, firstRing, 'down');
}

function addTopFillet(
  builder,
  outerPoints,
  bottomRing,
  bottomZ,
  topZ,
  radius,
  quality,
  warnings,
  consistentWinding = false,
) {
  const maxRadius = Math.max(0, topZ - bottomZ - 0.2);
  const usableRadius = clamp(radius, 0, maxRadius);
  if (radius > usableRadius + EPS) {
    warnings.push(`El radio exterior superior se limitó a ${usableRadius.toFixed(2)} mm por la altura disponible.`);
  }
  if (usableRadius <= EPS) {
    const topRing = builder.addRing(outerPoints, topZ);
    if (consistentWinding) builder.connectRings(topRing, bottomRing);
    else builder.connectRings(bottomRing, topRing, 'radialOut');
    return { topRing, topPoints: outerPoints };
  }

  const sideTopZ = topZ - usableRadius;
  const sideTopRing = builder.addRing(outerPoints, sideTopZ);
  if (consistentWinding) builder.connectRings(sideTopRing, bottomRing);
  else builder.connectRings(bottomRing, sideTopRing, 'radialOut');
  const layers = Math.max(3, Math.ceil(quality.rimLayers / 2));
  let previousRing = sideTopRing;
  let topPoints = outerPoints;
  for (let layer = 1; layer <= layers; layer += 1) {
    const theta = (layer / layers) * (Math.PI / 2);
    const inset = usableRadius * (1 - Math.cos(theta));
    const z = sideTopZ + usableRadius * Math.sin(theta);
    const offset = inset > EPS ? offsetPolygon(outerPoints, inset) : { points: outerPoints };
    if (offset.warning && layer === layers) warnings.push(`Redondeo superior: ${offset.warning}`);
    const ring = builder.addRing(offset.points, z);
    if (consistentWinding) builder.connectRings(ring, previousRing);
    else builder.connectRings(previousRing, ring, 'radialOut');
    previousRing = ring;
    topPoints = offset.points;
  }
  return { topRing: previousRing, topPoints };
}

function threadWave(value) {
  const fraction = ((value % 1) + 1) % 1;
  return 1 - Math.abs(2 * fraction - 1);
}

function threadLeadRamp(localZ, length, leadIn) {
  const lead = clamp(leadIn, 0, length / 2);
  if (lead <= EPS) return 1;
  return Math.min(smoothstep01(localZ / lead), smoothstep01((length - localZ) / lead));
}

function threadRadius(thread, localZ, angle, female = false) {
  const majorRadius = thread.diameter / 2;
  const minorRadius = Math.max(0.4, majorRadius - thread.depth);
  const handedness = thread.handedness === 'left' ? -1 : 1;
  const phase = localZ / thread.pitch - handedness * angle / TAU;
  const ridge = threadWave(phase) * threadLeadRamp(localZ, thread.length, thread.leadIn);
  return minorRadius + thread.depth * ridge + (female ? thread.clearance : 0);
}

// Se exporta para que las comprobaciones geométricas puedan contrastar la
// cavidad con el mismo perfil paramétrico que se triangula en la malla.
export function sampleThreadRadius(thread, localZ, angle, female = false) {
  return threadRadius(thread, localZ, angle, female);
}

function threadContour(thread, localZ, count, female) {
  const points = [];
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * TAU;
    const radius = threadRadius(thread, localZ, angle, female);
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  return points;
}

function addThreadWall(builder, thread, zBottom, zTop, quality, female, openingRing = null) {
  const turns = Math.max(0.25, thread.length / thread.pitch);
  const steps = Math.max(5, Math.ceil(turns * quality.threadStepsPerTurn));
  const count = quality.angles;
  let previousRing = openingRing;
  let previousPoints = null;

  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const localZ = female ? thread.length * (1 - t) : thread.length * t;
    const z = female ? zTop + (zBottom - zTop) * t : zBottom + (zTop - zBottom) * t;
    const points = threadContour(thread, localZ, count, female);
    const ring = step === 0 && openingRing ? openingRing : builder.addRing(points, z);
    if (previousRing && ring !== previousRing) builder.connectRings(previousRing, ring, female ? 'radialIn' : 'radialOut');
    previousRing = ring;
    previousPoints = points;
  }
  return { ring: previousRing, points: previousPoints };
}

function createFemaleThreadInspectionMesh(thread, socketBottomZ, topZ, quality) {
  const builder = new MeshBuilder('inspeccion-rosca-hembra');
  const cavity = addThreadWall(builder, thread, socketBottomZ, topZ, quality, true);
  // La tapa marca el fondo real del alojamiento; esta malla nunca forma parte
  // de model.parts y por tanto no participa ni en volumen ni en exportación.
  builder.capRing(cavity.points, cavity.ring, 'up');
  return builder.build({
    part: 'femaleThreadInspection',
    visualOnly: true,
    color: '#d95736',
  });
}

function createPlateMesh(state, contours, quality, zBase) {
  const builder = new MeshBuilder('plato-arcilla');
  const consistentWinding = Boolean(contours.edgeSystem && state.shape.type === 'custom');
  const bottom = addDishSurface(
    builder,
    contours,
    state,
    quality,
    'bottom',
    zBase,
    'down',
    consistentWinding,
  );
  const top = addDishSurface(
    builder,
    contours,
    state,
    quality,
    'top',
    zBase,
    'up',
    consistentWinding,
  );
  if (consistentWinding) builder.connectRings(top.outerRing, bottom.outerRing);
  else builder.connectRings(bottom.outerRing, top.outerRing, 'radialOut');
  return builder.build({ part: 'dish', color: '#b66d43' });
}

function addLowerPerimeter(builder, top, contours, state, quality, warnings) {
  const perimeter = contours.edgeSystem;
  const effective = perimeter.effective;
  const lowerZ = effective.lowerSurfaceZ;
  const contactZ = effective.contactZ;
  const wallInnerBase = builder.addRing(perimeter.wallInner, lowerZ);
  builder.connectRings(top.outerRing, wallInnerBase);
  const wallInnerTop = builder.addRing(perimeter.wallInner, contactZ);
  builder.connectRings(wallInnerBase, wallInnerTop);
  const wallOuterTop = builder.addRing(perimeter.wallOuter, contactZ);
  builder.connectRings(wallInnerTop, wallOuterTop);
  const wallOuterBase = builder.addRing(perimeter.wallOuter, lowerZ);
  builder.connectRings(wallOuterTop, wallOuterBase);

  let bodyOuterRing = wallOuterBase;
  if (perimeter.distances.bodyOuter > perimeter.distances.wallOuter + EPS) {
    bodyOuterRing = builder.addRing(perimeter.bodyOuter, lowerZ);
    builder.connectRings(wallOuterBase, bodyOuterRing);
  }
  addBottomFillet(
    builder,
    perimeter.bodyOuter,
    bodyOuterRing,
    lowerZ,
    0,
    state.molds.outerEdgeRadius,
    quality,
    warnings,
    true,
  );
}

function createLowerMesh(state, contours, quality, warnings) {
  const builder = new MeshBuilder('molde-inferior');
  const top = addDishSurface(
    builder,
    contours,
    state,
    quality,
    'bottom',
    state.molds.lowerBase,
    'up',
    Boolean(contours.edgeSystem && state.shape.type === 'custom'),
  );
  const outerTopZ = state.molds.lowerBase + plateSurfaceZ(state, 1, 0, 'bottom');
  if (contours.edgeSystem) {
    addLowerPerimeter(builder, top, contours, state, quality, warnings);
    return builder.build({
      part: 'lower',
      color: '#d6d3cb',
      edgeSystem: {
        role: 'guide-wall',
        wallHeight: contours.edgeSystem.effective.wallHeight,
        contactZ: contours.edgeSystem.effective.contactZ,
      },
    });
  }
  const topOuterRing = state.molds.outerMargin > EPS
    ? connectFlange(builder, top.outerRing, contours.moldOuter, outerTopZ, 'up')
    : top.outerRing;
  addBottomFillet(
    builder,
    contours.moldOuter,
    topOuterRing,
    outerTopZ,
    0,
    state.molds.outerEdgeRadius,
    quality,
    warnings,
  );
  return builder.build({ part: 'lower', color: '#d6d3cb' });
}

function addUpperPerimeter(builder, bottom, contours) {
  const perimeter = contours.edgeSystem;
  const effective = perimeter.effective;
  const tipInnerRing = builder.addRing(perimeter.nominal, effective.cutterTipZ);
  builder.connectRings(tipInnerRing, bottom.outerRing);
  const tipOuterRing = builder.addRing(perimeter.cutterTipOuter, effective.cutterTipZ);
  builder.connectRings(tipOuterRing, tipInnerRing);

  const bevelTopZ = effective.cutterTipZ + effective.cutterBevelHeight;
  let rootOuterRing = builder.addRing(perimeter.cutterRootOuter, bevelTopZ);
  builder.connectRings(rootOuterRing, tipOuterRing);
  if (effective.contactZ > bevelTopZ + EPS) {
    const rootAtContact = builder.addRing(perimeter.cutterRootOuter, effective.contactZ);
    builder.connectRings(rootAtContact, rootOuterRing);
    rootOuterRing = rootAtContact;
  }

  const bodyBottomRing = builder.addRing(perimeter.bodyOuter, effective.contactZ);
  builder.connectRings(bodyBottomRing, rootOuterRing);
  return bodyBottomRing;
}

function createUpperMeshes(state, contours, quality, warnings) {
  const builder = new MeshBuilder('molde-superior');
  const consistentWinding = Boolean(contours.edgeSystem && state.shape.type === 'custom');
  const bottom = addDishSurface(
    builder,
    contours,
    state,
    quality,
    'top',
    state.molds.lowerBase,
    'down',
    consistentWinding,
  );
  const bottomOuterZ = state.molds.lowerBase + plateSurfaceZ(state, 1, 0, 'top');
  const bodyBottomRing = contours.edgeSystem
    ? addUpperPerimeter(builder, bottom, contours)
    : state.molds.outerMargin > EPS
      ? connectFlange(builder, bottom.outerRing, contours.moldOuter, bottomOuterZ, 'down')
      : bottom.outerRing;
  const bodyBottomZ = contours.edgeSystem
    ? contours.edgeSystem.effective.contactZ
    : bottomOuterZ;
  const topZ = state.molds.lowerBase + state.profile.rise + state.profile.clayThickness + state.molds.upperRoof;
  const top = addTopFillet(
    builder,
    contours.moldOuter,
    bodyBottomRing,
    bodyBottomZ,
    topZ,
    state.molds.outerEdgeRadius,
    quality,
    warnings,
    consistentWinding,
  );

  let actualThreadLength = state.knob.thread.length;
  let knobMesh = null;
  let knobAssemblyZ = null;
  let femaleThreadInspection = null;
  let socketFloor = null;

  if (state.knob.mode === 'integrated') {
    const knobPoints = createKnobContour(state.knob, quality.angles);
    const knobBottomRing = builder.addRing(knobPoints, topZ);
    builder.connectRings(knobBottomRing, top.topRing, 'up');
    const knobTopZ = topZ + state.knob.height;
    const knobTopRing = builder.addRing(knobPoints, knobTopZ);
    builder.connectRings(knobBottomRing, knobTopRing, 'radialOut');
    builder.capRing(knobPoints, knobTopRing, 'up');
  } else if (state.knob.mode === 'threaded') {
    const centerBottom = state.molds.lowerBase + plateSurfaceZ(
      state,
      0,
      contours.dimensions.curve + contours.dimensions.rim,
      'top',
    );
    const maxLength = Math.max(1, topZ - centerBottom - state.molds.minSocketFloor);
    if (actualThreadLength > maxLength) {
      actualThreadLength = maxLength;
      warnings.push(`La rosca se acortó a ${actualThreadLength.toFixed(2)} mm para conservar el fondo del alojamiento.`);
    }
    const thread = { ...state.knob.thread, length: actualThreadLength };
    const openingPoints = threadContour(thread, actualThreadLength, quality.angles, true);
    const openingRing = builder.addRing(openingPoints, topZ);
    builder.connectRings(openingRing, top.topRing, 'up');
    const socketBottomZ = topZ - actualThreadLength;
    const cavity = addThreadWall(builder, thread, socketBottomZ, topZ, quality, true, openingRing);
    builder.capRing(cavity.points, cavity.ring, 'up');
    femaleThreadInspection = createFemaleThreadInspectionMesh(thread, socketBottomZ, topZ, quality);
    socketFloor = socketBottomZ - centerBottom;
    knobMesh = createThreadedKnobMesh(state, quality, actualThreadLength);
    knobAssemblyZ = topZ - actualThreadLength;
  } else {
    builder.capRing(top.topPoints, top.topRing, 'up');
  }

  return {
    upper: builder.build({
      part: 'upper',
      color: '#8faeb6',
      ...(contours.edgeSystem
        ? {
          edgeSystem: {
            role: 'cutter-and-stop-shoulder',
            cutterDepth: contours.edgeSystem.effective.cutterDepth,
            cutterTipZ: contours.edgeSystem.effective.cutterTipZ,
            contactZ: contours.edgeSystem.effective.contactZ,
          },
        }
        : {}),
    }),
    knob: knobMesh,
    topZ,
    actualThreadLength,
    knobAssemblyZ,
    femaleThreadInspection,
    socketFloor,
  };
}

function createThreadedKnobMesh(state, quality, actualThreadLength) {
  const builder = new MeshBuilder('pomo-roscado');
  const thread = { ...state.knob.thread, length: actualThreadLength };
  const bottomPoints = threadContour(thread, 0, quality.angles, false);
  const bottomRing = builder.addRing(bottomPoints, 0);
  builder.capRing(bottomPoints, bottomRing, 'down');
  const shaft = addThreadWall(builder, thread, 0, actualThreadLength, quality, false, bottomRing);
  const handlePoints = createKnobContour(state.knob, quality.angles);
  const handleBottomRing = builder.addRing(handlePoints, actualThreadLength);
  builder.connectRings(shaft.ring, handleBottomRing, 'down');
  const handleTopZ = actualThreadLength + state.knob.height;
  const handleTopRing = builder.addRing(handlePoints, handleTopZ);
  builder.connectRings(handleBottomRing, handleTopRing, 'radialOut');
  builder.capRing(handlePoints, handleTopRing, 'up');
  return builder.build({ part: 'knob', color: '#667f85' });
}

function validateCustomPerimeterMesh(mesh, label) {
  const orientation = countMeshOrientationIssues(mesh);
  const signedVolume = computeSignedMeshVolume(mesh);
  if (
    orientation.wrongIncidence > 0
    || orientation.sameDirection > 0
    || !Number.isFinite(signedVolume)
    || signedVolume <= EPS
  ) {
    throw new Error(
      `El contorno SVG no permite construir ${label} con una malla cerrada y orientada para el corte perimetral. Simplifica las concavidades, aumenta el tamaño o desactiva el mecanismo.`,
    );
  }
}

export function generateMoldModel(state) {
  const validation = validateState(state);
  if (validation.errors.length) throw new Error(validation.errors.join(' '));
  const quality = QUALITY_LEVELS[state.molds.quality] ?? QUALITY_LEVELS.medium;
  const contours = createDishContours(state, quality.angles);
  const warnings = [...new Set([...validation.warnings, ...contours.warnings])];
  const lower = createLowerMesh(state, contours, quality, warnings);
  const dish = createPlateMesh(state, contours, quality, state.molds.lowerBase);
  const upperResult = createUpperMeshes(state, contours, quality, warnings);
  if (state.shape.type === 'custom' && contours.edgeSystem) {
    validateCustomPerimeterMesh(lower, 'el molde inferior');
    validateCustomPerimeterMesh(dish, 'el plato');
    validateCustomPerimeterMesh(upperResult.upper, 'el molde superior');
  }

  const parts = {
    lower: { id: 'lower', label: 'Molde inferior', meshes: [lower], color: '#d6d3cb' },
    dish: { id: 'dish', label: 'Plato / volumen de arcilla', meshes: [dish], color: '#b66d43' },
    upper: { id: 'upper', label: 'Molde superior', meshes: [upperResult.upper], color: '#8faeb6' },
  };
  if (upperResult.knob) parts.knob = { id: 'knob', label: 'Pomo roscado', meshes: [upperResult.knob], color: '#667f85' };

  const metrics = {};
  for (const [id, part] of Object.entries(parts)) {
    const volume = part.meshes.reduce((sum, mesh) => sum + computeMeshVolume(mesh), 0);
    const surfaceArea = part.meshes.reduce((sum, mesh) => sum + computeMeshSurfaceArea(mesh), 0);
    metrics[id] = {
      volumeMm3: volume,
      volumeCm3: volume / 1000,
      surfaceAreaMm2: surfaceArea,
      bounds: computeMeshBounds(part.meshes),
      triangles: part.meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0),
    };
  }

  return {
    parts,
    contours,
    quality,
    warnings: [...new Set(warnings)],
    dimensions: deriveDimensions(state),
    metrics,
    edgeSystem: contours.edgeSystem
      ? {
        enabled: true,
        effective: contours.edgeSystem.effective,
        contours: {
          nominal: contours.edgeSystem.nominal,
          cutterRootOuter: contours.edgeSystem.cutterRootOuter,
          cutterTipOuter: contours.edgeSystem.cutterTipOuter,
          wallInner: contours.edgeSystem.wallInner,
          wallOuter: contours.edgeSystem.wallOuter,
          bodyOuter: contours.edgeSystem.bodyOuter,
        },
      }
      : { enabled: false },
    assembly: {
      upperTopZ: upperResult.topZ,
      knobZ: upperResult.knobAssemblyZ,
      actualThreadLength: upperResult.actualThreadLength,
      requestedThreadLength: state.knob.thread.length,
      socketFloor: upperResult.socketFloor,
      minSocketFloor: state.molds.minSocketFloor,
    },
    inspection: upperResult.femaleThreadInspection
      ? {
        femaleThread: {
          id: 'femaleThreadInspection',
          label: 'Volumen visual del alojamiento roscado',
          meshes: [upperResult.femaleThreadInspection],
          color: '#d95736',
          visualOnly: true,
        },
      }
      : {},
  };
}
