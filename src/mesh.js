import { polygonCentroid } from './math.js';

function subtract3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function faceNormal(a, b, c) {
  return cross3(subtract3(b, a), subtract3(c, a));
}

function faceCenter(a, b, c) {
  return [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
}

function orientationSatisfied(type, normal, center) {
  if (typeof type === 'function') return type(normal, center);
  switch (type) {
    case 'up': return normal[2] >= 0;
    case 'down': return normal[2] <= 0;
    case 'radialOut': return normal[0] * center[0] + normal[1] * center[1] >= 0;
    case 'radialIn': return normal[0] * center[0] + normal[1] * center[1] <= 0;
    default: return true;
  }
}

export class MeshBuilder {
  constructor(name = 'mesh') {
    this.name = name;
    this.positions = [];
    this.indices = [];
  }

  addVertex(position) {
    this.positions.push([position[0], position[1], position[2]]);
    return this.positions.length - 1;
  }

  addRing(points, z) {
    return points.map((point, index) => {
      const value = typeof z === 'function' ? z(point, index) : z;
      return this.addVertex([point[0], point[1], value]);
    });
  }

  addTriangle(aIndex, bIndex, cIndex, orientation = null) {
    let a = aIndex;
    let b = bIndex;
    let c = cIndex;
    if (orientation) {
      const pa = this.positions[a];
      const pb = this.positions[b];
      const pc = this.positions[c];
      const normal = faceNormal(pa, pb, pc);
      const center = faceCenter(pa, pb, pc);
      if (!orientationSatisfied(orientation, normal, center)) [b, c] = [c, b];
    }
    this.indices.push(a, b, c);
  }

  connectRings(innerRing, outerRing, orientation = null) {
    if (innerRing.length !== outerRing.length) throw new Error('Los anillos deben tener la misma cantidad de vértices.');
    const count = innerRing.length;
    for (let i = 0; i < count; i += 1) {
      const next = (i + 1) % count;
      this.addTriangle(innerRing[i], outerRing[i], outerRing[next], orientation);
      this.addTriangle(innerRing[i], outerRing[next], innerRing[next], orientation);
    }
  }

  addCap(points, z, orientation = 'up') {
    const ring = this.addRing(points, z);
    this.capRing(points, ring, orientation);
    return ring;
  }

  capRing(points, ring, orientation = 'up') {
    // Fan desde el centro: conserva todos los segmentos de borde y produce
    // tapas estancas para los contornos convexos y estrellados que admite la app.
    const center2 = polygonCentroid(points);
    const z = this.positions[ring[0]][2];
    const center = this.addVertex([center2[0], center2[1], z]);
    for (let index = 0; index < ring.length; index += 1) {
      const next = (index + 1) % ring.length;
      this.addTriangle(center, ring[index], ring[next], orientation);
    }
  }

  build(metadata = {}) {
    return {
      name: this.name,
      positions: this.positions,
      indices: this.indices,
      metadata,
    };
  }
}

export function cloneMeshData(mesh) {
  return {
    ...mesh,
    positions: mesh.positions.map((point) => point.slice()),
    indices: mesh.indices.slice(),
    metadata: { ...(mesh.metadata ?? {}) },
  };
}

export function transformMeshData(meshInput, transform, name = meshInput.name) {
  const mesh = cloneMeshData(meshInput);
  mesh.name = name;
  mesh.positions = mesh.positions.map(transform);
  return mesh;
}

export function translateMeshData(mesh, x = 0, y = 0, z = 0, name = mesh.name) {
  return transformMeshData(mesh, (point) => [point[0] + x, point[1] + y, point[2] + z], name);
}

export function scaleMeshData(mesh, x = 1, y = x, z = x, name = mesh.name) {
  const scaled = transformMeshData(mesh, (point) => [point[0] * x, point[1] * y, point[2] * z], name);
  if (x * y * z < 0) {
    for (let i = 0; i < scaled.indices.length; i += 3) {
      [scaled.indices[i + 1], scaled.indices[i + 2]] = [scaled.indices[i + 2], scaled.indices[i + 1]];
    }
  }
  return scaled;
}

export function rotateMeshDataZ(mesh, angle, name = mesh.name) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return transformMeshData(mesh, ([x, y, z]) => [x * cos - y * sin, x * sin + y * cos, z], name);
}

export function mergeMeshData(meshes, name = 'merged') {
  const positions = [];
  const indices = [];
  for (const mesh of meshes) {
    const offset = positions.length;
    positions.push(...mesh.positions.map((point) => point.slice()));
    indices.push(...mesh.indices.map((index) => index + offset));
  }
  return { name, positions, indices, metadata: {} };
}

export function computeSignedMeshVolume(mesh) {
  let volume = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = mesh.positions[mesh.indices[i]];
    const b = mesh.positions[mesh.indices[i + 1]];
    const c = mesh.positions[mesh.indices[i + 2]];
    volume += dot3(a, cross3(b, c)) / 6;
  }
  return volume;
}

export function computeMeshVolume(mesh) {
  return Math.abs(computeSignedMeshVolume(mesh));
}

export function computeMeshesVolume(meshes) {
  return meshes.reduce((sum, mesh) => sum + computeMeshVolume(mesh), 0);
}

export function computeMeshSurfaceArea(mesh) {
  let area = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = mesh.positions[mesh.indices[i]];
    const b = mesh.positions[mesh.indices[i + 1]];
    const c = mesh.positions[mesh.indices[i + 2]];
    const normal = faceNormal(a, b, c);
    area += Math.hypot(normal[0], normal[1], normal[2]) / 2;
  }
  return area;
}

export function computeMeshBounds(meshesInput) {
  const meshes = Array.isArray(meshesInput) ? meshesInput : [meshesInput];
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (const mesh of meshes) {
    for (const [x, y, z] of mesh.positions) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      minZ = Math.min(minZ, z);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      maxZ = Math.max(maxZ, z);
    }
  }
  if (!Number.isFinite(minX)) {
    return { min: [0, 0, 0], max: [0, 0, 0], size: [0, 0, 0], center: [0, 0, 0] };
  }
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    size: [maxX - minX, maxY - minY, maxZ - minZ],
    center: [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2],
  };
}

export function shiftMeshesToBed(meshes, gap = 0) {
  const bounds = computeMeshBounds(meshes);
  return meshes.map((mesh) => translateMeshData(mesh, 0, 0, -bounds.min[2] + gap));
}

export function countBoundaryEdges(mesh, precision = 1e-5) {
  const key = (point) => point.map((value) => Math.round(value / precision)).join(',');
  const counts = new Map();
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const triangle = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
    for (let edge = 0; edge < 3; edge += 1) {
      const a = key(mesh.positions[triangle[edge]]);
      const b = key(mesh.positions[triangle[(edge + 1) % 3]]);
      const edgeKey = a < b ? `${a}|${b}` : `${b}|${a}`;
      counts.set(edgeKey, (counts.get(edgeKey) ?? 0) + 1);
    }
  }
  let boundary = 0;
  let nonManifold = 0;
  for (const count of counts.values()) {
    if (count === 1) boundary += 1;
    if (count > 2) nonManifold += 1;
  }
  return { boundary, nonManifold, total: counts.size };
}

export function countMeshOrientationIssues(mesh) {
  const edges = new Map();
  for (let offset = 0; offset < mesh.indices.length; offset += 3) {
    const triangle = mesh.indices.slice(offset, offset + 3);
    for (let edge = 0; edge < 3; edge += 1) {
      const from = triangle[edge];
      const to = triangle[(edge + 1) % 3];
      const edgeKey = from < to ? `${from}|${to}` : `${to}|${from}`;
      const entry = edges.get(edgeKey) ?? { count: 0, balance: 0 };
      entry.count += 1;
      entry.balance += from < to ? 1 : -1;
      edges.set(edgeKey, entry);
    }
  }

  let wrongIncidence = 0;
  let sameDirection = 0;
  for (const entry of edges.values()) {
    if (entry.count !== 2) wrongIncidence += 1;
    else if (entry.balance !== 0) sameDirection += 1;
  }
  return { wrongIncidence, sameDirection, total: edges.size };
}

export function validateMesh(mesh) {
  const issues = [];
  if (!Array.isArray(mesh.positions) || !Array.isArray(mesh.indices)) issues.push('Estructura de malla inválida.');
  if (mesh.indices.length % 3 !== 0) issues.push('El número de índices no es múltiplo de 3.');
  for (const point of mesh.positions) {
    if (!Array.isArray(point) || point.length !== 3 || point.some((value) => !Number.isFinite(value))) {
      issues.push('La malla contiene coordenadas no finitas.');
      break;
    }
  }
  for (const index of mesh.indices) {
    if (!Number.isInteger(index) || index < 0 || index >= mesh.positions.length) {
      issues.push(`Índice fuera de rango: ${index}.`);
      break;
    }
  }
  return issues;
}
