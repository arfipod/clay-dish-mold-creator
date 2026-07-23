import {
  boundingBox2,
  circleContour,
  ensureCCW,
  offsetPolygon,
  polygonArea,
  resampleClosedContour,
  roundedRectangleContour,
  scaleContourToBox,
} from '../math.js';
import { deriveDimensions } from '../state.js';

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

export function createDishContours(state, sampleCount) {
  const dimensions = deriveDimensions(state);
  const warnings = [];
  const moldMargin = Math.max(0, state.molds.outerMargin) * dimensions.compensation;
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

    outer = resampleClosedContour(ensureCCW(outer), sampleCount);
    const moldOuterResult = moldMargin > 0 ? offsetPolygon(outer, -moldMargin) : { points: outer.map((point) => point.slice()) };
    moldOuter = resampleClosedContour(moldOuterResult.points, sampleCount);
    if (moldOuterResult.warning) warnings.push(`Margen exterior: ${moldOuterResult.warning}`);

    const curveEndResult = offsetPolygon(outer, dimensions.rim);
    curveEnd = resampleClosedContour(curveEndResult.points, sampleCount);
    if (curveEndResult.warning) warnings.push(`Ala exterior: ${curveEndResult.warning}`);

    const flatResult = offsetPolygon(curveEnd, dimensions.curve);
    flat = resampleClosedContour(flatResult.points, sampleCount);
    if (flatResult.warning) warnings.push(`Zona curva: ${flatResult.warning}`);
  }

  outer = alignContourAtPositiveX(resampleClosedContour(ensureCCW(outer), sampleCount));
  moldOuter = alignContourAtPositiveX(resampleClosedContour(ensureCCW(moldOuter), sampleCount));
  curveEnd = alignContourAtPositiveX(resampleClosedContour(ensureCCW(curveEnd), sampleCount));
  flat = alignContourAtPositiveX(resampleClosedContour(ensureCCW(flat), sampleCount));

  const outerArea = Math.abs(polygonArea(outer));
  const flatArea = Math.abs(polygonArea(flat));
  if (flatArea < 1 || flatArea >= outerArea) {
    throw new Error('Las zonas recta, curva y exterior no producen un contorno interior válido.');
  }

  return {
    outer,
    moldOuter,
    curveEnd,
    flat,
    dimensions,
    warnings,
    bounds: boundingBox2(moldOuter),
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
