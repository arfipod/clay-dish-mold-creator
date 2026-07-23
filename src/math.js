const EPS = 1e-8;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

export function polygonArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area / 2;
}

export function polygonCentroid(points) {
  const signedArea = polygonArea(points);
  if (Math.abs(signedArea) < EPS) {
    const sum = points.reduce((acc, point) => [acc[0] + point[0], acc[1] + point[1]], [0, 0]);
    return [sum[0] / Math.max(points.length, 1), sum[1] / Math.max(points.length, 1)];
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const cross = a[0] * b[1] - b[0] * a[1];
    cx += (a[0] + b[0]) * cross;
    cy += (a[1] + b[1]) * cross;
  }
  const factor = 1 / (6 * signedArea);
  return [cx * factor, cy * factor];
}

export function boundingBox2(points) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    depth: maxY - minY,
    center: [(minX + maxX) / 2, (minY + maxY) / 2],
  };
}

export function removeClosingDuplicate(points) {
  if (points.length < 2) return points.slice();
  const first = points[0];
  const last = points[points.length - 1];
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) < EPS) return points.slice(0, -1);
  return points.slice();
}

export function ensureCCW(points) {
  const clean = removeClosingDuplicate(points);
  return polygonArea(clean) < 0 ? clean.reverse() : clean;
}

export function resampleClosedContour(input, count) {
  const points = removeClosingDuplicate(input);
  if (points.length < 3) throw new Error('El contorno necesita al menos tres puntos.');
  const samples = Math.max(3, Math.floor(count));
  const lengths = [];
  let perimeter = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    lengths.push(length);
    perimeter += length;
  }
  if (perimeter < EPS) throw new Error('El contorno tiene perímetro nulo.');

  const result = [];
  let edge = 0;
  let edgeStart = 0;
  for (let sample = 0; sample < samples; sample += 1) {
    const target = (sample / samples) * perimeter;
    while (edge < lengths.length - 1 && edgeStart + lengths[edge] < target) {
      edgeStart += lengths[edge];
      edge += 1;
    }
    const a = points[edge];
    const b = points[(edge + 1) % points.length];
    const t = clamp((target - edgeStart) / Math.max(lengths[edge], EPS), 0, 1);
    result.push(lerp2(a, b, t));
  }
  return ensureCCW(result);
}

function cross2(a, b) {
  return a[0] * b[1] - a[1] * b[0];
}

function sub2(a, b) {
  return [a[0] - b[0], a[1] - b[1]];
}

function add2(a, b) {
  return [a[0] + b[0], a[1] + b[1]];
}

function scale2(a, scalar) {
  return [a[0] * scalar, a[1] * scalar];
}

function normalize2(vector) {
  const length = Math.hypot(vector[0], vector[1]);
  return length < EPS ? [0, 0] : [vector[0] / length, vector[1] / length];
}

function lineIntersection(pointA, directionA, pointB, directionB) {
  const denominator = cross2(directionA, directionB);
  if (Math.abs(denominator) < EPS) return null;
  const delta = sub2(pointB, pointA);
  const t = cross2(delta, directionB) / denominator;
  return add2(pointA, scale2(directionA, t));
}

export function radialOffsetFallback(points, distance) {
  const center = polygonCentroid(points);
  return points.map((point) => {
    const vector = sub2(point, center);
    const radius = Math.hypot(vector[0], vector[1]);
    if (radius < EPS) return point.slice();
    const nextRadius = Math.max(0.05, radius - distance);
    return add2(center, scale2(vector, nextRadius / radius));
  });
}

function orientation(a, b, c) {
  const value = (b[1] - a[1]) * (c[0] - b[0]) - (b[0] - a[0]) * (c[1] - b[1]);
  if (Math.abs(value) < EPS) return 0;
  return value > 0 ? 1 : 2;
}

function onSegment(a, b, c) {
  return (
    b[0] <= Math.max(a[0], c[0]) + EPS
    && b[0] + EPS >= Math.min(a[0], c[0])
    && b[1] <= Math.max(a[1], c[1]) + EPS
    && b[1] + EPS >= Math.min(a[1], c[1])
  );
}

export function segmentsIntersect(a, b, c, d) {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(a, c, b)) return true;
  if (o2 === 0 && onSegment(a, d, b)) return true;
  if (o3 === 0 && onSegment(c, a, d)) return true;
  if (o4 === 0 && onSegment(c, b, d)) return true;
  return false;
}

export function hasSelfIntersections(points) {
  const count = points.length;
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    for (let j = i + 1; j < count; j += 1) {
      if (Math.abs(i - j) <= 1 || (i === 0 && j === count - 1)) continue;
      const c = points[j];
      const d = points[(j + 1) % count];
      if (segmentsIntersect(a, b, c, d)) return true;
    }
  }
  return false;
}

export function offsetPolygon(pointsInput, distance, miterLimit = 8) {
  const points = ensureCCW(pointsInput);
  const result = [];
  let usedFallback = false;
  for (let i = 0; i < points.length; i += 1) {
    const previous = points[(i - 1 + points.length) % points.length];
    const current = points[i];
    const next = points[(i + 1) % points.length];
    const incoming = normalize2(sub2(current, previous));
    const outgoing = normalize2(sub2(next, current));
    const normalIncoming = [-incoming[1], incoming[0]];
    const normalOutgoing = [-outgoing[1], outgoing[0]];
    const lineA = add2(current, scale2(normalIncoming, distance));
    const lineB = add2(current, scale2(normalOutgoing, distance));
    let intersection = lineIntersection(lineA, incoming, lineB, outgoing);
    const maxMiter = Math.max(Math.abs(distance) * miterLimit, 0.5);
    if (!intersection && incoming[0] * outgoing[0] + incoming[1] * outgoing[1] > 0.9999) {
      // Tramos rectos densamente muestreados: las paralelas coinciden y el
      // desplazamiento por la normal es la solución exacta, no un fallo.
      intersection = add2(current, scale2(normalIncoming, distance));
    }
    if (!intersection || Math.hypot(intersection[0] - current[0], intersection[1] - current[1]) > maxMiter) {
      const bisector = normalize2(add2(normalIncoming, normalOutgoing));
      const divisor = Math.max(Math.abs(bisector[0] * normalIncoming[0] + bisector[1] * normalIncoming[1]), 0.2);
      intersection = add2(current, scale2(bisector, distance / divisor));
      usedFallback = true;
    }
    result.push(intersection);
  }
  if (Math.abs(polygonArea(result)) < EPS || hasSelfIntersections(result)) {
    return {
      points: ensureCCW(radialOffsetFallback(points, distance)),
      usedFallback: true,
      warning: 'Se aplicó un offset radial de seguridad para evitar autointersecciones.',
    };
  }
  return {
    points: ensureCCW(result),
    usedFallback,
    warning: usedFallback ? 'Algunos vértices alcanzaron el límite de inglete.' : null,
  };
}

function pointInTriangle(point, a, b, c) {
  const v0 = sub2(c, a);
  const v1 = sub2(b, a);
  const v2 = sub2(point, a);
  const dot00 = v0[0] * v0[0] + v0[1] * v0[1];
  const dot01 = v0[0] * v1[0] + v0[1] * v1[1];
  const dot02 = v0[0] * v2[0] + v0[1] * v2[1];
  const dot11 = v1[0] * v1[0] + v1[1] * v1[1];
  const dot12 = v1[0] * v2[0] + v1[1] * v2[1];
  const denominator = dot00 * dot11 - dot01 * dot01;
  if (Math.abs(denominator) < EPS) return false;
  const inverse = 1 / denominator;
  const u = (dot11 * dot02 - dot01 * dot12) * inverse;
  const v = (dot00 * dot12 - dot01 * dot02) * inverse;
  return u > EPS && v > EPS && u + v < 1 - EPS;
}

export function triangulateSimplePolygon(pointsInput) {
  const points = ensureCCW(pointsInput);
  const available = Array.from({ length: points.length }, (_, index) => index);
  const triangles = [];
  let guard = 0;
  while (available.length > 3 && guard < points.length * points.length * 2) {
    let earFound = false;
    for (let cursor = 0; cursor < available.length; cursor += 1) {
      const prevIndex = available[(cursor - 1 + available.length) % available.length];
      const currentIndex = available[cursor];
      const nextIndex = available[(cursor + 1) % available.length];
      const prev = points[prevIndex];
      const current = points[currentIndex];
      const next = points[nextIndex];
      const turn = cross2(sub2(current, prev), sub2(next, current));
      if (turn <= EPS) continue;
      let contains = false;
      for (const candidateIndex of available) {
        if (candidateIndex === prevIndex || candidateIndex === currentIndex || candidateIndex === nextIndex) continue;
        if (pointInTriangle(points[candidateIndex], prev, current, next)) {
          contains = true;
          break;
        }
      }
      if (contains) continue;
      triangles.push([prevIndex, currentIndex, nextIndex]);
      available.splice(cursor, 1);
      earFound = true;
      break;
    }
    if (!earFound) {
      let leastCursor = 0;
      let leastTurn = Infinity;
      for (let cursor = 0; cursor < available.length; cursor += 1) {
        const prev = points[available[(cursor - 1 + available.length) % available.length]];
        const current = points[available[cursor]];
        const next = points[available[(cursor + 1) % available.length]];
        const turn = Math.abs(cross2(sub2(current, prev), sub2(next, current)));
        if (turn < leastTurn) {
          leastTurn = turn;
          leastCursor = cursor;
        }
      }
      available.splice(leastCursor, 1);
    }
    guard += 1;
  }
  if (available.length === 3) triangles.push([available[0], available[1], available[2]]);
  if (triangles.length === 0) {
    for (let i = 1; i < points.length - 1; i += 1) triangles.push([0, i, i + 1]);
  }
  return triangles;
}

export function interpolateContours(a, b, t) {
  if (a.length !== b.length) throw new Error('Los contornos deben tener el mismo muestreo.');
  return a.map((point, index) => lerp2(point, b[index], t));
}

export function scaleContourToBox(pointsInput, width, depth, preserveAspect = false) {
  const points = ensureCCW(pointsInput);
  const bounds = boundingBox2(points);
  const sourceWidth = Math.max(bounds.width, EPS);
  const sourceDepth = Math.max(bounds.depth, EPS);
  const sx = preserveAspect ? Math.min(width / sourceWidth, depth / sourceDepth) : width / sourceWidth;
  const sy = preserveAspect ? sx : depth / sourceDepth;
  return points.map(([x, y]) => [(x - bounds.center[0]) * sx, (y - bounds.center[1]) * sy]);
}

export function roundedRectangleContour(width, depth, radius, samples = 128) {
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const r = clamp(radius, 0, Math.max(0, Math.min(halfWidth, halfDepth) - 0.001));
  if (r < EPS) {
    return resampleClosedContour([
      [halfWidth, halfDepth],
      [-halfWidth, halfDepth],
      [-halfWidth, -halfDepth],
      [halfWidth, -halfDepth],
    ], samples);
  }
  const rough = [];
  const segmentsPerCorner = Math.max(4, Math.ceil(samples / 4));
  const centers = [
    [halfWidth - r, halfDepth - r, 0],
    [-halfWidth + r, halfDepth - r, Math.PI / 2],
    [-halfWidth + r, -halfDepth + r, Math.PI],
    [halfWidth - r, -halfDepth + r, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, start] of centers) {
    for (let i = 0; i < segmentsPerCorner; i += 1) {
      const angle = start + (i / segmentsPerCorner) * (Math.PI / 2);
      rough.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
    }
  }
  return resampleClosedContour(rough, samples);
}

export function circleContour(width, depth = width, samples = 128) {
  const points = [];
  const rx = width / 2;
  const ry = depth / 2;
  for (let i = 0; i < samples; i += 1) {
    const angle = (i / samples) * Math.PI * 2;
    points.push([Math.cos(angle) * rx, Math.sin(angle) * ry]);
  }
  return points;
}

export function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersects = ((yi > point[1]) !== (yj > point[1]))
      && point[0] < ((xj - xi) * (point[1] - yi)) / Math.max(yj - yi, EPS) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}
