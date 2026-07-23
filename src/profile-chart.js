import { deriveDimensions } from './state.js';
import { plateSurfaceZ } from './geometry/profile.js';

export function drawProfileChart(canvas, state) {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(280, rect.width || 360);
  const height = Math.max(150, rect.height || 180);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const dims = deriveDimensions(state);
  const outer = Math.min(dims.width, dims.depth) / 2;
  const curve = dims.curve;
  const rim = dims.rim;
  const flat = Math.max(0.1, outer - curve - rim);
  const topMax = state.profile.rise + state.profile.clayThickness + state.molds.upperRoof + 2;
  const bottomMin = -state.molds.lowerBase - 1;
  const padX = 26;
  const padY = 18;
  const mapX = (x) => padX + ((x + outer) / (2 * outer)) * (width - padX * 2);
  const mapZ = (z) => height - padY - ((z - bottomMin) / (topMax - bottomMin)) * (height - padY * 2);

  ctx.fillStyle = '#f4f5f1';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#d6dbd2';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const y = padY + (i / 4) * (height - padY * 2);
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();
  }

  const samples = 180;
  const bottomPoints = [];
  const topPoints = [];
  for (let index = 0; index <= samples; index += 1) {
    const x = -outer + (index / samples) * outer * 2;
    const radius = Math.abs(x);
    const curveParameter = radius <= flat ? 0 : radius >= flat + curve ? 1 : (radius - flat) / curve;
    const distance = Math.max(0, outer - radius);
    bottomPoints.push([mapX(x), mapZ(plateSurfaceZ(state, curveParameter, distance, 'bottom'))]);
    topPoints.push([mapX(x), mapZ(plateSurfaceZ(state, curveParameter, distance, 'top'))]);
  }

  ctx.beginPath();
  bottomPoints.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  [...topPoints].reverse().forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fillStyle = 'rgba(182,109,67,0.36)';
  ctx.fill();

  ctx.strokeStyle = '#8b4e2d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  bottomPoints.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
  ctx.strokeStyle = '#b66d43';
  ctx.beginPath();
  topPoints.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();

  ctx.strokeStyle = '#87938a';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  for (const x of [-flat, flat, -(flat + curve), flat + curve]) {
    ctx.beginPath();
    ctx.moveTo(mapX(x), padY);
    ctx.lineTo(mapX(x), height - padY);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.fillStyle = '#364038';
  ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`recta central ${(Math.max(0, flat) * 2).toFixed(1)} mm`, width / 2, height - 4);
  ctx.textAlign = 'left';
  ctx.fillText(`curva ${curve.toFixed(1)} · ala ${rim.toFixed(1)} · subida ${state.profile.rise.toFixed(1)} mm`, 8, 13);
}
