import {
  computeMeshBounds,
  mergeMeshData,
  shiftMeshesToBed,
  translateMeshData,
} from './mesh.js';
import { sanitizeFileName } from './state.js';

function normalOf(a, b, c) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abz = b[2] - a[2];
  const acx = c[0] - a[0];
  const acy = c[1] - a[1];
  const acz = c[2] - a[2];
  const nx = aby * acz - abz * acy;
  const ny = abz * acx - abx * acz;
  const nz = abx * acy - aby * acx;
  const length = Math.hypot(nx, ny, nz) || 1;
  return [nx / length, ny / length, nz / length];
}

export function meshesToBinaryStl(meshes, headerText = 'Clay Dish Mold Creator') {
  const merged = mergeMeshData(meshes, headerText);
  const triangleCount = Math.floor(merged.indices.length / 3);
  const buffer = new ArrayBuffer(84 + triangleCount * 50);
  const view = new DataView(buffer);
  const header = new TextEncoder().encode(String(headerText).slice(0, 80));
  new Uint8Array(buffer, 0, Math.min(80, header.length)).set(header.slice(0, 80));
  view.setUint32(80, triangleCount, true);
  let offset = 84;
  for (let index = 0; index < merged.indices.length; index += 3) {
    const a = merged.positions[merged.indices[index]];
    const b = merged.positions[merged.indices[index + 1]];
    const c = merged.positions[merged.indices[index + 2]];
    const normal = normalOf(a, b, c);
    for (const value of normal) {
      view.setFloat32(offset, value, true);
      offset += 4;
    }
    for (const point of [a, b, c]) {
      for (const value of point) {
        view.setFloat32(offset, value, true);
        offset += 4;
      }
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  }
  return buffer;
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function build3mfModelXml(objects, title = 'Clay Dish Mold') {
  const resources = objects.map((object, objectIndex) => {
    const mesh = mergeMeshData(object.meshes, object.name);
    const vertices = mesh.positions
      .map(([x, y, z]) => `<vertex x="${x.toFixed(6)}" y="${y.toFixed(6)}" z="${z.toFixed(6)}"/>`)
      .join('');
    const triangles = [];
    for (let index = 0; index < mesh.indices.length; index += 3) {
      triangles.push(`<triangle v1="${mesh.indices[index]}" v2="${mesh.indices[index + 1]}" v3="${mesh.indices[index + 2]}"/>`);
    }
    return `<object id="${objectIndex + 1}" type="model" name="${escapeXml(object.name)}"><mesh><vertices>${vertices}</vertices><triangles>${triangles.join('')}</triangles></mesh></object>`;
  }).join('');

  const build = objects.map((_, index) => `<item objectid="${index + 1}"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="es-ES" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${escapeXml(title)}</metadata><metadata name="Application">Clay Dish Mold Creator</metadata><resources>${resources}</resources><build>${build}</build></model>`;
}

export function layoutPartsOnBed(parts, gap = 10) {
  const arranged = [];
  let cursorX = 0;
  for (const part of parts) {
    const bedMeshes = shiftMeshesToBed(part.meshes);
    const bounds = computeMeshBounds(bedMeshes);
    const translated = bedMeshes.map((mesh) => translateMeshData(
      mesh,
      cursorX - bounds.min[0],
      -bounds.center[1],
      0,
      mesh.name,
    ));
    arranged.push({ name: part.label || part.id || 'pieza', meshes: translated });
    cursorX += bounds.size[0] + gap;
  }
  const allBounds = computeMeshBounds(arranged.flatMap((part) => part.meshes));
  const centerX = allBounds.center[0];
  return arranged.map((part) => ({
    ...part,
    meshes: part.meshes.map((mesh) => translateMeshData(mesh, -centerX, 0, 0, mesh.name)),
  }));
}

export async function objectsTo3mfBlob(objects, title = 'Clay Dish Mold') {
  const JSZipClass = globalThis.JSZip;
  if (!JSZipClass) throw new Error('JSZip no está disponible.');
  const zip = new JSZipClass();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>');
  zip.folder('_rels').file('.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>');
  zip.folder('3D').file('3dmodel.model', build3mfModelXml(objects, title));
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

export function downloadBlob(blob, filename) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(link.href);
    link.remove();
  }, 1000);
}

export function exportPartStl(part, projectName) {
  const meshes = shiftMeshesToBed(part.meshes);
  const buffer = meshesToBinaryStl(meshes, part.label);
  const filename = `${sanitizeFileName(projectName)}-${sanitizeFileName(part.id || part.label)}.stl`;
  downloadBlob(new Blob([buffer], { type: 'model/stl' }), filename);
}

export async function exportPart3mf(part, projectName) {
  const objects = layoutPartsOnBed([part]);
  const blob = await objectsTo3mfBlob(objects, part.label);
  const filename = `${sanitizeFileName(projectName)}-${sanitizeFileName(part.id || part.label)}.3mf`;
  downloadBlob(blob, filename);
}

export async function exportParts3mf(parts, projectName) {
  const objects = layoutPartsOnBed(parts);
  const blob = await objectsTo3mfBlob(objects, projectName);
  downloadBlob(blob, `${sanitizeFileName(projectName)}-todas-las-piezas.3mf`);
}

export async function partsToStlZipBlob(parts, projectName) {
  const JSZipClass = globalThis.JSZip;
  if (!JSZipClass) throw new Error('JSZip no está disponible.');
  const zip = new JSZipClass();
  for (const part of parts) {
    const meshes = shiftMeshesToBed(part.meshes);
    const buffer = meshesToBinaryStl(meshes, part.label);
    zip.file(`${sanitizeFileName(projectName)}-${sanitizeFileName(part.id || part.label)}.stl`, buffer);
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

export async function exportPartsStlZip(parts, projectName) {
  const blob = await partsToStlZipBlob(parts, projectName);
  downloadBlob(blob, `${sanitizeFileName(projectName)}-stl.zip`);
}

export function exportDesignJson(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `${sanitizeFileName(state.projectName)}.clay-mold.json`);
}
