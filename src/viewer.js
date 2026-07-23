import { computeMeshBounds, shiftMeshesToBed, translateMeshData } from './mesh.js';

const PART_VISIBILITY = {
  lower: 'showLower',
  dish: 'showDish',
  upper: 'showUpper',
  knob: 'showKnob',
  stamp: 'showStamp',
};

function partVisible(part, state) {
  const key = PART_VISIBILITY[part.id];
  return key ? Boolean(state.view[key]) : true;
}

export function appearanceForPart(part, state) {
  if (part.visualOnly) return { color: part.color || '#d95736', opacity: 0.78 };
  if (part.id === 'dish') return { color: part.color || '#b66d43', opacity: state.view.transparentDish ? 0.58 : 0.95 };
  if (part.id === 'upper' && state.knob.mode === 'threaded' && state.view.inspectFemaleThread) return { color: part.color || '#8faeb6', opacity: 0.32 };
  return { color: part.color || '#a6a6a6', opacity: 0.98 };
}

function translatePart(part, x, y, z) {
  return {
    ...part,
    meshes: part.meshes.map((mesh) => translateMeshData(mesh, x, y, z, mesh.name)),
  };
}

export function explodedKnobOffset(model, state) {
  const upper = model.parts.upper;
  const knob = model.parts.knob;
  if (!upper || !knob || state.knob.mode !== 'threaded') return [0, 0, 0];
  const upperBounds = computeMeshBounds(upper.meshes);
  const knobBounds = computeMeshBounds(knob.meshes);
  const gap = Math.max(0, Number(state.view.explodedGap) || 0);
  const clearance = Math.max(
    2,
    gap * 0.35,
    Math.min(upperBounds.size[0], upperBounds.size[1], Math.max(knobBounds.size[0], knobBounds.size[1])) * 0.08,
  );
  // Sitúa por completo el pomo a la derecha del molde. Se usan los límites
  // reales para que funcione con mangos circulares, elípticos o rectangulares.
  return [upperBounds.max[0] - knobBounds.min[0] + clearance, 0, 0];
}

export function layoutForView(model, state, stampPart) {
  const source = Object.values(model.parts);
  if (stampPart) source.push(stampPart);
  if (state.knob.mode === 'threaded' && state.view.inspectFemaleThread && state.view.layout !== 'print' && state.view.showUpper !== false) {
    const inspection = model.inspection?.femaleThread;
    if (inspection) source.push(inspection);
  }
  const visible = source.filter((part) => partVisible(part, state));

  if (state.view.layout === 'assembled') {
    return visible.map((part) => {
      if (part.id === 'knob') return translatePart(part, 0, 0, model.assembly.knobZ || 0);
      if (part.id === 'stamp') {
        const bed = shiftMeshesToBed(part.meshes);
        return { ...part, meshes: bed.map((mesh) => translateMeshData(mesh, model.dimensions.width / 2 + 18, 0, 0)) };
      }
      return part;
    });
  }

  if (state.view.layout === 'print') {
    const arranged = [];
    let cursorX = 0;
    for (const part of visible) {
      const bedMeshes = shiftMeshesToBed(part.meshes);
      const bounds = computeMeshBounds(bedMeshes);
      const translated = bedMeshes.map((mesh) => translateMeshData(mesh, cursorX - bounds.min[0], -bounds.center[1], 0));
      arranged.push({ ...part, meshes: translated });
      cursorX += bounds.size[0] + 10;
    }
    const bounds = computeMeshBounds(arranged.flatMap((part) => part.meshes));
    return arranged.map((part) => translatePart(part, -bounds.center[0], 0, 0));
  }

  const gap = Math.max(0, state.view.explodedGap);
  return visible.map((part) => {
    if (part.id === 'lower') return part;
    if (part.id === 'dish') return translatePart(part, 0, 0, gap);
    if (part.id === 'upper' || part.id === 'femaleThreadInspection') return translatePart(part, 0, 0, gap * 2);
    if (part.id === 'knob') {
      const [x, y] = explodedKnobOffset(model, state);
      return translatePart(part, x, y, (model.assembly.knobZ || 0) + gap * 3);
    }
    if (part.id === 'stamp') {
      const bed = shiftMeshesToBed(part.meshes);
      return { ...part, meshes: bed.map((mesh) => translateMeshData(mesh, model.dimensions.width / 2 + 18, 0, 0)) };
    }
    return part;
  });
}

function meshTrace(mesh, part, state) {
  const x = [];
  const y = [];
  const z = [];
  for (const point of mesh.positions) {
    x.push(point[0]);
    y.push(point[1]);
    z.push(point[2]);
  }
  const i = [];
  const j = [];
  const k = [];
  for (let index = 0; index < mesh.indices.length; index += 3) {
    i.push(mesh.indices[index]);
    j.push(mesh.indices[index + 1]);
    k.push(mesh.indices[index + 2]);
  }
  const appearance = appearanceForPart(part, state);
  return {
    type: 'mesh3d',
    name: part.label,
    legendgroup: part.id,
    showlegend: false,
    x,
    y,
    z,
    i,
    j,
    k,
    color: appearance.color,
    opacity: appearance.opacity,
    flatshading: false,
    hovertemplate: `${part.label}<extra></extra>`,
    lighting: {
      ambient: 0.58,
      diffuse: 0.85,
      specular: 0.26,
      roughness: 0.68,
      fresnel: 0.08,
    },
    lightposition: { x: 180, y: 120, z: 260 },
  };
}

function wireframeTrace(mesh, part) {
  const maxTriangles = 12000;
  const step = Math.max(1, Math.ceil(mesh.indices.length / 3 / maxTriangles));
  const edges = new Set();
  const x = [];
  const y = [];
  const z = [];
  for (let triangle = 0; triangle < mesh.indices.length / 3; triangle += step) {
    const base = triangle * 3;
    const vertices = [mesh.indices[base], mesh.indices[base + 1], mesh.indices[base + 2]];
    for (let edge = 0; edge < 3; edge += 1) {
      const a = vertices[edge];
      const b = vertices[(edge + 1) % 3];
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (edges.has(key)) continue;
      edges.add(key);
      const pa = mesh.positions[a];
      const pb = mesh.positions[b];
      x.push(pa[0], pb[0], null);
      y.push(pa[1], pb[1], null);
      z.push(pa[2], pb[2], null);
    }
  }
  return {
    type: 'scatter3d',
    mode: 'lines',
    name: `${part.label} · aristas`,
    showlegend: false,
    hoverinfo: 'skip',
    x,
    y,
    z,
    line: { color: 'rgba(20,25,23,0.35)', width: 1 },
  };
}

export class PlotlyViewer {
  constructor(container) {
    this.container = container;
    this.camera = {
      eye: { x: 1.45, y: 1.45, z: 1.15 },
      up: { x: 0, y: 0, z: 1 },
      center: { x: 0, y: 0, z: 0 },
    };
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
  }

  async render(model, state, stampPart = null) {
    const Plotly = globalThis.Plotly;
    if (!Plotly) throw new Error('Plotly no está disponible.');
    const parts = layoutForView(model, state, stampPart);
    const traces = [];
    for (const part of parts) {
      for (const mesh of part.meshes) {
        traces.push(meshTrace(mesh, part, state));
        if (state.view.wireframe) traces.push(wireframeTrace(mesh, part));
      }
    }
    const allMeshes = parts.flatMap((part) => part.meshes);
    const bounds = computeMeshBounds(allMeshes);
    const maxSpan = Math.max(...bounds.size, 1);
    const pad = maxSpan * 0.08;
    const axisBase = {
      showbackground: true,
      backgroundcolor: '#eef0eb',
      gridcolor: state.view.showGrid ? '#ced3ca' : 'rgba(0,0,0,0)',
      zerolinecolor: '#aeb6aa',
      showgrid: state.view.showGrid,
      showticklabels: state.view.showAxes,
      title: state.view.showAxes ? 'mm' : '',
    };
    const layout = {
      margin: { l: 0, r: 0, t: 0, b: 0 },
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      showlegend: false,
      uirevision: 'clay-dish-camera',
      scene: {
        bgcolor: '#eef0eb',
        aspectmode: 'data',
        camera: this.camera,
        xaxis: { ...axisBase, range: [bounds.min[0] - pad, bounds.max[0] + pad] },
        yaxis: { ...axisBase, range: [bounds.min[1] - pad, bounds.max[1] + pad] },
        zaxis: { ...axisBase, range: [Math.min(0, bounds.min[2]) - pad * 0.25, bounds.max[2] + pad] },
      },
    };
    const config = {
      responsive: true,
      displaylogo: false,
      scrollZoom: true,
      modeBarButtonsToRemove: ['toImage', 'sendDataToCloud', 'lasso3d', 'select2d'],
    };
    await Plotly.react(this.container, traces, layout, config);
    this.container.removeAllListeners?.('plotly_relayout');
    this.container.on?.('plotly_relayout', (event) => {
      if (event['scene.camera']) this.camera = event['scene.camera'];
    });
  }

  setCamera(preset) {
    const Plotly = globalThis.Plotly;
    if (!Plotly) return;
    const cameras = {
      iso: { eye: { x: 1.45, y: 1.45, z: 1.15 }, up: { x: 0, y: 0, z: 1 }, center: { x: 0, y: 0, z: 0 } },
      top: { eye: { x: 0, y: 0, z: 2.4 }, up: { x: 0, y: 1, z: 0 }, center: { x: 0, y: 0, z: 0 } },
      front: { eye: { x: 0, y: -2.3, z: 0.35 }, up: { x: 0, y: 0, z: 1 }, center: { x: 0, y: 0, z: 0 } },
      side: { eye: { x: 2.3, y: 0, z: 0.35 }, up: { x: 0, y: 0, z: 1 }, center: { x: 0, y: 0, z: 0 } },
      thread: { eye: { x: 1.12, y: -1.12, z: 1.72 }, up: { x: 0, y: 0, z: 1 }, center: { x: 0, y: 0, z: 0.08 } },
    };
    this.camera = cameras[preset] || cameras.iso;
    Plotly.relayout(this.container, { 'scene.camera': this.camera });
  }

  resize() {
    globalThis.Plotly?.Plots?.resize(this.container);
  }

  destroy() {
    this.resizeObserver.disconnect();
    globalThis.Plotly?.purge?.(this.container);
  }
}
