import {
  boundingBox2,
  circleContour,
  ensureCCW,
  hasSelfIntersections,
  offsetPolygon,
  pointInPolygon,
  polygonArea,
  polygonCentroid,
  resampleClosedContour,
  roundedRectangleContour,
  scaleContourToBox,
  segmentsIntersect,
} from '../math.js';
import { deriveDimensions, deriveEdgeSystem } from '../state.js';

function alignContourAtPositiveX(points) {
  if (!points.length) return points;
  let bestIndex = 0;
  let bestScore = Infinity;
  for (let index = 0; index < points.length; index += 1) {
    const [x, y] = points[index];
    const angle = Math.abs(Math.atan2(y, x));
    const penalty = x <= 0 ? Math.PI : 0;
    const score = angle + penalty;
    if (score < bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }
  return points.slice(bestIndex).concat(points.slice(0, bestIndex));
}

function contoursIntersect(a, b) {
  for (let first = 0; first < a.length; first += 1) {
    const a0 = a[first];
    const a1 = a[(first + 1) % a.length];
    for (let second = 0; second < b.length; second += 1) {
      const b0 = b[second];
      const b1 = b[(second + 1) % b.length];
      if (segmentsIntersect(a0, a1, b0, b1)) return true;
    }
  }
  return false;
}

function minimumSegmentLength(points) {
  let minimum = Infinity;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    minimum = Math.min(minimum, Math.hypot(next[0] - current[0], next[1] - current[1]));
  }
  return minimum;
}

function isStarShapedFromCentroid(points) {
  const center = polygonCentroid(points);
  let fanArea = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    fanArea += Math.abs(
      (current[0] - center[0]) * (next[1] - center[1])
      - (current[1] - center[1]) * (next[0] - center[0]),
    ) / 2;
  }
  const area = Math.abs(polygonArea(points));
  return area > 1e-5 && fanArea <= area * 1.0005;
}

function outwardOffset(outer, distance, label, strict, warnings) {
  const result = offsetPolygon(outer, -distance);
  const points = ensureCCW(result.points);
  const invalid = (
    points.length !== outer.length
    || points.some((point) => point.some((value) => !Number.isFinite(value)))
    || hasSelfIntersections(points)
    || Math.abs(polygonArea(points)) <= Math.abs(polygonArea(outer)) + 1e-5
    || minimumSegmentLength(points) <= 1e-5
  );

  if (strict && (invalid || result.usedFallback)) {
    throw new Error(
      `El contorno SVG no admite el offset de ${label} (${distance.toFixed(2)} mm) sin autointersecciones o correcciones radiales. Simplifica las concavidades o desactiva el corte perimetral.`,
    );
  }
  if (invalid) {
    throw new Error(`No se pudo construir el contorno de ${label} sin cruces ni zonas degeneradas.`);
  }
  if (result.warning) warnings.push(`${label}: ${result.warning}`);
  return points;
}

export function createPerimeterContours(state, outer, dimensions, warnings = []) {
  const effective = deriveEdgeSystem(state);
  if (!effective.enabled) return null;
  const strict = state.shape.type === 'custom';
  if (strict && hasSelfIntersections(outer)) {
    throw new Error('El contorno SVG se autointersecta y no permite construir el corte perimetral de forma segura.');
  }
  if (strict && !isStarShapedFromCentroid(outer)) {
    throw new Error(
      'El contorno SVG no es estrellado respecto a su centro y no puede cerrarse de forma segura con el corte perimetral. Simplifica las concavidades o desactiva el mecanismo.',
    );
  }

  const rootDistance = effective.cutterRootThickness;
  const tipDistance = effective.cutterTipThickness;
  const wallInnerDistance = rootDistance + effective.lateralClearance;
  const wallOuterDistance = wallInnerDistance + effective.lowerWallThickness;
  const oldMoldMargin = Math.max(0, Number(state.molds.outerMargin) || 0) * dimensions.compensation;
  const bodyDistance = Math.max(oldMoldMargin, wallOuterDistance);
  const localWarnings = [];
  const cutterRootOuter = outwardOffset(outer, rootDistance, 'raíz de la cuchilla', strict, localWarnings);
  const cutterTipOuter = outwardOffset(outer, tipDistance, 'punta de la cuchilla', strict, localWarnings);
  const wallInner = outwardOffset(outer, wallInnerDistance, 'cara interior de la pared', strict, localWarnings);
  const wallOuter = outwardOffset(outer, wallOuterDistance, 'cara exterior de la pared', strict, localWarnings);
  const bodyOuter = Math.abs(bodyDistance - wallOuterDistance) <= 1e-6
    ? wallOuter.map((point) => point.slice())
    : outwardOffset(outer, bodyDistance, 'envolvente exterior del molde', strict, localWarnings);

  const nestedPairs = [
    [outer, cutterTipOuter],
    [cutterRootOuter, wallInner],
    [wallInner, wallOuter],
  ];
  if (rootDistance > tipDistance + 1e-6) {
    nestedPairs.push([cutterTipOuter, cutterRootOuter]);
  }
  if (bodyDistance > wallOuterDistance + 1e-6) {
    nestedPairs.push([wallOuter, bodyOuter]);
  }
  if (nestedPairs.some(([inner, outerContour]) => (
    contoursIntersect(inner, outerContour)
    || !pointInPolygon(inner[0], outerContour)
  ))) {
    throw new Error(
      strict
        ? 'Los offsets del corte perimetral se cruzan en una concavidad del SVG. Aumenta el tamaño, suaviza el contorno o desactiva el mecanismo.'
        : 'Los contornos de pared y cuchilla se cruzan; revisa espesores y holguras.',
    );
  }

  warnings.push(...localWarnings);
  return {
    nominal: outer,
    cutterRootOuter,
    cutterTipOuter,
    wallInner,
    wallOuter,
    bodyOuter,
    distances: {
      cutterRoot: rootDistance,
      cutterTip: tipDistance,
      wallInner: wallInnerDistance,
      wallOuter: wallOuterDistance,
      bodyOuter: bodyDistance,
    },
    effective,
  };
}

export function createDishContours(state, sampleCount) {
  const dimensions = deriveDimensions(state);
  const warnings = [];
  const moldMargin = Math.max(0, state.molds.outerMargin) * dimensions.compensation;
  const isCustom = state.shape.type === 'custom';
  let outer;
  let moldOuter;
  let curveEnd;
  let flat;

  if (state.shape.type === 'round') {
    outer = circleContour(dimensions.width, dimensions.depth, sampleCount);
    moldOuter = circleContour(
      dimensions.width + moldMargin * 2,
      dimensions.depth + moldMargin * 2,
      sampleCount,
    );
    curveEnd = circleContour(
      dimensions.width - dimensions.rim * 2,
      dimensions.depth - dimensions.rim * 2,
      sampleCount,
    );
    flat = circleContour(
      dimensions.width - (dimensions.rim + dimensions.curve) * 2,
      dimensions.depth - (dimensions.rim + dimensions.curve) * 2,
      sampleCount,
    );
  } else if (state.shape.type === 'quad') {
    const radius = Math.max(0, state.shape.quad.cornerRadius) * dimensions.compensation;
    const roundedAtInset = (inset) => roundedRectangleContour(
      dimensions.width - inset * 2,
      dimensions.depth - inset * 2,
      Math.max(0, radius - inset),
      sampleCount,
    );
    outer = roundedAtInset(0);
    moldOuter = roundedRectangleContour(
      dimensions.width + moldMargin * 2,
      dimensions.depth + moldMargin * 2,
      radius + moldMargin,
      sampleCount,
    );
    curveEnd = roundedAtInset(dimensions.rim);
    flat = roundedAtInset(dimensions.rim + dimensions.curve);
  } else {
    const source = state.shape.custom.polygon;
    if (!Array.isArray(source) || source.length < 3) {
      warnings.push('No hay SVG válido; se muestra un círculo provisional.');
      outer = circleContour(dimensions.width, dimensions.depth, sampleCount);
    } else {
      const normalized = resampleClosedContour(ensureCCW(source), sampleCount);
      outer = scaleContourToBox(normalized, dimensions.width, dimensions.depth, state.shape.custom.preserveAspect);
    }

    // Alineamos una sola vez antes de crear los offsets. offsetPolygon conserva
    // la correspondencia de vértices; remuestrear cada anillo por separado
    // puede desplazarla en concavidades y retorcer las tiras entre contornos.
    outer = alignContourAtPositiveX(resampleClosedContour(ensureCCW(outer), sampleCount));
    const moldOuterResult = moldMargin > 0 ? offsetPolygon(outer, -moldMargin) : { points: outer.map((point) => point.slice()) };
    moldOuter = ensureCCW(moldOuterResult.points);
    if (moldOuterResult.warning) warnings.push(`Margen exterior: ${moldOuterResult.warning}`);

    const curveEndResult = offsetPolygon(outer, dimensions.rim);
    curveEnd = ensureCCW(curveEndResult.points);
    if (curveEndResult.warning) warnings.push(`Ala exterior: ${curveEndResult.warning}`);

    const flatResult = offsetPolygon(curveEnd, dimensions.curve);
    flat = ensureCCW(flatResult.points);
    if (flatResult.warning) warnings.push(`Zona curva: ${flatResult.warning}`);
  }

  if (!isCustom) {
    outer = alignContourAtPositiveX(resampleClosedContour(ensureCCW(outer), sampleCount));
    moldOuter = alignContourAtPositiveX(resampleClosedContour(ensureCCW(moldOuter), sampleCount));
    curveEnd = alignContourAtPositiveX(resampleClosedContour(ensureCCW(curveEnd), sampleCount));
    flat = alignContourAtPositiveX(resampleClosedContour(ensureCCW(flat), sampleCount));
  }

  const outerArea = Math.abs(polygonArea(outer));
  const flatArea = Math.abs(polygonArea(flat));
  if (flatArea < 1 || flatArea >= outerArea) {
    throw new Error('Las zonas recta, curva y exterior no producen un contorno interior válido.');
  }

  const edgeSystem = createPerimeterContours(state, outer, dimensions, warnings);
  if (edgeSystem) moldOuter = edgeSystem.bodyOuter;

  return {
    outer,
    moldOuter,
    curveEnd,
    flat,
    dimensions,
    warnings,
    bounds: boundingBox2(moldOuter),
    edgeSystem,
  };
}

export function createKnobContour(knob, sampleCount) {
  const width = Math.max(2, Number(knob.width) || 2);
  const depth = Math.max(2, Number(knob.depth) || width);
  if (knob.shape === 'round') return alignContourAtPositiveX(circleContour(width, depth, sampleCount));
  return alignContourAtPositiveX(roundedRectangleContour(width, depth, Math.max(0, knob.cornerRadius || 0), sampleCount));
}

export function createRoundedRectContour(width, depth, radius, sampleCount) {
  return alignContourAtPositiveX(roundedRectangleContour(Math.max(0.5, width), Math.max(0.5, depth), Math.max(0, radius), sampleCount));
}
