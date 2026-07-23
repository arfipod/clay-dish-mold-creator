import { deriveDimensions, deriveEdgeSystem } from './state.js';
import { plateSurfaceZ } from './geometry/profile.js';

const COLORS = {
  background: '#f4f5f1',
  grid: '#d6dbd2',
  text: '#364038',
  muted: '#69736c',
  lowerFill: '#d6d3cb',
  lowerStroke: '#777d78',
  upperFill: '#b9cbd0',
  upperStroke: '#607f87',
  clayFill: 'rgba(182,109,67,0.38)',
  clayStroke: '#9b5633',
  clearance: 'rgba(232,177,58,0.26)',
  dimension: '#a06d0a',
  stop: '#c75031',
  nominal: '#8b4e2d',
};

function finite(value, fallback = 0) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function mm(value) {
  return `${finite(value).toFixed(2).replace('.', ',')} mm`;
}

function tracePolygon(ctx, points) {
  if (!points.length) return;
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function fillAndStrokePolygon(ctx, points, fillStyle, strokeStyle, lineWidth = 1) {
  tracePolygon(ctx, points);
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawGrid(ctx, bounds, rows = 4) {
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let index = 1; index < rows; index += 1) {
    const y = bounds.top + (index / rows) * (bounds.bottom - bounds.top);
    ctx.beginPath();
    ctx.moveTo(bounds.left, y);
    ctx.lineTo(bounds.right, y);
    ctx.stroke();
  }
}

function drawLabel(ctx, text, x, y, options = {}) {
  const {
    align = 'center',
    color = COLORS.text,
    background = 'rgba(244,245,241,0.92)',
    font = '9px ui-sans-serif, system-ui, sans-serif',
    padding = 2,
  } = options;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const metrics = ctx.measureText(text);
  const width = metrics.width + padding * 2;
  const left = align === 'left' ? x - padding : align === 'right' ? x - width + padding : x - width / 2;
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(left, y - 6, width, 12);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawHorizontalDimension(ctx, x1, x2, y, label, labelY = y - 8) {
  if (!Number.isFinite(x1) || !Number.isFinite(x2) || Math.abs(x2 - x1) < 0.5) return;
  ctx.save();
  ctx.strokeStyle = COLORS.dimension;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.moveTo(x1, y - 3);
  ctx.lineTo(x1, y + 3);
  ctx.moveTo(x2, y - 3);
  ctx.lineTo(x2, y + 3);
  ctx.stroke();
  ctx.restore();
  drawLabel(ctx, label, (x1 + x2) / 2, labelY, { color: COLORS.dimension });
}

function drawVerticalDimension(ctx, x, y1, y2, label, labelX = x + 5) {
  if (!Number.isFinite(y1) || !Number.isFinite(y2) || Math.abs(y2 - y1) < 0.5) return;
  ctx.save();
  ctx.strokeStyle = COLORS.dimension;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x, y2);
  ctx.moveTo(x - 3, y1);
  ctx.lineTo(x + 3, y1);
  ctx.moveTo(x - 3, y2);
  ctx.lineTo(x + 3, y2);
  ctx.stroke();
  ctx.restore();
  drawLabel(ctx, label, labelX, (y1 + y2) / 2, {
    align: 'left',
    color: COLORS.dimension,
  });
}

function contourCenter(points) {
  if (!Array.isArray(points) || !points.length) return [0, 0];
  const sum = points.reduce(
    (result, point) => [result[0] + finite(point?.[0]), result[1] + finite(point?.[1])],
    [0, 0],
  );
  return [sum[0] / points.length, sum[1] / points.length];
}

function representativeOffsets(edgeSystem, effective, state, dimensions) {
  const root = Math.max(0, finite(effective.cutterRootThickness));
  const tip = Math.max(0, finite(effective.cutterTipThickness));
  const wallInner = root + Math.max(0, finite(effective.lateralClearance));
  const wallOuter = wallInner + Math.max(0, finite(effective.lowerWallThickness));
  const defaultBody = Math.max(
    wallOuter,
    Math.max(0, finite(state.molds?.outerMargin)) * dimensions.compensation,
  );
  const fallback = { root, tip, wallInner, wallOuter, body: defaultBody };
  const contours = edgeSystem?.contours;
  const nominal = contours?.nominal;
  if (!Array.isArray(nominal) || nominal.length < 3) return fallback;

  const center = contourCenter(nominal);
  let sectionIndex = 0;
  let bestScore = Infinity;
  nominal.forEach((point, index) => {
    const dx = finite(point?.[0]) - center[0];
    const dy = finite(point?.[1]) - center[1];
    const score = (dx <= 0 ? Math.PI * 2 : 0) + Math.abs(Math.atan2(dy, dx));
    if (score < bestScore) {
      bestScore = score;
      sectionIndex = index;
    }
  });

  const origin = nominal[sectionIndex];
  const radialX = finite(origin?.[0]) - center[0];
  const radialY = finite(origin?.[1]) - center[1];
  const length = Math.hypot(radialX, radialY);
  if (length < 1e-8) return fallback;
  const direction = [radialX / length, radialY / length];
  const projectedOffset = (points, fallbackValue) => {
    const point = points?.[sectionIndex];
    if (!Array.isArray(point)) return fallbackValue;
    const projection = (finite(point[0]) - finite(origin[0])) * direction[0]
      + (finite(point[1]) - finite(origin[1])) * direction[1];
    return Number.isFinite(projection) && projection >= -1e-5 ? Math.max(0, projection) : fallbackValue;
  };

  return {
    root: projectedOffset(contours.cutterRootOuter, root),
    tip: projectedOffset(contours.cutterTipOuter, tip),
    wallInner: projectedOffset(contours.wallInner, wallInner),
    wallOuter: projectedOffset(contours.wallOuter, wallOuter),
    body: projectedOffset(contours.bodyOuter, defaultBody),
  };
}

function createProfileGeometry(state, edgeSystem) {
  const dimensions = deriveDimensions(state);
  const explicitEdge = edgeSystem !== null && edgeSystem !== undefined;
  const fallback = edgeSystem?.effective ? null : deriveEdgeSystem(state);
  const enabled = explicitEdge ? Boolean(edgeSystem.enabled) : Boolean(fallback?.enabled);
  const effective = edgeSystem?.effective ?? fallback;
  const lowerBase = Math.max(0, finite(state.molds?.lowerBase));
  const upperRoof = Math.max(0, finite(state.molds?.upperRoof));
  const outer = Math.max(0.5, dimensions.width / 2);
  const curve = Math.max(0, dimensions.curve);
  const rim = Math.max(0, dimensions.rim);
  const flat = Math.max(0.1, outer - curve - rim);
  const lowerEdgeZ = enabled
    ? finite(effective.lowerSurfaceZ)
    : lowerBase + plateSurfaceZ(state, 1, 0, 'bottom');
  const upperEdgeZ = enabled
    ? finite(effective.upperSurfaceZ)
    : lowerBase + plateSurfaceZ(state, 1, 0, 'top');
  const upperTopZ = enabled
    ? finite(effective.upperTopZ)
    : lowerBase + Math.max(0, finite(state.profile?.rise))
      + Math.max(0.05, finite(state.profile?.clayThickness, 0.05)) + upperRoof;
  const offsets = enabled
    ? representativeOffsets(edgeSystem, effective, state, dimensions)
    : {
      root: 0,
      tip: 0,
      wallInner: 0,
      wallOuter: 0,
      body: Math.max(0, finite(state.molds?.outerMargin)) * dimensions.compensation,
    };

  const samples = 160;
  const bottom = [];
  const top = [];
  for (let index = 0; index <= samples; index += 1) {
    const x = -outer + (index / samples) * outer * 2;
    const radius = Math.abs(x);
    const curveParameter = radius <= flat
      ? 0
      : radius >= flat + curve
        ? 1
        : (radius - flat) / Math.max(curve, 1e-8);
    const distance = Math.max(0, outer - radius);
    bottom.push([x, lowerBase + plateSurfaceZ(state, curveParameter, distance, 'bottom')]);
    top.push([x, lowerBase + plateSurfaceZ(state, curveParameter, distance, 'top')]);
  }

  return {
    dimensions,
    enabled,
    effective,
    offsets,
    lowerBase,
    upperRoof,
    outer,
    curve,
    rim,
    flat,
    lowerEdgeZ,
    upperEdgeZ,
    upperTopZ,
    bottom,
    top,
  };
}

function drawOverview(ctx, panel, geometry, compact) {
  const bodyRadius = geometry.outer + Math.max(0, geometry.offsets.body);
  const horizontalMargin = Math.max(1.5, bodyRadius * 0.025);
  const xLimit = bodyRadius + horizontalMargin;
  const zMax = Math.max(geometry.upperTopZ + 1, 2);
  const plot = {
    left: panel.x + 5,
    right: panel.x + panel.width - 5,
    top: panel.y + 13,
    bottom: panel.y + panel.height - 13,
  };
  const mapX = (x) => plot.left + ((x + xLimit) / (xLimit * 2)) * (plot.right - plot.left);
  const mapZ = (z) => plot.bottom - (z / zMax) * (plot.bottom - plot.top);
  const mapped = (points) => points.map(([x, z]) => [mapX(x), mapZ(z)]);
  const bottom = geometry.bottom;
  const top = geometry.top;

  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
  ctx.strokeStyle = COLORS.grid;
  ctx.strokeRect(panel.x + 0.5, panel.y + 0.5, panel.width - 1, panel.height - 1);
  drawGrid(ctx, plot);

  let lowerPolygon;
  let upperPolygon;
  if (geometry.enabled) {
    const wallInner = geometry.outer + geometry.offsets.wallInner;
    const wallOuter = geometry.outer + geometry.offsets.wallOuter;
    const rootOuter = geometry.outer + geometry.offsets.root;
    const tipOuter = geometry.outer + geometry.offsets.tip;
    const contactZ = finite(geometry.effective.contactZ);
    const cutterTipZ = finite(geometry.effective.cutterTipZ);
    const bevelTopZ = cutterTipZ + Math.max(0, finite(geometry.effective.cutterBevelHeight));

    lowerPolygon = [
      ...bottom,
      [wallInner, geometry.lowerEdgeZ],
      [wallInner, contactZ],
      [wallOuter, contactZ],
      [wallOuter, geometry.lowerEdgeZ],
      [bodyRadius, geometry.lowerEdgeZ],
      [bodyRadius, 0],
      [-bodyRadius, 0],
      [-bodyRadius, geometry.lowerEdgeZ],
      [-wallOuter, geometry.lowerEdgeZ],
      [-wallOuter, contactZ],
      [-wallInner, contactZ],
      [-wallInner, geometry.lowerEdgeZ],
    ];
    upperPolygon = [
      ...top,
      [geometry.outer, cutterTipZ],
      [tipOuter, cutterTipZ],
      [rootOuter, bevelTopZ],
      [rootOuter, contactZ],
      [bodyRadius, contactZ],
      [bodyRadius, geometry.upperTopZ],
      [-bodyRadius, geometry.upperTopZ],
      [-bodyRadius, contactZ],
      [-rootOuter, contactZ],
      [-rootOuter, bevelTopZ],
      [-tipOuter, cutterTipZ],
      [-geometry.outer, cutterTipZ],
    ];
  } else {
    lowerPolygon = [
      [-bodyRadius, 0],
      [bodyRadius, 0],
      [bodyRadius, geometry.lowerEdgeZ],
      [geometry.outer, geometry.lowerEdgeZ],
      ...bottom.slice().reverse(),
      [-bodyRadius, geometry.lowerEdgeZ],
    ];
    upperPolygon = [
      [-bodyRadius, geometry.upperTopZ],
      [-bodyRadius, geometry.upperEdgeZ],
      [-geometry.outer, geometry.upperEdgeZ],
      ...top,
      [bodyRadius, geometry.upperEdgeZ],
      [bodyRadius, geometry.upperTopZ],
    ];
  }

  fillAndStrokePolygon(ctx, mapped(lowerPolygon), COLORS.lowerFill, COLORS.lowerStroke, 1.2);
  fillAndStrokePolygon(ctx, mapped(upperPolygon), COLORS.upperFill, COLORS.upperStroke, 1.2);
  fillAndStrokePolygon(
    ctx,
    mapped([...bottom, ...top.slice().reverse()]),
    COLORS.clayFill,
    COLORS.clayStroke,
    1.2,
  );

  ctx.save();
  ctx.strokeStyle = COLORS.nominal;
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1;
  for (const x of [-geometry.outer, geometry.outer]) {
    ctx.beginPath();
    ctx.moveTo(mapX(x), plot.top);
    ctx.lineTo(mapX(x), plot.bottom);
    ctx.stroke();
  }
  ctx.restore();

  const legendY = panel.y + panel.height - 6;
  const legend = compact
    ? [['Inferior', COLORS.lowerFill], ['Arcilla', '#b66d43'], ['Superior', COLORS.upperFill]]
    : [['Molde inferior', COLORS.lowerFill], ['Arcilla', '#b66d43'], ['Molde superior', COLORS.upperFill]];
  const itemWidth = panel.width / legend.length;
  legend.forEach(([label, color], index) => {
    const x = panel.x + itemWidth * index + 5;
    ctx.fillStyle = color;
    ctx.fillRect(x, legendY - 4, 7, 7);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `${compact ? 8 : 9}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 10, legendY);
  });
}

function drawEdgeDetail(ctx, panel, geometry) {
  const effective = geometry.effective;
  const offsets = geometry.offsets;
  const wallHeight = Math.max(0.05, finite(effective.wallHeight));
  const nominalGap = Math.max(0.05, finite(effective.nominalEdgeGap));
  const tipZ = finite(effective.cutterTipZ) - finite(effective.lowerSurfaceZ);
  const bevelTopZ = tipZ + Math.max(0, finite(effective.cutterBevelHeight));
  const root = Math.max(offsets.root, offsets.tip);
  const tip = Math.max(0, Math.min(offsets.tip, root));
  const wallInner = Math.max(root, offsets.wallInner);
  const wallOuter = Math.max(wallInner, offsets.wallOuter);
  const body = Math.max(wallOuter, offsets.body);
  const xMin = -Math.max(0.55, body * 0.1);
  const xMax = body + Math.max(0.45, body * 0.08);
  const zMin = -Math.max(0.35, wallHeight * 0.07);
  const zMax = Math.max(wallHeight, nominalGap) + Math.max(0.5, wallHeight * 0.1);
  const plot = {
    left: panel.x + 7,
    right: panel.x + panel.width - 7,
    top: panel.y + 16,
    bottom: panel.y + panel.height - 8,
  };
  const mapX = (x) => plot.left + ((x - xMin) / (xMax - xMin)) * (plot.right - plot.left);
  const mapZ = (z) => plot.bottom - ((z - zMin) / (zMax - zMin)) * (plot.bottom - plot.top);
  const mapped = (points) => points.map(([x, z]) => [mapX(x), mapZ(z)]);

  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
  ctx.strokeStyle = COLORS.grid;
  ctx.strokeRect(panel.x + 0.5, panel.y + 0.5, panel.width - 1, panel.height - 1);
  ctx.fillStyle = COLORS.text;
  ctx.font = `${panel.width < 160 ? 8 : 9}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Detalle ampliado del borde', panel.x + 4, panel.y + 8);

  const lowerPolygon = [
    [xMin, zMin],
    [body, zMin],
    [body, 0],
    [wallOuter, 0],
    [wallOuter, wallHeight],
    [wallInner, wallHeight],
    [wallInner, 0],
    [xMin, 0],
  ];
  const upperPolygon = [
    [xMin, zMax],
    [body, zMax],
    [body, wallHeight],
    [root, wallHeight],
    [root, bevelTopZ],
    [tip, tipZ],
    [0, tipZ],
    [0, nominalGap],
    [xMin, nominalGap],
  ];
  const clayPolygon = [
    [xMin, 0],
    [0, 0],
    [0, nominalGap],
    [xMin, nominalGap],
  ];

  fillAndStrokePolygon(ctx, mapped(lowerPolygon), COLORS.lowerFill, COLORS.lowerStroke, 1.2);
  fillAndStrokePolygon(ctx, mapped(upperPolygon), COLORS.upperFill, COLORS.upperStroke, 1.2);
  fillAndStrokePolygon(ctx, mapped(clayPolygon), COLORS.clayFill, COLORS.clayStroke, 1.1);

  const clearanceBottom = Math.min(wallHeight, Math.max(0, bevelTopZ));
  if (wallInner > root + 1e-6 && wallHeight > clearanceBottom) {
    ctx.fillStyle = COLORS.clearance;
    ctx.fillRect(
      mapX(root),
      mapZ(wallHeight),
      mapX(wallInner) - mapX(root),
      mapZ(clearanceBottom) - mapZ(wallHeight),
    );
  }

  ctx.save();
  ctx.strokeStyle = COLORS.nominal;
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(mapX(0), plot.top);
  ctx.lineTo(mapX(0), plot.bottom);
  ctx.stroke();
  ctx.restore();
  drawLabel(ctx, 'línea nominal de corte', mapX(0) + 3, plot.top + 8, {
    align: 'left',
    color: COLORS.nominal,
    font: '8px ui-sans-serif, system-ui, sans-serif',
  });

  ctx.save();
  ctx.strokeStyle = COLORS.stop;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mapX(wallInner), mapZ(wallHeight));
  ctx.lineTo(mapX(wallOuter), mapZ(wallHeight));
  ctx.stroke();
  ctx.restore();
  drawLabel(ctx, 'tope pared–hombro', mapX((wallInner + wallOuter) / 2), mapZ(wallHeight) - 8, {
    color: COLORS.stop,
    font: '8px ui-sans-serif, system-ui, sans-serif',
  });

  const lateralY = mapZ(Math.max(clearanceBottom, wallHeight * 0.56));
  drawHorizontalDimension(
    ctx,
    mapX(root),
    mapX(wallInner),
    lateralY,
    `holgura ${mm(effective.lateralClearance)}`,
    lateralY + 9,
  );

  const tipDimensionY = Math.min(plot.bottom - 4, mapZ(tipZ) + 8);
  drawHorizontalDimension(
    ctx,
    mapX(0),
    mapX(tip),
    tipDimensionY,
    `punta ${mm(effective.cutterTipThickness)}`,
    tipDimensionY + 8,
  );

  const bottomClearanceX = Math.min(mapX(wallInner) - 4, mapX(Math.max(tip, root) + 0.16));
  drawVerticalDimension(
    ctx,
    bottomClearanceX,
    mapZ(0),
    mapZ(tipZ),
    `sep. inferior ${mm(effective.actualBottomClearance)}`,
    Math.min(panel.x + panel.width - 88, bottomClearanceX + 5),
  );

  drawLabel(ctx, 'pared guía', mapX((wallInner + wallOuter) / 2), mapZ(wallHeight * 0.45), {
    color: COLORS.lowerStroke,
    font: '8px ui-sans-serif, system-ui, sans-serif',
  });
  drawLabel(ctx, 'cuchilla', mapX(Math.max(tip * 0.45, root * 0.3)), mapZ((tipZ + wallHeight) / 2), {
    color: COLORS.upperStroke,
    font: '8px ui-sans-serif, system-ui, sans-serif',
  });
  if (effective.cutterBevelHeight > 0.01) {
    drawLabel(ctx, 'bisel', mapX((tip + root) / 2), mapZ((tipZ + bevelTopZ) / 2), {
      color: COLORS.upperStroke,
      font: '8px ui-sans-serif, system-ui, sans-serif',
    });
  }
}

export function drawProfileChart(canvas, state, edgeSystem = null) {
  if (!canvas || !state) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(globalThis.window?.devicePixelRatio || 1, 2);
  const width = Math.max(280, rect.width || 360);
  const height = Math.max(170, rect.height || 178);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, width, height);

  const geometry = createProfileGeometry(state, edgeSystem);
  const compact = width < 400;
  ctx.fillStyle = COLORS.text;
  ctx.font = `${compact ? 10 : 11}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Sección transversal montada', 8, 11);

  if (!geometry.enabled) {
    ctx.fillStyle = COLORS.muted;
    ctx.font = '9px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Corte y tope perimetral desactivado', width - 8, 11);
    drawOverview(ctx, {
      x: 7,
      y: 20,
      width: width - 14,
      height: height - 26,
    }, geometry, compact);
    return;
  }

  const gap = 7;
  if (compact) {
    const availableHeight = height - 26 - gap;
    const overviewHeight = Math.max(82, Math.floor(availableHeight * 0.4));
    drawOverview(ctx, {
      x: 7,
      y: 20,
      width: width - 14,
      height: overviewHeight,
    }, geometry, true);
    drawEdgeDetail(ctx, {
      x: 7,
      y: 20 + overviewHeight + gap,
      width: width - 14,
      height: availableHeight - overviewHeight,
    }, geometry);
    return;
  }

  const overviewRatio = 0.55;
  const overviewWidth = Math.max(118, Math.floor((width - 14 - gap) * overviewRatio));
  const detailX = 7 + overviewWidth + gap;
  drawOverview(ctx, {
    x: 7,
    y: 20,
    width: overviewWidth,
    height: height - 26,
  }, geometry, true);

  drawEdgeDetail(ctx, {
    x: detailX,
    y: 20,
    width: width - detailX - 7,
    height: height - 26,
  }, geometry);
}
