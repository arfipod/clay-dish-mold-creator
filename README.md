# clay-dish-mold-creator

Aplicación web estática para diseñar de forma paramétrica moldes de platos de cerámica, un pomo integrado o roscado y sellos tipográficos. Incluye visor 3D, cálculo de volumen y masa de arcilla, exportación STL/3MF y un modo experimental para usar una silueta SVG como borde del plato.

> El nombre del repositorio conserva exactamente `clay-dish-mold-creator`, tal como se solicitó.

![Vista de la aplicación](docs/app-preview.png)

## Abrir la aplicación

No necesita instalar dependencias ni compilar. Desde la carpeta del repositorio:

```bash
python3 -m http.server 5173
```

Abre `http://localhost:5173` en un navegador moderno. También puede publicarse directamente como sitio estático, por ejemplo mediante GitHub Pages.

No conviene abrir `index.html` con doble clic: los módulos ES necesitan un servidor HTTP local. El comando anterior es suficiente.

## Funcionalidad

### Geometría del plato

- Plato redondo con diámetro paramétrico de la zona central plana.
- Plato cuadrangular con ancho, fondo y radio de esquinas.
- Contorno SVG experimental, escalable con o sin conservación de proporción.
- Longitud de la transición curva y del ala exterior recta.
- Elevación del borde, grosor nominal de arcilla, adelgazamiento/redondeo del canto y espesor final del extremo.
- Curva de perfil lineal, cosenoidal, smoothstep o potencia ajustable.
- Compensación X/Y por contracción.
- Vista de la sección transversal en tiempo real.

### Moldes y pomo

- Molde inferior y molde superior independientes.
- Base inferior, techo superior, margen exterior y redondeo de aristas.
- Pomo rectangular redondeado o redondo/elíptico.
- Pomo integrado, sin pomo o desmontable.
- Rosca paramétrica: diámetro, paso, longitud, profundidad, holgura, entrada, mano derecha/izquierda y fondo mínimo del alojamiento.
- El sistema acorta automáticamente la rosca si hiciera falta para conservar material en el fondo del molde superior.

### Sellos

- Texto corto o carácter individual.
- Fuente instalada en el sistema, fuente TTF/OTF cargada en la sesión o alfabeto geométrico 5×7.
- Inversión horizontal para que la impresión en arcilla quede legible.
- Cara, mango, radios, altura de letra, relieve, empotramiento, resolución y umbral paramétricos.
- Exportación del sello actual o de un juego completo de caracteres.
- Los glifos se convierten en una extrusión cerrada y apta para laminado.

### Volumen y masa

La aplicación calcula el volumen cerrado del plato de arcilla a partir de la malla:

```text
masa neta [g] = volumen [cm³] × densidad [g/cm³]
masa recomendada = masa neta × (1 + margen extra / 100)
```

Incluye un preajuste específico de CARIOCA Déco Clay y varios materiales genéricos, todos únicamente como orientación. Para una medida fiable, pesa una muestra de tu material, mide su volumen y usa el bloque **Calcular densidad**. La información pública de CARIOCA Déco Clay no aporta una densidad de trabajo, por lo que su valor inicial es una estimación. La humedad, formulación, aire atrapado y lote pueden cambiar mucho el resultado.

### Visor y exportación

- Visor 3D interactivo con órbita, zoom y vistas isométrica, superior, frontal y lateral.
- Disposición montada, explotada o sobre bandeja de impresión.
- Visibilidad independiente de molde inferior, plato, molde superior, pomo y sello.
- Modo de malla, rejilla, ejes y plato translúcido.
- Exportación individual en STL binario o 3MF.
- Exportación de todas las piezas en un 3MF o en un ZIP con STL separados.
- Exportación del juego de sellos en 3MF o ZIP de STL.
- Guardado y apertura de parámetros mediante JSON.

## Medidas interpretadas del croquis original

El preajuste **Croquis original · Ø110 mm** parte de estas medidas:

| Parámetro | Valor |
|---|---:|
| Diámetro exterior del plato | 110 mm |
| Zona central plana | Ø60 mm |
| Transición curva | 20 mm por lado |
| Ala exterior recta | 5 mm por lado |
| Elevación del borde | 5 mm |
| Grosor de arcilla | 5 mm |
| Base del molde inferior | 10 mm |
| Techo del molde superior | 5 mm |
| Pomo | 23 × 23 × 20 mm |
| Mango del sello | 5 × 5 × 20 mm |
| Cara inicial del sello | 9 × 9 × 2 mm |
| Relieve inicial | 2 mm |

La suma radial es `60 + 2 × 20 + 2 × 5 = 110 mm`. Las cotas de la cara del sello no estaban completamente definidas en el dibujo, por lo que se dejaron como parámetros editables.

## Uso recomendado

1. Selecciona un preajuste y ajusta la forma y el perfil.
2. Comprueba la sección transversal y las dimensiones exteriores calculadas.
3. Configura el grosor del molde y el pomo.
4. Ajusta la densidad real del material y consulta la masa recomendada.
5. Revisa las piezas en vista explotada y después en **Bandeja de impresión**.
6. Empieza con calidad **Borrador** o **Media** y cambia a **Alta/Ultra** únicamente para la exportación final.
7. Exporta cada pieza y comprueba el STL/3MF en tu laminador antes de imprimir.

## SVG experimental

El importador elige el elemento geométrico de mayor superficie aparente entre `path`, `polygon`, `polyline`, `rect`, `circle` y `ellipse`.

Para obtener mejores resultados, el SVG debe contener:

- una sola silueta cerrada;
- sin agujeros interiores;
- sin autointersecciones;
- una forma aproximadamente estrellada respecto al centro;
- curvas convertidas en un `path` cerrado cuando el editor lo permita.

Los demás elementos se ignoran. Los contornos con concavidades muy estrechas pueden necesitar simplificación porque los offsets interiores de la zona curva pueden autointersectarse. La aplicación aplica un offset radial de seguridad y muestra un aviso cuando lo detecta.

Hay un archivo de ejemplo en `examples/borde-flor.svg`.

## Calidad de malla

| Nivel | Uso recomendado |
|---|---|
| Borrador | Ajustes rápidos y equipos modestos |
| Media | Trabajo habitual y previsualización |
| Alta | Exportación final normal |
| Ultra | Curvas muy suaves; archivos y cálculo más pesados |

El visor regenera la geometría después de cada cambio. Un contorno SVG complejo, una rosca larga o una fuente rasterizada a mucha resolución pueden aumentar notablemente el número de triángulos.

## Fuentes personalizadas

La fuente TTF/OTF se carga únicamente en la memoria del navegador. No se sube a ningún servidor, no se incluye en el ZIP de exportación y no se incrusta en el JSON del diseño. Al volver a abrir el proyecto, carga de nuevo el archivo de fuente para reproducir exactamente el mismo sello.

La representación de una fuente del sistema puede cambiar entre ordenadores. Para resultados repetibles, usa la misma fuente cargada o el modo geométrico 5×7.

## Estructura del repositorio

```text
.
├── index.html
├── src/
│   ├── geometry/       # contornos, perfiles, moldes, rosca y sellos
│   ├── exporters.js    # STL, 3MF, ZIP y JSON
│   ├── viewer.js       # visor Plotly 3D
│   ├── state.js        # parámetros, preajustes y validación
│   └── main.js         # interfaz y coordinación
├── vendor/             # Plotly y JSZip incluidos para uso local
├── tests/              # pruebas geométricas y de exportación
├── examples/           # SVG y diseño de muestra
├── docs/               # croquis, decisiones y modelo geométrico
└── reference/          # OpenSCAD de referencia
```

## Pruebas

Requiere Node.js para ejecutar las pruebas, pero no para usar la aplicación:

```bash
npm test
npm run check
```

Las pruebas verifican dimensiones, volumen, preajustes, mallas cerradas, sellos, cabecera STL y estructura XML 3MF.

## Publicación en GitHub Pages

El flujo `.github/workflows/pages.yml` publica el repositorio como sitio estático cuando se hace `push` a `main`. En la configuración del repositorio, selecciona **GitHub Actions** como origen de Pages.

## Limitaciones técnicas

- El modo SVG es experimental y no implementa operaciones booleanas generales ni agujeros.
- La rosca es una aproximación triangular imprimible, no un perfil normalizado ISO de ingeniería.
- STL no almacena unidades; la aplicación genera coordenadas en milímetros y los laminadores habituales deben interpretarlas como mm.
- Los archivos 3MF generados contienen geometría y unidades, pero no perfiles de impresora ni parámetros del laminador.
- El cálculo de masa es geométrico; no compensa automáticamente textura, porosidad, compresión manual o pérdida de humedad.
- La aplicación ayuda a diseñar, pero conviene validar espesores, holguras y resistencia con una impresión de prueba.

## Privacidad y funcionamiento sin conexión

Toda la geometría se genera en el navegador. Los SVG, fuentes y JSON se leen localmente y no se envían a un servicio remoto. Plotly y JSZip están incluidos en `vendor/`, de modo que la aplicación puede funcionar sin conexión una vez descargado el repositorio.

## Licencia

Código del proyecto bajo licencia MIT. Consulta `THIRD_PARTY_NOTICES.md` y `vendor/LICENSES/` para las bibliotecas incluidas.
