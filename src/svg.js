import {
  boundingBox2,
  ensureCCW,
  hasSelfIntersections,
  removeClosingDuplicate,
  resampleClosedContour,
} from './math.js';


function sanitizeImportedSvg(svg) {
  svg.querySelectorAll('script,foreignObject,iframe,object,embed,image,audio,video,use,link,style').forEach((element) => element.remove());
  svg.querySelectorAll('*').forEach((element) => {
    for (const attribute of [...element.attributes]) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith('on') || ['href', 'xlink:href', 'src', 'style'].includes(name)) {
        element.removeAttribute(attribute.name);
      }
    }
  });
}

function elementIsClosed(element) {
  const tag = element.tagName.toLowerCase();
  if (['polygon', 'rect', 'circle', 'ellipse'].includes(tag)) return true;
  if (tag === 'path') return /[zZ]\s*$/.test(element.getAttribute('d') || '');
  return false;
}

function sampleGeometryElement(element, count) {
  const length = element.getTotalLength();
  if (!Number.isFinite(length) || length <= 0) throw new Error('El elemento SVG no tiene longitud utilizable.');
  const matrix = element.getCTM();
  const points = [];
  for (let index = 0; index < count; index += 1) {
    const point = element.getPointAtLength((index / count) * length);
    let x = point.x;
    let y = point.y;
    if (matrix && typeof DOMPoint !== 'undefined') {
      const transformed = new DOMPoint(point.x, point.y).matrixTransform(matrix);
      x = transformed.x;
      y = transformed.y;
    }
    points.push([x, -y]);
  }
  return points;
}

export function parseSvgText(svgText, sampleCount = 512) {
  if (typeof DOMParser === 'undefined' || typeof document === 'undefined') {
    throw new Error('La importación SVG necesita ejecutarse en el navegador.');
  }
  const parser = new DOMParser();
  const xml = parser.parseFromString(svgText, 'image/svg+xml');
  const parserError = xml.querySelector('parsererror');
  if (parserError) throw new Error('El archivo no es un SVG XML válido.');
  const svg = xml.documentElement;
  if (!svg || svg.tagName.toLowerCase() !== 'svg') throw new Error('El archivo no contiene una raíz <svg>.');

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;left:-10000px;top:-10000px;width:1px;height:1px;overflow:hidden;visibility:hidden;';
  const importedSvg = document.importNode(svg, true);
  sanitizeImportedSvg(importedSvg);
  importedSvg.style.overflow = 'visible';
  host.appendChild(importedSvg);
  document.body.appendChild(host);

  try {
    const candidates = [...importedSvg.querySelectorAll('path,polygon,polyline,rect,circle,ellipse')]
      .filter((element) => typeof element.getTotalLength === 'function' && typeof element.getPointAtLength === 'function');
    if (!candidates.length) throw new Error('No se encontró ningún path, polígono, rectángulo, círculo o elipse.');

    const sampled = candidates.map((element) => {
      const points = sampleGeometryElement(element, sampleCount);
      const bounds = boundingBox2(points);
      return { element, points, score: bounds.width * bounds.depth };
    }).sort((a, b) => b.score - a.score);

    const selected = sampled[0];
    const closedByType = elementIsClosed(selected.element);
    const clean = removeClosingDuplicate(selected.points);
    const bounds = boundingBox2(clean);
    const closeDistance = Math.hypot(
      clean[0][0] - clean[clean.length - 1][0],
      clean[0][1] - clean[clean.length - 1][1],
    );
    const tolerance = Math.max(bounds.width, bounds.depth) * 0.03;
    if (!closedByType && closeDistance > tolerance) {
      throw new Error('El contorno principal parece abierto. Ciérralo con Z o conviértelo en polígono cerrado.');
    }

    const polygon = resampleClosedContour(ensureCCW(clean), Math.min(720, Math.max(96, sampleCount)));
    const warnings = [];
    if (candidates.length > 1) warnings.push('Se usó el elemento cerrado de mayor tamaño; los demás elementos se ignoraron.');
    if (hasSelfIntersections(polygon)) warnings.push('El contorno parece autointersectarse y puede generar un molde inválido.');
    warnings.push('Modo experimental: funciona mejor con una sola silueta cerrada, sin agujeros y aproximadamente estrellada respecto al centro.');
    return {
      polygon,
      diagnostic: warnings.join(' '),
      elementTag: selected.element.tagName.toLowerCase(),
      elementCount: candidates.length,
    };
  } finally {
    host.remove();
  }
}
