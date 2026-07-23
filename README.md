# clay-dish-mold-creator

A static web application for parametrically designing ceramic plate molds, an integrated or threaded knob, and typographic stamps. It includes a 3D viewer, clay volume and mass calculation, STL/3MF export, and an experimental mode to use an SVG silhouette as the plate border.

![Application view](docs/app-preview.png)

## Open the application

No dependencies to install and no build step required. From the repository folder:

```bash
python3 -m http.server 5173
```

Open `http://localhost:5173` in a modern browser. It can also be published directly as a static site; the project is deployed on Vercel at https://clay-dish-mold-creator.vercel.app/.

Do not open `index.html` by double-clicking: ES modules require a local HTTP server. The command above is sufficient.

## Features

### Plate geometry

- Round plate with a parametric diameter for the flat central area.
- Square plate with width, depth and corner radius.
- Experimental SVG outline, scalable with or without preserving proportions.
- Length of the curved transition and of the straight outer rim.
- Rim elevation, nominal clay thickness, edge thinning/rounding and final edge thickness.
- Linear, cosine, smoothstep or adjustable-power profile curve.
- X/Y shrinkage compensation.
- Real-time cross-section view.

### Molds and knob

- Independent lower and upper molds.
- Lower base, upper roof, outer margin and edge rounding.
- Optional perimeter guide wall, descending cutter and positive closing stop.
- Rounded rectangular or round/elliptical knob.
- Integrated knob, no knob or detachable.
- Parametric thread: diameter, pitch, length, depth, clearance, lead-in, left/right hand and minimum housing floor.
- The system automatically shortens the thread when needed to preserve material in the upper mold floor.

### Perimeter cutter and closing stop

The optional **Corte y tope perimetral** mechanism keeps the nominal dish outline as the cutting line. The inner face of the upper cutter is placed on that line and its printable thickness grows outwards, so enabling it does not make the dish smaller. A wall integrated into the lower mold sits farther out, guides the two printed parts and contacts a real shoulder in the upper mold at the final closing height. The cutter tip keeps a separate vertical clearance from the lower mold and is never used as the mechanical stop.

The mechanism is disabled in `DEFAULT_STATE` for compatibility and is enabled by the **Original sketch · Ø110 mm** preset.

| Parameter | Meaning | Ø110 initial value |
|---|---|---:|
| `enabled` | Generates the complete wall, cutter and stop | `true` in this preset |
| `heightMode` | Uses the edge gap (`auto`) or a manual wall height | `auto` |
| `manualWallHeight` | Wall height used in manual mode | 5.00 mm |
| `lowerWallThickness` | Radial thickness of the lower guide wall | 2.00 mm |
| `cutterDepth` | Requested descent from the upper stop shoulder | 4.50 mm |
| `cutterRootThickness` | Cutter thickness at its root | 1.60 mm |
| `cutterTipThickness` | Printable cutting-tip thickness | 0.60 mm |
| `lateralClearance` | Horizontal gap between cutter root and guide wall | 0.30 mm |
| `cutterBottomClearance` | Minimum vertical gap between tip and lower mold | 0.25 mm |
| `cutterBevelHeight` | Height of the root-to-tip transition | 1.00 mm |
| `stopOffset` | Intentional correction of the closing-stop height | 0.00 mm |

The three adjustments are independent: **lateral clearance** controls sliding and centering, **bottom clearance** prevents the blade tip from touching the lower mold, and the **stop** is the wall-to-shoulder contact that fixes the final closure. If the requested cutter depth would violate the bottom clearance, the application shortens it and reports the effective value.

FDM dimensions depend on extrusion width, material, shrinkage and machine calibration. The 0.30 mm lateral value is a practical starting point, not a universal fit; print a short perimeter test and tune it for the intended printer and orientation. Very thin tips may be fragile even when the slicer accepts them.

### Stamps

- Short text or a single character.
- System-installed font, a session-loaded TTF/OTF font, or the 5×7 geometric alphabet.
- Horizontal mirroring so the print on clay reads correctly.
- Parametric face, handle, radii, letter height, relief, embedding, resolution and threshold.
- Export of the current stamp or a full character set.
- Glyphs are converted into a closed extrusion suitable for slicing.

### Volume and mass

The application computes the closed volume of the clay plate from the mesh:

```text
net mass [g] = volume [cm³] × density [g/cm³]
recommended mass = net mass × (1 + extra margin / 100)
```

It includes a specific CARIOCA Déco Clay preset and several generic materials, all for guidance only. For a reliable measurement, weigh a sample of your material, measure its volume and use the **Calculate density** block. Public information for CARIOCA Déco Clay does not provide a working density, so its initial value is an estimate. Moisture, formulation, trapped air and batch can significantly change the result.

### Viewer and export

- Interactive 3D viewer with orbit, zoom and isometric, top, front and side views.
- Assembled, exploded or on-print-tray layout.
- Independent visibility of lower mold, plate, upper mold, knob and stamp.
- Mesh mode, grid, axes and translucent plate.
- Individual export as binary STL or 3MF.
- Export of all parts into a single 3MF or a ZIP with separate STLs.
- Export of the stamp set as 3MF or a ZIP of STLs.
- Save and open parameters via JSON.

## Interpreted measurements from the original sketch

The **Original sketch · Ø110 mm** preset is based on these measurements:

| Parameter | Value |
|---|---:|
| Outer plate diameter | 110 mm |
| Flat central area | Ø60 mm |
| Curved transition | 20 mm per side |
| Straight outer rim | 5 mm per side |
| Rim elevation | 5 mm |
| Clay thickness | 5 mm |
| Lower mold base | 10 mm |
| Upper mold roof | 5 mm |
| Lower perimeter wall | 5 mm automatically, 2 mm thick |
| Cutter | 4.5 mm requested depth, 1.6/0.6 mm root/tip |
| Perimeter clearances | 0.30 mm lateral, 0.25 mm minimum below the tip |
| Knob | 23 × 23 × 20 mm |
| Stamp handle | 5 × 5 × 20 mm |
| Initial stamp face | 9 × 9 × 2 mm |
| Initial relief | 2 mm |

The radial sum is `60 + 2 × 20 + 2 × 5 = 110 mm`. The dimensions of the stamp face were not fully defined in the drawing, so they were left as editable parameters.

## Recommended use

1. Select a preset and adjust the shape and profile.
2. Check the cross-section and the calculated outer dimensions.
3. Configure the mold thickness and the knob.
4. Adjust the real density of the material and check the recommended mass.
5. Review the parts in exploded view and then in **Print tray**.
6. Start with **Draft** or **Medium** quality and switch to **High/Ultra** only for the final export.
7. Export each part and check the STL/3MF in your slicer before printing.

## Experimental SVG

The importer picks the geometric element with the largest apparent area among `path`, `polygon`, `polyline`, `rect`, `circle` and `ellipse`.

For best results, the SVG should contain:

- a single closed silhouette;
- no interior holes;
- no self-intersections;
- a shape that is approximately star-shaped with respect to the center;
- curves converted into a closed `path` when the editor allows it.

Other elements are ignored. Contours with very narrow concavities may need simplification because the inner offsets of the curved area can self-intersect. The application applies a safe radial offset and shows a warning when it detects this.

When the perimeter cutter is enabled, its outward offsets must preserve the configured clearances exactly. For that reason, an SVG that needs the radial safety fallback, produces crossed/nested offsets, or is not sufficiently star-shaped is rejected with a visible error instead of exporting a potentially corrupt wall or cutter. The same SVG can still be used with the perimeter mechanism disabled when the base dish offsets remain viable.

There is a sample file at `examples/borde-flor.svg`.

## Mesh quality

| Level | Recommended use |
|---|---|
| Draft | Quick adjustments and modest hardware |
| Medium | Regular work and preview |
| High | Normal final export |
| Ultra | Very smooth curves; heavier files and computation |

The viewer regenerates the geometry after each change. A complex SVG contour, a long thread or a rasterized font at very high resolution can noticeably increase the number of triangles.

## Custom fonts

The TTF/OTF font is loaded only into the browser's memory. It is not uploaded to any server, not included in the export ZIP and not embedded in the design JSON. When you reopen the project, load the font file again to reproduce exactly the same stamp.

The rendering of a system font may vary between computers. For repeatable results, use the same loaded font or the 5×7 geometric mode.

## Repository structure

```text
.
├── index.html
├── src/
│   ├── geometry/       # contours, profiles, molds, thread and stamps
│   ├── exporters.js    # STL, 3MF, ZIP and JSON
│   ├── viewer.js       # Plotly 3D viewer
│   ├── state.js        # parameters, presets and validation
│   └── main.js         # interface and coordination
├── vendor/             # Plotly and JSZip included for local use
├── tests/              # geometry and export tests
├── examples/           # sample SVG and design
├── docs/               # sketches, decisions and geometric model
└── reference/          # reference OpenSCAD
```

## Tests

Requires Node.js to run the tests, but not to use the application:

```bash
npm test
npm run check
```

The tests verify dimensions, volume, presets, closed meshes, stamps, STL header and 3MF XML structure.

## Deployment

The project is published as a static site on Vercel: https://clay-dish-mold-creator.vercel.app/. Since it is an application with no build step, it requires no build configuration: the repository root is served directly as static files. Deployments are generated automatically from the `main` branch.

To deploy your own copy, import the repository into Vercel and leave the Build Command and Output Directory fields empty (or point the Output Directory to the project root).

## Technical limitations

- The SVG mode is experimental and does not implement general boolean operations or holes.
- Deep SVG concavities and narrow necks can be incompatible with the strict perimeter offsets; the application blocks those cases rather than approximating the fit.
- The thread is a printable triangular approximation, not an ISO-standard engineering profile.
- STL does not store units; the application generates coordinates in millimeters and common slicers should interpret them as mm.
- The generated 3MF files contain geometry and units, but no printer profiles or slicer parameters.
- The mass calculation is geometric; it does not automatically compensate for texture, porosity, manual compression or moisture loss.
- The application helps with the design, but it is advisable to validate thicknesses, clearances and strength with a test print.

## Privacy and offline operation

All geometry is generated in the browser. SVGs, fonts and JSON are read locally and are not sent to a remote service. Plotly and JSZip are included in `vendor/`, so the application can work offline once the repository is downloaded.

## License

Project code is under the MIT license. See `THIRD_PARTY_NOTICES.md` and `vendor/LICENSES/` for the included libraries.
