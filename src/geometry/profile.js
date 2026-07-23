import { clamp } from '../math.js';

export function smoothstep01(value) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

export function curveEase(value, type = 'cosine', power = 2) {
  const t = clamp(value, 0, 1);
  switch (type) {
    case 'linear': return t;
    case 'smoothstep': return smoothstep01(t);
    case 'power': {
      const p = Math.max(0.1, Number(power) || 2);
      const a = t ** p;
      const b = (1 - t) ** p;
      return a / Math.max(a + b, 1e-9);
    }
    case 'cosine':
    default: return (1 - Math.cos(Math.PI * t)) / 2;
  }
}

export function localClayThickness(state, distanceFromOuter) {
  const nominal = Math.max(0.05, state.profile.clayThickness);
  const tip = clamp(state.profile.edgeTipThickness, 0.05, nominal);
  const width = Math.max(0, state.profile.edgeRoundWidth);
  if (width <= 1e-6 || distanceFromOuter >= width) return nominal;
  return tip + (nominal - tip) * smoothstep01(distanceFromOuter / width);
}

export function dishMidPlaneZ(state, curveParameter) {
  const rise = Math.max(0, state.profile.rise);
  return rise * curveEase(curveParameter, state.profile.curveType, state.profile.curvePower)
    + state.profile.clayThickness / 2;
}

export function plateSurfaceZ(state, curveParameter, distanceFromOuter, side = 'bottom') {
  const thickness = localClayThickness(state, distanceFromOuter);
  const mid = dishMidPlaneZ(state, curveParameter);
  return side === 'top' ? mid + thickness / 2 : mid - thickness / 2;
}
