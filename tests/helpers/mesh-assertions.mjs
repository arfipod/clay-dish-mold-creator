import assert from 'node:assert/strict';

import {
  computeSignedMeshVolume,
  countBoundaryEdges,
  validateMesh,
} from '../../src/mesh.js';

function triangleAreaSquared(a, b, c) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cross = [
    ab[1] * ac[2] - ab[2] * ac[1],
    ab[2] * ac[0] - ab[0] * ac[2],
    ab[0] * ac[1] - ab[1] * ac[0],
  ];
  return cross[0] ** 2 + cross[1] ** 2 + cross[2] ** 2;
}

export function countIndexedComponents(mesh) {
  const used = new Set(mesh.indices);
  if (!used.size) return 0;

  const adjacency = new Map([...used].map((index) => [index, new Set()]));
  for (let offset = 0; offset < mesh.indices.length; offset += 3) {
    const triangle = mesh.indices.slice(offset, offset + 3);
    for (let edge = 0; edge < 3; edge += 1) {
      const a = triangle[edge];
      const b = triangle[(edge + 1) % 3];
      adjacency.get(a).add(b);
      adjacency.get(b).add(a);
    }
  }

  let components = 0;
  const visited = new Set();
  for (const start of used) {
    if (visited.has(start)) continue;
    components += 1;
    const pending = [start];
    visited.add(start);
    while (pending.length) {
      const current = pending.pop();
      for (const neighbour of adjacency.get(current)) {
        if (visited.has(neighbour)) continue;
        visited.add(neighbour);
        pending.push(neighbour);
      }
    }
  }
  return components;
}

export function directedEdgeIssues(mesh) {
  const edges = new Map();
  for (let offset = 0; offset < mesh.indices.length; offset += 3) {
    const triangle = mesh.indices.slice(offset, offset + 3);
    for (let edge = 0; edge < 3; edge += 1) {
      const from = triangle[edge];
      const to = triangle[(edge + 1) % 3];
      const key = from < to ? `${from}|${to}` : `${to}|${from}`;
      const uses = edges.get(key) ?? [];
      uses.push([from, to]);
      edges.set(key, uses);
    }
  }

  let wrongIncidence = 0;
  let sameDirection = 0;
  for (const uses of edges.values()) {
    if (uses.length !== 2) {
      wrongIncidence += 1;
      continue;
    }
    if (uses[0][0] !== uses[1][1] || uses[0][1] !== uses[1][0]) {
      sameDirection += 1;
    }
  }
  return { wrongIncidence, sameDirection, total: edges.size };
}

export function assertSolidMesh(mesh, label) {
  assert.deepEqual(validateMesh(mesh), [], `${label}: estructura o índices inválidos`);
  assert.ok(mesh.positions.length > 0, `${label}: no contiene vértices`);
  assert.ok(mesh.indices.length > 0, `${label}: no contiene triángulos`);

  for (let offset = 0; offset < mesh.indices.length; offset += 3) {
    const indices = mesh.indices.slice(offset, offset + 3);
    assert.equal(new Set(indices).size, 3, `${label}: triángulo ${offset / 3} repite índices`);
    const [a, b, c] = indices.map((index) => mesh.positions[index]);
    assert.ok(
      triangleAreaSquared(a, b, c) > 1e-18,
      `${label}: triángulo ${offset / 3} degenerado`,
    );
  }

  const boundary = countBoundaryEdges(mesh);
  assert.equal(boundary.boundary, 0, `${label}: contiene aristas abiertas`);
  assert.equal(boundary.nonManifold, 0, `${label}: contiene aristas no manifold`);

  const directed = directedEdgeIssues(mesh);
  assert.equal(directed.wrongIncidence, 0, `${label}: incidencia de aristas distinta de dos`);
  assert.equal(directed.sameDirection, 0, `${label}: orientación incoherente entre caras vecinas`);
  assert.equal(countIndexedComponents(mesh), 1, `${label}: debe formar una única componente`);
  assert.ok(computeSignedMeshVolume(mesh) > 0, `${label}: el volumen firmado debe ser positivo`);
}

export function meshHasPoint(mesh, point, tolerance = 1e-6) {
  return mesh.positions.some((candidate) => candidate.every(
    (value, axis) => Math.abs(value - point[axis]) <= tolerance,
  ));
}

export function readBinaryStl(buffer) {
  const view = new DataView(buffer);
  const triangleCount = view.getUint32(80, true);
  const expectedLength = 84 + triangleCount * 50;
  assert.equal(buffer.byteLength, expectedLength, 'STL: longitud binaria incoherente');

  const bounds = {
    min: [Infinity, Infinity, Infinity],
    max: [-Infinity, -Infinity, -Infinity],
  };
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const triangleStart = 84 + triangle * 50;
    for (let vertex = 0; vertex < 3; vertex += 1) {
      const vertexStart = triangleStart + 12 + vertex * 12;
      for (let axis = 0; axis < 3; axis += 1) {
        const value = view.getFloat32(vertexStart + axis * 4, true);
        bounds.min[axis] = Math.min(bounds.min[axis], value);
        bounds.max[axis] = Math.max(bounds.max[axis], value);
      }
    }
  }
  bounds.size = bounds.max.map((value, axis) => value - bounds.min[axis]);
  return { triangleCount, bounds };
}
