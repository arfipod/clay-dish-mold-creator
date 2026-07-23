import {
  MATERIAL_PRESETS,
  PRESETS,
  QUALITY_LEVELS,
  applyPreset,
  createInitialState,
  deriveDimensions,
  deriveEdgeSystem,
  migrateState,
  validateState,
} from './state.js';
import { generateMoldModel } from './geometry/molds.js';
import { createStampPart, createStampSet } from './geometry/stamps.js';
import { PlotlyViewer } from './viewer.js';
import {
  exportDesignJson,
  exportPart3mf,
  exportPartStl,
  exportParts3mf,
  exportPartsStlZip,
} from './exporters.js';
import { parseSvgText } from './svg.js';
import { drawProfileChart } from './profile-chart.js';

const STORAGE_KEY = 'clay-dish-mold-creator:design:v1';
const app = document.querySelector('#app');

function optionList(entries, selected = '') {
  return Object.entries(entries).map(([value, item]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${item.label}</option>`).join('');
}

app.innerHTML = `
  <div class="app-shell">
    <header class="app-header">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">◒</div>
        <div class="brand-title">
          <strong>Clay Dish Mold Creator</strong>
          <span>Molde paramétrico, sellos, peso y exportación 3D</span>
        </div>
      </div>
      <div class="header-project">
        <input type="text" data-path="projectName" aria-label="Nombre del proyecto" title="Nombre usado en los archivos exportados" />
        <select id="preset-select" aria-label="Preajuste">
          ${optionList(PRESETS, 'sketch110')}
        </select>
      </div>
      <div class="header-actions">
        <button id="save-design" title="Descargar parámetros en JSON">Guardar diseño</button>
        <button type="button" id="import-design-button">Abrir diseño</button><input id="import-design" class="hidden" type="file" accept="application/json,.json" />
        <button id="reset-design" title="Volver al croquis original">Restablecer</button>
      </div>
    </header>

    <main class="workspace">
      <aside class="sidebar" aria-label="Parámetros del diseño">
        <details class="control-section" open>
          <summary>1 · Forma y tamaño</summary>
          <div class="section-body">
            <p class="section-help">La medida exterior se deriva de la zona central recta, la transición curva y el ala exterior. Así se conserva la lógica del croquis.</p>
            <div class="field-grid">
              <div class="field full">
                <label>Forma del plato</label>
                <select data-path="shape.type">
                  <option value="round">Redondo</option>
                  <option value="quad">Cuadrangular redondeado</option>
                  <option value="custom">SVG experimental</option>
                </select>
              </div>
              <div class="field full" data-visible-if="shape.type=round">
                <label>Diámetro de la zona recta <span class="unit">mm</span></label>
                <input type="number" min="5" step="0.5" data-path="shape.round.flatDiameter" />
              </div>
              <div class="field" data-visible-if="shape.type=quad">
                <label>Recta central X <span class="unit">mm</span></label>
                <input type="number" min="5" step="0.5" data-path="shape.quad.flatWidth" />
              </div>
              <div class="field" data-visible-if="shape.type=quad">
                <label>Recta central Y <span class="unit">mm</span></label>
                <input type="number" min="5" step="0.5" data-path="shape.quad.flatDepth" />
              </div>
              <div class="field full" data-visible-if="shape.type=quad">
                <label>Radio de las esquinas <span class="unit">mm</span></label>
                <input type="number" min="0" step="0.5" data-path="shape.quad.cornerRadius" />
              </div>
              <div class="field" data-visible-if="shape.type=custom">
                <label>Ancho máximo SVG <span class="unit">mm</span></label>
                <input type="number" min="10" step="0.5" data-path="shape.custom.targetWidth" />
              </div>
              <div class="field" data-visible-if="shape.type=custom">
                <label>Fondo máximo SVG <span class="unit">mm</span></label>
                <input type="number" min="10" step="0.5" data-path="shape.custom.targetDepth" />
              </div>
              <div class="field full" data-visible-if="shape.type=custom">
                <label class="check-line"><input type="checkbox" data-path="shape.custom.preserveAspect" /> Conservar proporción del SVG</label>
              </div>
              <div class="field full" data-visible-if="shape.type=custom">
                <label class="file-button btn">Cargar borde SVG<input id="svg-file" type="file" accept="image/svg+xml,.svg" /></label>
                <div id="svg-diagnostic" class="computed-box" style="margin-top:8px">Todavía no hay un SVG cargado.</div>
              </div>
            </div>
            <div id="derived-dimensions" class="computed-box" style="margin-top:10px"></div>
          </div>
        </details>

        <details class="control-section" open>
          <summary>2 · Perfil del plato</summary>
          <div class="section-body">
            <div class="field-grid">
              <div class="field"><label>Parte curva <span class="unit">mm</span></label><input type="number" min="0.2" step="0.5" data-path="profile.curveWidth" /></div>
              <div class="field"><label>Ala recta exterior <span class="unit">mm</span></label><input type="number" min="0" step="0.5" data-path="profile.rimWidth" /></div>
              <div class="field"><label>Subida del borde <span class="unit">mm</span></label><input type="number" min="0" step="0.25" data-path="profile.rise" /></div>
              <div class="field"><label>Grosor de arcilla <span class="unit">mm</span></label><input type="number" min="0.5" step="0.25" data-path="profile.clayThickness" /></div>
              <div class="field"><label>Redondeo del canto <span class="unit">mm</span></label><input type="number" min="0" step="0.25" data-path="profile.edgeRoundWidth" /></div>
              <div class="field"><label>Espesor en el extremo <span class="unit">mm</span></label><input type="number" min="0.2" step="0.1" data-path="profile.edgeTipThickness" /></div>
              <div class="field"><label>Curva</label><select data-path="profile.curveType"><option value="cosine">Coseno suave</option><option value="smoothstep">Smoothstep</option><option value="power">Potencia ajustable</option><option value="linear">Lineal</option></select></div>
              <div class="field" data-visible-if="profile.curveType=power"><label>Exponente</label><input type="number" min="0.2" max="8" step="0.1" data-path="profile.curvePower" /></div>
              <div class="field full"><label>Compensación X/Y por contracción <span class="unit">%</span></label><input type="number" min="0" max="30" step="0.1" data-path="profile.shrinkagePercent" /></div>
            </div>
            <canvas id="profile-chart" class="profile-canvas" aria-label="Sección transversal montada de los moldes y el plato"></canvas>
          </div>
        </details>

        <details class="control-section" open>
          <summary>3 · Cuerpo de los moldes</summary>
          <div class="section-body">
            <div class="field-grid">
              <div class="field"><label>Base inferior <span class="unit">mm</span></label><input type="number" min="1" step="0.5" data-path="molds.lowerBase" /></div>
              <div class="field"><label>Techo superior <span class="unit">mm</span></label><input type="number" min="1" step="0.5" data-path="molds.upperRoof" /></div>
              <div class="field"><label>Margen exterior <span class="unit">mm</span></label><input type="number" min="0" step="0.5" data-path="molds.outerMargin" /></div>
              <div class="field"><label>Radio exterior <span class="unit">mm</span></label><input type="number" min="0" step="0.25" data-path="molds.outerEdgeRadius" /></div>
              <div class="field"><label>Separación explotada <span class="unit">mm</span></label><input type="number" min="0" step="1" data-path="view.explodedGap" /></div>
              <div class="field"><label>Calidad de malla</label><select data-path="molds.quality">${optionList(QUALITY_LEVELS, 'medium')}</select></div>
            </div>
            <div class="switch-row" style="margin-top:10px" aria-label="Piezas visibles">
              <label><input type="checkbox" data-path="view.showLower" /> Molde inferior</label>
              <label><input type="checkbox" data-path="view.showDish" /> Plato</label>
              <label><input type="checkbox" data-path="view.showUpper" /> Molde superior</label>
              <label><input type="checkbox" data-path="view.showKnob" /> Pomo</label>
            </div>
            <div class="edge-system">
              <div class="edge-system-heading">
                <div>
                  <h3>Corte y tope perimetral</h3>
                  <p>La cuchilla corta sobre la medida nominal del plato y la pared exterior guía el cierre.</p>
                </div>
                <label class="check-line edge-system-toggle">
                  <input type="checkbox" data-path="molds.edgeSystem.enabled" />
                  Activar
                </label>
              </div>
              <div class="edge-system-controls" data-visible-if="molds.edgeSystem.enabled=true">
                <div class="field-grid">
                  <div class="field full">
                    <label>Altura de pared y tope</label>
                    <select data-path="molds.edgeSystem.heightMode">
                      <option value="auto">Automática según el cierre</option>
                      <option value="manual">Manual</option>
                    </select>
                  </div>
                  <div class="field full" data-visible-if="molds.edgeSystem.heightMode=manual">
                    <label>Altura manual de pared <span class="unit">mm</span></label>
                    <input type="number" min="0.1" step="0.1" data-path="molds.edgeSystem.manualWallHeight" />
                  </div>
                  <div class="field">
                    <label>Espesor de pared <span class="unit">mm</span></label>
                    <input type="number" min="0.1" step="0.1" data-path="molds.edgeSystem.lowerWallThickness" />
                  </div>
                  <div class="field">
                    <label>Profundidad de cuchilla <span class="unit">mm</span></label>
                    <input type="number" min="0.1" step="0.1" data-path="molds.edgeSystem.cutterDepth" />
                  </div>
                  <div class="field">
                    <label>Espesor de raíz <span class="unit">mm</span></label>
                    <input type="number" min="0.05" step="0.05" data-path="molds.edgeSystem.cutterRootThickness" />
                  </div>
                  <div class="field">
                    <label>Espesor de punta <span class="unit">mm</span></label>
                    <input type="number" min="0.05" step="0.05" data-path="molds.edgeSystem.cutterTipThickness" />
                  </div>
                  <div class="field">
                    <label>Holgura lateral <span class="unit">mm</span></label>
                    <input type="number" min="0.01" step="0.01" data-path="molds.edgeSystem.lateralClearance" />
                  </div>
                  <div class="field">
                    <label>Separación inferior <span class="unit">mm</span></label>
                    <input type="number" min="0.01" step="0.01" data-path="molds.edgeSystem.cutterBottomClearance" />
                  </div>
                  <div class="field">
                    <label>Altura del bisel <span class="unit">mm</span></label>
                    <input type="number" min="0.05" step="0.05" data-path="molds.edgeSystem.cutterBevelHeight" />
                  </div>
                  <div class="field">
                    <label>Corrección del tope <span class="unit">mm</span></label>
                    <input type="number" step="0.05" data-path="molds.edgeSystem.stopOffset" />
                  </div>
                </div>
                <div class="edge-system-help" aria-label="Significado de las holguras">
                  <p><strong>Holgura lateral:</strong> juego horizontal entre la raíz de la cuchilla y la pared guía.</p>
                  <p><strong>Separación inferior:</strong> distancia vertical mínima entre la punta y el molde inferior.</p>
                  <p><strong>Tope:</strong> contacto entre la pared y el hombro superior; la punta nunca detiene el cierre.</p>
                </div>
                <div id="edge-system-effective" class="computed-box" aria-live="polite"></div>
                <div id="edge-system-diagnostics" class="edge-system-diagnostics computed-box" aria-live="polite"></div>
              </div>
            </div>
          </div>
        </details>

        <details class="control-section">
          <summary>4 · Pomo y rosca</summary>
          <div class="section-body">
            <p class="section-help">El pomo puede quedar unido al molde, eliminarse o exportarse como pieza roscada independiente.</p>
            <div class="field-grid">
              <div class="field full"><label>Tipo de pomo</label><select data-path="knob.mode"><option value="integrated">Integrado</option><option value="threaded">Desmontable con rosca</option><option value="none">Sin pomo</option></select></div>
              <div class="field" data-visible-if-not="knob.mode=none"><label>Forma</label><select data-path="knob.shape"><option value="roundedRect">Rectangular redondeado</option><option value="round">Redondo / elíptico</option></select></div>
              <div class="field" data-visible-if-not="knob.mode=none"><label>Ancho <span class="unit">mm</span></label><input type="number" min="5" step="0.5" data-path="knob.width" /></div>
              <div class="field" data-visible-if-not="knob.mode=none"><label>Profundidad <span class="unit">mm</span></label><input type="number" min="5" step="0.5" data-path="knob.depth" /></div>
              <div class="field" data-visible-if-not="knob.mode=none"><label>Altura <span class="unit">mm</span></label><input type="number" min="3" step="0.5" data-path="knob.height" /></div>
              <div class="field full" data-visible-if="knob.shape=roundedRect" data-visible-if-not="knob.mode=none"><label>Radio del pomo <span class="unit">mm</span></label><input type="number" min="0" step="0.25" data-path="knob.cornerRadius" /></div>
            </div>
            <div data-visible-if="knob.mode=threaded" style="margin-top:12px">
              <div class="field-grid">
                <div class="field"><label>Diámetro nominal <span class="unit">mm</span></label><input type="number" min="3" step="0.25" data-path="knob.thread.diameter" /></div>
                <div class="field"><label>Paso <span class="unit">mm</span></label><input type="number" min="0.6" step="0.1" data-path="knob.thread.pitch" /></div>
                <div class="field"><label>Longitud <span class="unit">mm</span></label><input type="number" min="1" step="0.25" data-path="knob.thread.length" /></div>
                <div class="field"><label>Profundidad <span class="unit">mm</span></label><input type="number" min="0.1" step="0.05" data-path="knob.thread.depth" /></div>
                <div class="field"><label>Holgura radial <span class="unit">mm</span></label><input type="number" min="0" step="0.02" data-path="knob.thread.clearance" /></div>
                <div class="field"><label>Entrada suave <span class="unit">mm</span></label><input type="number" min="0" step="0.1" data-path="knob.thread.leadIn" /></div>
                <div class="field"><label>Mano de rosca</label><select data-path="knob.thread.handedness"><option value="right">Derecha</option><option value="left">Izquierda</option></select></div>
                <div class="field"><label>Fondo mínimo <span class="unit">mm</span></label><input type="number" min="0.8" step="0.1" data-path="molds.minSocketFloor" /></div>
              </div>
              <label class="check-line inspection-toggle"><input type="checkbox" data-path="view.inspectFemaleThread" /> Inspeccionar rosca hembra</label>
              <div id="thread-result" class="computed-box" style="margin-top:10px"></div>
            </div>
          </div>
        </details>

        <details class="control-section" open>
          <summary>5 · Sellos de letras</summary>
          <div class="section-body">
            <p class="section-help">La cara se calcula después de recortar el glifo. El modo predeterminado apoya el mango en la cama y evita voladizos entre mango y cara.</p>
            <div class="field-grid">
              <div class="field"><label>Texto del sello</label><input type="text" maxlength="8" data-path="stamp.text" /></div>
              <div class="field"><label>Modo de fuente</label><select data-path="stamp.fontMode"><option value="system">Fuente del sistema</option><option value="geometric">Geométrica 5×7</option></select></div>
              <div class="field full" data-visible-if="stamp.fontMode=system"><label>Familia tipográfica</label><input type="text" list="font-families" data-path="stamp.fontFamily" /><datalist id="font-families"><option value="Arial Black"><option value="Impact"><option value="Georgia"><option value="Trebuchet MS"><option value="Verdana"><option value="Courier New"><option value="Times New Roman"></datalist></div>
              <div class="field full" data-visible-if="stamp.fontMode=system"><label class="file-button btn">Cargar TTF / OTF<input id="font-file" type="file" accept=".ttf,.otf,font/ttf,font/otf" /></label><div id="font-status" class="computed-box" style="margin-top:8px">Usando una fuente disponible en el navegador.</div></div>
              <div class="field"><label>Alto de letra <span class="unit">mm</span></label><input type="number" min="1" step="0.1" data-path="stamp.letterSize" /></div>
              <div class="field"><label>Tamaño de cara</label><select data-path="stamp.sizingMode"><option value="auto">Automático</option><option value="manual">Manual</option></select></div>
              <div class="field" data-visible-if="stamp.sizingMode=auto"><label>Margen horizontal <span class="unit">mm</span></label><input type="number" min="0" step="0.1" data-path="stamp.marginX" /></div>
              <div class="field" data-visible-if="stamp.sizingMode=auto"><label>Margen vertical <span class="unit">mm</span></label><input type="number" min="0" step="0.1" data-path="stamp.marginY" /></div>
              <div class="field"><label>Tipo de mango</label><select data-path="stamp.handleSizingMode"><option value="matchFace">Igualar a la cara</option><option value="tapered">Troncopiramidal</option><option value="manual">Manual heredado</option></select></div>
              <div class="field"><label>Altura del mango <span class="unit">mm</span></label><input type="number" min="2" step="0.5" data-path="stamp.handleHeight" /></div>
              <div class="field"><label>Orientación</label><select data-path="stamp.printOrientation"><option value="handleDown">Mango abajo</option><option value="glyphDown">Glifo abajo (heredada)</option></select></div>
              <div class="field"><label>Relieve <span class="unit">mm</span></label><input type="number" min="0.2" step="0.1" data-path="stamp.relief" /></div>
              <div class="field full"><label class="check-line"><input type="checkbox" data-path="stamp.mirror" /> Invertir una vez para que la marca en arcilla quede legible</label></div>
              <div class="field full"><label>Caracteres del juego</label><textarea data-path="stamp.alphabet"></textarea></div>
              <div class="field full"><label class="check-line"><input type="checkbox" data-path="view.showStamp" /> Mostrar sello seleccionado en el visor</label></div>
            </div>
            <div id="stamp-support-status" class="stamp-status" style="margin-top:10px"></div>
            <div id="stamp-metrics" class="stamp-metrics" aria-live="polite"></div>
            <details class="advanced-controls">
              <summary>Controles avanzados</summary>
              <div class="field-grid">
                <div class="field" data-visible-if="stamp.sizingMode=manual"><label>Cara manual X <span class="unit">mm</span></label><input type="number" min="3" step="0.25" data-path="stamp.faceWidth" /></div>
                <div class="field" data-visible-if="stamp.sizingMode=manual"><label>Cara manual Y <span class="unit">mm</span></label><input type="number" min="3" step="0.25" data-path="stamp.faceDepth" /></div>
                <div class="field" data-visible-if="stamp.handleSizingMode=manual"><label>Mango manual X <span class="unit">mm</span></label><input type="number" min="1" step="0.25" data-path="stamp.handleWidth" /></div>
                <div class="field" data-visible-if="stamp.handleSizingMode=manual"><label>Mango manual Y <span class="unit">mm</span></label><input type="number" min="1" step="0.25" data-path="stamp.handleDepth" /></div>
                <div class="field"><label>Mínimo de cara X <span class="unit">mm</span></label><input type="number" min="1" step="0.25" data-path="stamp.minFaceWidth" /></div>
                <div class="field"><label>Mínimo de cara Y <span class="unit">mm</span></label><input type="number" min="1" step="0.25" data-path="stamp.minFaceDepth" /></div>
                <div class="field" data-visible-if="stamp.handleSizingMode=tapered"><label>Agarre X <span class="unit">mm</span></label><input type="number" min="1" step="0.25" data-path="stamp.gripWidth" /></div>
                <div class="field" data-visible-if="stamp.handleSizingMode=tapered"><label>Agarre Y <span class="unit">mm</span></label><input type="number" min="1" step="0.25" data-path="stamp.gripDepth" /></div>
                <div class="field" data-visible-if="stamp.handleSizingMode=tapered"><label>Ángulo máximo <span class="unit">°</span></label><input type="number" min="1" max="89" step="1" data-path="stamp.maxOverhangAngle" /></div>
                <div class="field"><label>Espesor de cara <span class="unit">mm</span></label><input type="number" min="0.8" step="0.1" data-path="stamp.faceThickness" /></div>
                <div class="field"><label>Radio de cara <span class="unit">mm</span></label><input type="number" min="0" step="0.1" data-path="stamp.faceCornerRadius" /></div>
                <div class="field"><label>Radio del mango <span class="unit">mm</span></label><input type="number" min="0" step="0.1" data-path="stamp.handleCornerRadius" /></div>
                <div class="field"><label>Empotramiento <span class="unit">mm</span></label><input type="number" min="0" step="0.02" data-path="stamp.embed" /></div>
                <div class="field"><label>Resolución raster</label><input type="number" min="24" max="160" step="4" data-path="stamp.rasterResolution" /></div>
                <div class="field"><label>Umbral de píxel</label><input type="number" min="1" max="254" step="1" data-path="stamp.threshold" /></div>
                <div class="field full"><label class="check-line"><input type="checkbox" data-path="stamp.pixelMerge" /> Unir contactos diagonales de píxeles</label></div>
              </div>
            </details>
          </div>
        </details>

        <details class="control-section" open>
          <summary>6 · Material y peso</summary>
          <div class="section-body">
            <div class="field-grid">
              <div class="field full"><label>Material</label><select data-path="material.preset">${optionList(MATERIAL_PRESETS, 'custom')}</select></div>
              <div class="field full"><label>Nombre</label><input type="text" data-path="material.name" /></div>
              <div class="field"><label>Densidad <span class="unit">g/cm³</span></label><input type="number" min="0.1" step="0.01" data-path="material.density" /></div>
              <div class="field"><label>Margen extra <span class="unit">%</span></label><input type="number" min="0" step="0.5" data-path="material.extraPercent" /></div>
            </div>
            <div id="material-note" class="computed-box" style="margin-top:10px"></div>
            <div class="field-grid" style="margin-top:10px">
              <div class="field"><label>Masa de muestra <span class="unit">g</span></label><input type="number" min="0.1" step="0.1" data-path="material.calibrationMass" /></div>
              <div class="field"><label>Volumen medido <span class="unit">cm³</span></label><input type="number" min="0.1" step="0.1" data-path="material.calibrationVolume" /></div>
            </div>
            <div class="inline-actions"><button id="calibrate-density" class="btn">Calcular densidad</button></div>
          </div>
        </details>

        <details class="control-section" open>
          <summary>7 · Exportar</summary>
          <div class="section-body">
            <div class="field-grid one">
              <div class="field"><label>Pieza</label><select id="export-part"></select></div>
            </div>
            <div class="inline-actions">
              <button id="export-stl" class="btn primary">Pieza STL</button>
              <button id="export-3mf" class="btn primary">Pieza 3MF</button>
              <button id="export-all-3mf" class="btn">Todas en 3MF</button>
              <button id="export-all-stl" class="btn">Todas STL en ZIP</button>
            </div>
            <div class="inline-actions">
              <button id="export-stamp-set-stl" class="btn accent">Juego de sellos STL</button>
              <button id="export-stamp-set-3mf" class="btn accent">Juego de sellos 3MF</button>
            </div>
            <p class="section-help" style="margin-top:10px">STL se genera en binario. 3MF conserva unidades en milímetros y organiza las piezas sobre una bandeja virtual.</p>
          </div>
        </details>

        <div id="validation-panel" class="panel" style="padding:12px"></div>
      </aside>

      <section class="viewer-panel">
        <div class="viewer-toolbar">
          <div class="toolbar-group">
            <select data-path="view.layout" aria-label="Disposición"><option value="assembled">Montado</option><option value="exploded">Explotado</option><option value="print">Bandeja de impresión</option></select>
            <button data-camera="iso">Iso</button><button data-camera="top">Superior</button><button data-camera="front">Frontal</button><button data-camera="side">Lateral</button><button data-camera="thread" data-visible-if="knob.mode=threaded">Inspeccionar rosca</button>
          </div>
          <div class="toolbar-group">
            <label class="check-line"><input type="checkbox" data-path="view.wireframe" /> Malla</label>
            <label class="check-line"><input type="checkbox" data-path="view.showGrid" /> Rejilla</label>
            <label class="check-line"><input type="checkbox" data-path="view.showAxes" /> Ejes</label>
            <label class="check-line"><input type="checkbox" data-path="view.transparentDish" /> Plato translúcido</label>
          </div>
        </div>
        <div class="viewer-wrap">
          <div id="viewer"></div>
          <div id="viewer-loading" class="viewer-loading">Generando geometría…</div>
        </div>
        <div class="metrics-bar">
          <div class="metric"><span>Medida nominal del plato</span><strong id="metric-size">—</strong><small>mm</small></div>
          <div class="metric"><span>Volumen de arcilla</span><strong id="metric-volume">—</strong><small>cm³</small></div>
          <div class="metric"><span>Masa neta</span><strong id="metric-mass">—</strong><small>g</small></div>
          <div class="metric"><span>Masa recomendada</span><strong id="metric-mass-extra">—</strong><small>g con margen</small></div>
          <div class="metric"><span>Triángulos visibles</span><strong id="metric-triangles">—</strong><small>calidad actual</small></div>
        </div>
      </section>
    </main>
    <div id="toast-stack" class="toast-stack" aria-live="polite"></div>
  </div>
`;

let state = loadStoredState();
let model = null;
let stampPart = null;
let renderTimer = null;
let generationId = 0;
const viewer = new PlotlyViewer(document.querySelector('#viewer'));
const loading = document.querySelector('#viewer-loading');

function loadStoredState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return createInitialState();
    return migrateState(JSON.parse(stored));
  } catch {
    return createInitialState();
  }
}

function persistState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* almacenamiento opcional */ }
}

function getByPath(object, path) {
  return path.split('.').reduce((value, key) => value?.[key], object);
}

function setByPath(object, path, value) {
  const keys = path.split('.');
  let target = object;
  for (let index = 0; index < keys.length - 1; index += 1) {
    if (!target[keys[index]] || typeof target[keys[index]] !== 'object') target[keys[index]] = {};
    target = target[keys[index]];
  }
  target[keys.at(-1)] = value;
}

function inputValue(element) {
  if (element.type === 'checkbox') return element.checked;
  if (element.type === 'number') return Number(element.value);
  return element.value;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}

const EDGE_DIAGNOSTIC_PATTERN = /cuchill|pared|holgura|separación inferior|bisel|tope|cierre|perimetral|offset|autointersec|envolvente exterior|raíz|punta/i;

function formatMillimeters(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toFixed(2)} mm` : '—';
}

function uniqueMessages(messages) {
  return [...new Set((messages || []).filter(Boolean).map((message) => String(message)))];
}

function updateEdgeSystemReadout(effective = deriveEdgeSystem(state)) {
  const panel = document.querySelector('#edge-system-effective');
  if (!panel) return;
  if (!effective?.enabled) {
    panel.innerHTML = '<strong>Sistema desactivado.</strong> La geometría de los moldes permanece sin pared ni cuchilla perimetral.';
    return;
  }
  panel.innerHTML = `
    <div class="edge-effective-grid">
      <div><span>Altura efectiva de pared</span><strong>${formatMillimeters(effective.wallHeight)}</strong></div>
      <div><span>Profundidad efectiva de cuchilla</span><strong>${formatMillimeters(effective.cutterDepth)}</strong></div>
      <div><span>Holgura inferior real</span><strong>${formatMillimeters(effective.actualBottomClearance)}</strong></div>
      <div><span>Expansión exterior radial</span><strong>${formatMillimeters(effective.outerExpansion)}</strong></div>
    </div>
  `;
}

function updateEdgeSystemDiagnostics(errors = [], warnings = [], effective = deriveEdgeSystem(state), pending = false) {
  const panel = document.querySelector('#edge-system-diagnostics');
  if (!panel) return;
  if (!effective?.enabled) {
    panel.className = 'edge-system-diagnostics computed-box';
    panel.innerHTML = '<strong>Sin mecanismo perimetral.</strong> Actívalo para comprobar pared, cuchilla y tope.';
    return;
  }

  const allErrors = uniqueMessages(errors);
  const edgeErrors = allErrors.filter((message) => EDGE_DIAGNOSTIC_PATTERN.test(message));
  const edgeWarnings = uniqueMessages(warnings).filter((message) => EDGE_DIAGNOSTIC_PATTERN.test(message));
  if (allErrors.length && !edgeErrors.length) {
    edgeErrors.push('El mecanismo no puede actualizarse hasta corregir los errores generales del diseño.');
  }

  if (edgeErrors.length) {
    panel.className = 'edge-system-diagnostics error-box';
    panel.innerHTML = `<strong>No se puede construir el corte perimetral</strong><br>${edgeErrors.map(escapeHtml).join('<br>')}`;
  } else if (edgeWarnings.length) {
    panel.className = 'edge-system-diagnostics warning-box';
    panel.innerHTML = `<strong>Mecanismo generado con ajustes</strong><br>${edgeWarnings.map(escapeHtml).join('<br>')}`;
  } else if (pending) {
    panel.className = 'edge-system-diagnostics computed-box';
    panel.innerHTML = '<strong>Comprobando el mecanismo…</strong> Se verificarán los contornos antes de permitir la exportación.';
  } else {
    panel.className = 'edge-system-diagnostics ok-box';
    panel.innerHTML = '<strong>Mecanismo válido.</strong> La pared, la cuchilla y el tope se han generado sin avisos.';
  }
}

function updateEdgeSystemPresentation(effective, errors = [], warnings = [], pending = false) {
  updateEdgeSystemReadout(effective);
  updateEdgeSystemDiagnostics(errors, warnings, effective, pending);
}

function showToast(message, type = '') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.querySelector('#toast-stack').appendChild(toast);
  setTimeout(() => toast.remove(), 3600);
}

function setBusy(busy, text = 'Generando geometría…') {
  loading.textContent = text;
  loading.classList.toggle('hidden', !busy);
}

function conditionMatches(expression) {
  const [path, expected] = expression.split('=');
  return String(getByPath(state, path)) === expected;
}

function syncConditionalVisibility() {
  document.querySelectorAll('[data-visible-if], [data-visible-if-not]').forEach((element) => {
    const required = !element.dataset.visibleIf || conditionMatches(element.dataset.visibleIf);
    const permitted = !element.dataset.visibleIfNot || !conditionMatches(element.dataset.visibleIfNot);
    element.classList.toggle('hidden', !(required && permitted));
  });
}

function syncInputs() {
  document.querySelectorAll('[data-path]').forEach((element) => {
    const value = getByPath(state, element.dataset.path);
    if (element.type === 'checkbox') element.checked = Boolean(value);
    else if (value !== undefined && value !== null) element.value = value;
  });
  document.querySelector('#preset-select').value = state.preset in PRESETS ? state.preset : 'sketch110';
  syncConditionalVisibility();
  const dims = deriveDimensions(state);
  document.querySelector('#derived-dimensions').innerHTML = `Exterior calculado: <strong>${dims.width.toFixed(1)} × ${dims.depth.toFixed(1)} mm</strong>. Zona curva radial: ${dims.curve.toFixed(1)} mm; ala exterior: ${dims.rim.toFixed(1)} mm.`;
  document.querySelector('#svg-diagnostic').textContent = state.shape.custom.diagnostic || (state.shape.custom.sourceName ? `SVG cargado: ${state.shape.custom.sourceName}` : 'Todavía no hay un SVG cargado.');
  document.querySelector('#font-status').textContent = state.stamp.customFontName
    ? `Fuente cargada para esta sesión: ${state.stamp.customFontName}`
    : `Familia solicitada: ${state.stamp.fontFamily}. Si no está instalada, el navegador usará una alternativa.`;
  const materialPreset = MATERIAL_PRESETS[state.material.preset] ?? MATERIAL_PRESETS.custom;
  document.querySelector('#material-note').innerHTML = `<strong>${escapeHtml(state.material.name)}</strong> · ${escapeHtml(materialPreset.note)}`;
  const effective = deriveEdgeSystem(state);
  updateEdgeSystemReadout(effective);
  if (!effective.enabled) updateEdgeSystemDiagnostics([], [], effective);
}

function updateValidation(errors, warnings) {
  const panel = document.querySelector('#validation-panel');
  const geometryExportIds = [
    '#export-stl', '#export-3mf', '#export-all-3mf', '#export-all-stl',
    '#export-stamp-set-stl', '#export-stamp-set-3mf',
  ];
  geometryExportIds.forEach((selector) => {
    const button = document.querySelector(selector);
    if (button) button.disabled = errors.length > 0;
  });
  if (errors.length) {
    panel.className = 'panel error-box';
    panel.innerHTML = `<strong>Corrige el diseño</strong><br>${errors.map(escapeHtml).join('<br>')}`;
  } else if (warnings.length) {
    panel.className = 'panel warning-box';
    panel.innerHTML = `<strong>Diseño generado con avisos</strong><br>${warnings.map(escapeHtml).join('<br>')}`;
  } else {
    panel.className = 'panel ok-box';
    panel.innerHTML = '<strong>Diseño válido</strong><br>Las piezas se han generado sin avisos geométricos.';
  }
}

function allCurrentParts() {
  if (!model) return [];
  const parts = Object.values(model.parts);
  if (stampPart) parts.push(stampPart);
  return parts;
}

function updateExportSelect() {
  const select = document.querySelector('#export-part');
  const previous = select.value;
  select.innerHTML = allCurrentParts().map((part) => `<option value="${part.id}">${escapeHtml(part.label)}</option>`).join('');
  if ([...select.options].some((option) => option.value === previous)) select.value = previous;
}

function updateMetrics() {
  if (!model) return;
  const clayVolume = model.metrics.dish.volumeCm3;
  const mass = clayVolume * state.material.density;
  const recommended = mass * (1 + state.material.extraPercent / 100);
  document.querySelector('#metric-size').textContent = `${model.dimensions.width.toFixed(1)} × ${model.dimensions.depth.toFixed(1)}`;
  document.querySelector('#metric-volume').textContent = clayVolume.toFixed(2);
  document.querySelector('#metric-mass').textContent = mass.toFixed(1);
  document.querySelector('#metric-mass-extra').textContent = recommended.toFixed(1);
  const visibleIds = ['lower', 'dish', 'upper', 'knob'].filter((id) => state.view[`show${id[0].toUpperCase()}${id.slice(1)}`] !== false);
  let triangles = visibleIds.reduce((sum, id) => sum + (model.metrics[id]?.triangles || 0), 0);
  if (state.view.showStamp && stampPart) triangles += stampPart.meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0);
  document.querySelector('#metric-triangles').textContent = Math.round(triangles).toLocaleString('es-ES');
  const thread = state.knob.thread;
  const requestedLength = thread.length;
  const effectiveLength = model.assembly.actualThreadLength;
  const lengthLimited = effectiveLength < requestedLength - 1e-6;
  const handedness = thread.handedness === 'left' ? 'izquierda' : 'derecha';
  const inspectionVisibility = !state.view.inspectFemaleThread
    ? ''
    : state.view.showUpper === false
      ? '<br><strong>Inspección no visible:</strong> el molde superior está oculto por el filtro de piezas.'
      : state.view.layout === 'print'
        ? '<br><strong>Inspección en espera:</strong> cambia a la vista explotada o montada; la bandeja no añade ayudas visuales.'
        : '<br>La superficie naranja representa solo el vacío del alojamiento y no se exporta.';
  document.querySelector('#thread-result').innerHTML = state.knob.mode === 'threaded'
    ? `Diámetro nominal: <strong>${thread.diameter.toFixed(2)} mm</strong> · Paso: ${thread.pitch.toFixed(2)} mm · Profundidad: ${thread.depth.toFixed(2)} mm · Holgura radial: ${thread.clearance.toFixed(2)} mm.<br>Longitud solicitada: ${requestedLength.toFixed(2)} mm · Longitud efectiva: <strong>${effectiveLength.toFixed(2)} mm</strong> · Sentido: ${handedness}.<br>Espesor bajo el alojamiento: <strong>${model.assembly.socketFloor.toFixed(2)} mm</strong> (mínimo configurado: ${model.assembly.minSocketFloor.toFixed(2)} mm).${lengthLimited ? `<br><strong>Longitud limitada:</strong> se redujo para conservar el fondo mínimo; valor final ${effectiveLength.toFixed(2)} mm.` : ''}${inspectionVisibility}`
    : 'Activa el pomo desmontable para generar rosca macho y alojamiento hembra.';
  const stampMetrics = stampPart?.stampGeometry;
  if (stampMetrics) {
    const orientation = stampMetrics.printOrientation === 'handleDown' ? 'Mango abajo' : 'Glifo abajo';
    const metricItems = [
      ['Glifo efectivo', `${stampMetrics.glyphWidth.toFixed(2)} × ${stampMetrics.glyphDepth.toFixed(2)} mm`],
      ['Cara efectiva', `${stampMetrics.faceWidth.toFixed(2)} × ${stampMetrics.faceDepth.toFixed(2)} mm`],
      ['Unión del mango', `${stampMetrics.joinWidth.toFixed(2)} × ${stampMetrics.joinDepth.toFixed(2)} mm`],
      ['Agarre en cama', `${stampMetrics.gripWidth.toFixed(2)} × ${stampMetrics.gripDepth.toFixed(2)} mm`],
      ['Ángulo real máximo', `${stampMetrics.actualOverhangAngle.toFixed(1)}°`],
      ['Transición', `${stampMetrics.transitionHeight.toFixed(2)} mm`],
      ['Altura total', `${stampMetrics.totalHeight.toFixed(2)} mm`],
      ['Volumen aproximado', `${(stampMetrics.volumeMm3 / 1000).toFixed(2)} cm³`],
      ['Orientación', orientation],
    ];
    document.querySelector('#stamp-metrics').innerHTML = metricItems
      .map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`)
      .join('');
    const status = document.querySelector('#stamp-support-status');
    status.className = `stamp-status ${stampMetrics.supportless ? 'ok-box' : 'warning-box'}`;
    status.innerHTML = stampMetrics.supportless
      ? '<strong>Preparado para imprimir sin soportes</strong><br>La unión no deja un voladizo oculto.'
      : `<strong>Revisa el soporte de la cara</strong><br>${escapeHtml(stampPart.warnings[0] || 'La configuración manual crea un escalón exterior.')}`;
  }
  updateEdgeSystemReadout(model.edgeSystem?.effective ?? deriveEdgeSystem(state));
  drawProfileChart(document.querySelector('#profile-chart'), state, model.edgeSystem);
}

async function renderViewerOnly() {
  if (!model) return;
  try {
    await viewer.render(model, state, stampPart);
    updateMetrics();
  } catch (error) {
    showToast(`No se pudo actualizar el visor: ${error.message}`, 'error');
  }
}

function scheduleGeneration(delay = 130) {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => regenerate(), delay);
}

async function regenerate() {
  const currentId = ++generationId;
  setBusy(true);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const validation = validateState(state);
  if (validation.errors.length) {
    updateValidation(validation.errors, validation.warnings);
    updateEdgeSystemPresentation(
      deriveEdgeSystem(state),
      validation.errors,
      validation.warnings,
    );
    setBusy(false);
    return;
  }
  try {
    const nextModel = generateMoldModel(state);
    const nextStamp = createStampPart(state);
    if (currentId !== generationId) return;
    model = nextModel;
    stampPart = nextStamp;
    const warnings = [...new Set([...validation.warnings, ...nextModel.warnings, ...nextStamp.warnings])];
    updateValidation([], warnings);
    updateEdgeSystemPresentation(
      nextModel.edgeSystem?.effective ?? deriveEdgeSystem(state),
      [],
      warnings,
    );
    updateExportSelect();
    updateMetrics();
    await viewer.render(model, state, stampPart);
    persistState();
  } catch (error) {
    updateValidation([error.message], validation.warnings);
    updateEdgeSystemPresentation(
      deriveEdgeSystem(state),
      [error.message],
      validation.warnings,
    );
    showToast(error.message, 'error');
  } finally {
    if (currentId === generationId) setBusy(false);
  }
}

function applyMaterialPreset(id) {
  const preset = MATERIAL_PRESETS[id];
  if (!preset || id === 'custom') return;
  state.material.density = preset.density;
  state.material.name = preset.name || preset.label.replace(/ · .*/, '');
}

function markDesignAsCustom(path) {
  if (path === 'projectName' || path.startsWith('view.') || path.startsWith('material.')) return;
  state.preset = 'custom';
}

document.addEventListener('input', (event) => {
  const element = event.target.closest('[data-path]');
  if (!element) return;
  const path = element.dataset.path;
  setByPath(state, path, inputValue(element));
  markDesignAsCustom(path);
  if (path === 'material.preset') applyMaterialPreset(state.material.preset);
  syncInputs();
  if (path.startsWith('molds.edgeSystem.')) {
    const effective = deriveEdgeSystem(state);
    updateEdgeSystemDiagnostics([], effective.warnings, effective, true);
  }
  if (path === 'projectName') {
    persistState();
    return;
  }
  if (path.startsWith('material.')) {
    persistState();
    updateMetrics();
    return;
  }
  if (path.startsWith('view.')) {
    persistState();
    renderViewerOnly();
    return;
  }
  scheduleGeneration(path.startsWith('stamp.') ? 80 : 130);
});

document.addEventListener('change', (event) => {
  const element = event.target.closest('[data-path]');
  if (!element) return;
  const path = element.dataset.path;
  setByPath(state, path, inputValue(element));
  markDesignAsCustom(path);
  if (path === 'material.preset') applyMaterialPreset(state.material.preset);
  syncInputs();
  if (path.startsWith('molds.edgeSystem.')) {
    const effective = deriveEdgeSystem(state);
    updateEdgeSystemDiagnostics([], effective.warnings, effective, true);
  }
  if (path.startsWith('material.')) {
    persistState();
    updateMetrics();
  } else if (path.startsWith('view.')) renderViewerOnly();
  else scheduleGeneration(20);
});

document.querySelector('#preset-select').addEventListener('change', (event) => {
  state = applyPreset(state, event.target.value);
  syncInputs();
  scheduleGeneration(10);
});

document.querySelector('#reset-design').addEventListener('click', () => {
  state = createInitialState();
  syncInputs();
  scheduleGeneration(10);
  showToast('Diseño restablecido al croquis original.');
});

document.querySelector('#save-design').addEventListener('click', () => exportDesignJson(state));
document.querySelector('#import-design-button').addEventListener('click', () => document.querySelector('#import-design').click());
document.querySelector('#import-design').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    state = migrateState(parsed);
    syncInputs();
    scheduleGeneration(10);
    showToast(`Diseño abierto: ${file.name}`);
  } catch (error) {
    showToast(`No se pudo abrir el diseño: ${error.message}`, 'error');
  } finally {
    event.target.value = '';
  }
});

document.querySelector('#svg-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    setBusy(true, 'Analizando SVG…');
    const text = await file.text();
    const parsed = parseSvgText(text, 512);
    state.shape.custom.polygon = parsed.polygon;
    state.shape.custom.sourceSvg = text;
    state.shape.custom.sourceName = file.name;
    state.shape.custom.diagnostic = parsed.diagnostic;
    state.shape.type = 'custom';
    state.preset = 'custom';
    syncInputs();
    await regenerate();
    showToast(`Contorno SVG cargado: ${file.name}`);
  } catch (error) {
    showToast(`SVG no válido: ${error.message}`, 'error');
  } finally {
    event.target.value = '';
    setBusy(false);
  }
});

document.querySelector('#font-file').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    setBusy(true, 'Cargando fuente…');
    const family = `ClayUserFont-${Date.now()}`;
    const buffer = await file.arrayBuffer();
    const font = new FontFace(family, buffer);
    await font.load();
    document.fonts.add(font);
    state.stamp.fontMode = 'system';
    state.stamp.fontFamily = family;
    state.stamp.customFontName = file.name;
    state.preset = 'custom';
    syncInputs();
    await regenerate();
    showToast(`Fuente cargada: ${file.name}`);
  } catch (error) {
    showToast(`No se pudo cargar la fuente: ${error.message}`, 'error');
  } finally {
    event.target.value = '';
    setBusy(false);
  }
});

document.querySelector('#calibrate-density').addEventListener('click', () => {
  const mass = Number(state.material.calibrationMass);
  const volume = Number(state.material.calibrationVolume);
  if (!(mass > 0 && volume > 0)) {
    showToast('Masa y volumen deben ser positivos.', 'error');
    return;
  }
  state.material.preset = 'custom';
  state.material.density = mass / volume;
  syncInputs();
  persistState();
  updateMetrics();
  showToast(`Densidad calibrada: ${state.material.density.toFixed(3)} g/cm³`);
});

document.querySelectorAll('[data-camera]').forEach((button) => {
  button.addEventListener('click', () => viewer.setCamera(button.dataset.camera));
});

function selectedPart() {
  const id = document.querySelector('#export-part').value;
  return allCurrentParts().find((part) => part.id === id);
}

document.querySelector('#export-stl').addEventListener('click', () => {
  const part = selectedPart();
  if (part) exportPartStl(part, state.projectName);
});

document.querySelector('#export-3mf').addEventListener('click', async () => {
  const part = selectedPart();
  if (!part) return;
  try { await exportPart3mf(part, state.projectName); } catch (error) { showToast(error.message, 'error'); }
});

document.querySelector('#export-all-3mf').addEventListener('click', async () => {
  try {
    setBusy(true, 'Preparando 3MF…');
    await exportParts3mf(allCurrentParts(), state.projectName);
  } catch (error) { showToast(error.message, 'error'); } finally { setBusy(false); }
});

document.querySelector('#export-all-stl').addEventListener('click', async () => {
  try {
    setBusy(true, 'Preparando STL…');
    await exportPartsStlZip(allCurrentParts(), state.projectName);
  } catch (error) { showToast(error.message, 'error'); } finally { setBusy(false); }
});

document.querySelector('#export-stamp-set-stl').addEventListener('click', async () => {
  try {
    setBusy(true, 'Generando juego de sellos…');
    const set = createStampSet(state);
    await exportPartsStlZip(set, `${state.projectName}-sellos`);
  } catch (error) { showToast(error.message, 'error'); } finally { setBusy(false); }
});

document.querySelector('#export-stamp-set-3mf').addEventListener('click', async () => {
  try {
    setBusy(true, 'Generando juego de sellos…');
    const set = createStampSet(state);
    await exportParts3mf(set, `${state.projectName}-sellos`);
  } catch (error) { showToast(error.message, 'error'); } finally { setBusy(false); }
});

window.addEventListener('beforeunload', persistState);

syncInputs();
regenerate();
