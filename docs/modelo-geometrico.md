# Geometric model

## 2D contours

The geometry starts from an outer contour sampled with a uniform number of points. From it, two inner offsets are computed:

1. inner boundary of the outer rim;
2. boundary of the flat central area.

For the circle the offsets are exact. For the square plate and the SVG outline a polygonal offset with a miter limit is used. When a self-intersection appears, a safe radial offset is used instead and the interface reports it.

## Vertical profile

The central area remains flat. The transition interpolates between the central contour and the rim boundary while its height follows the selected function. The outer rim keeps the final height.

The lower and upper surfaces of the clay are computed around a mid plane. The thickness can decrease smoothly near the end to simulate a rounded/thinned edge.

## Molds

- The lower mold closes the lower surface of the plate against a flat base.
- The upper mold closes the upper surface against a flat roof.
- The plate shown between them is an independent closed mesh and its volume is used in the mass calculation.

The parts are built as closed triangular meshes. The tests count boundary edges and non-manifold edges in the main presets.

## Perimeter wall, cutter and stop

The nominal outer contour of the dish is never offset inwards. It remains the inner face of the cutter and therefore the final cutting line. With positive distances expressed outwards, the additional contours are ordered as follows:

```text
nominal dish contour
cutter tip outer face              + cutterTipThickness
cutter root outer face             + cutterRootThickness
lower wall inner face              + cutterRootThickness + lateralClearance
lower wall outer face              + previous + lowerWallThickness
```

The body envelope uses the larger of the existing outer margin and the wall outer distance. Shrinkage compensation is already present in the nominal contour; cutter thicknesses and printing clearances remain physical millimetres and are not scaled again.

The lower wall is part of the lower mold boundary: a flange reaches its inner face, the wall rises to the contact plane, its top closes across the configured thickness, and its outer face returns to the lower body. The upper cutter is likewise part of the upper mold boundary: its inner face starts at the nominal contour, its tip closes across `cutterTipThickness`, the bevel reaches the root thickness, and the exposed underside continues outwards as the stop shoulder. No Boolean union or overlapping helper solid is used.

At the nominal outline:

```text
edgeGap = upper dish surface Z - lower dish surface Z
baseWallHeight = edgeGap                         (auto)
               = manualWallHeight                (manual)
wallHeight = baseWallHeight + stopOffset
contactZ = lower dish surface Z + wallHeight
maxCutterDepth = wallHeight - cutterBottomClearance
effectiveCutterDepth = min(cutterDepth, maxCutterDepth)
cutterTipZ = contactZ - effectiveCutterDepth
```

The wall top and upper shoulder share `contactZ`, creating a real annular contact surface. The cutter tip remains above the lower mold by at least `cutterBottomClearance`; it cannot become the stop. The bevel is limited to the effective cutter depth. Requested and effective values are both reported in the interface.

For experimental SVG outlines, every perimeter offset is checked for finite points, self-intersections, nesting and degenerate segments. The radial fallback used by the basic dish profile is not accepted for this precision fit. A non-star-shaped contour, crossed offset or narrow concavity blocks perimeter generation with an explicit error. Before exposing the result for export, the lower mold, dish and upper mold are also checked for two oppositely directed uses of every indexed edge and a positive signed volume; an SVG that cannot satisfy those conditions fails visibly instead of emitting a corrupt mesh.

## Thread

The thread is approximated by a helical triangular wave. The radius depends on the height and the angle. The male part and the female housing share the same pitch and depth; the female adds the configured radial clearance.

A smoothstep ramp reduces the relief at the beginning and end of the thread. The length is automatically limited to preserve the minimum thickness at the bottom of the housing.

## Stamps

`resolveStampGeometry` is the single calculation layer used by the individual stamp, full set, viewer and exporters. It performs these operations in order:

1. rasterize a system/session font or create the fixed 5×7 grid;
2. crop empty rows and columns and report empty or unsupported characters;
3. scale the cropped grid from its height while preserving aspect ratio;
4. derive the effective face from glyph bounds, margins and configured minimums, or retain the exact manual dimensions;
5. clamp corner radii to the resulting section;
6. derive the handle-to-face junction, bed grip, transition height and real overhang angle;
7. construct the geometry in the requested print orientation.

Automatic sizing does not shrink text to an old fixed face. Multi-character text therefore expands the face, and each character in a generated set is resolved independently. Tray placement uses the final mesh bounds, not a nominal character cell.

In `matchFace`, the whole handle section matches the face and no face shelf overhangs it. In `tapered`, the handle grows continuously from `gripWidth × gripDepth` to the face. With an angle measured from the vertical:

```text
transition height =
  max((joinWidth - gripWidth) / 2, (joinDepth - gripDepth) / 2)
  / tan(maxOverhangAngle)
```

If the requested handle height is insufficient, the effective handle height is extended to the safe transition height and a warning is returned. Manual mode preserves the old sections and warns when `handleDown` would create a shelf.

The canonical `handleDown` mesh starts with the grip at Z=0, continues through the handle and face, and places the relief on top. `glyphDown` reflects this already-resolved solid in Z for legacy designs. Horizontal mirroring is applied only once to the glyph grid and is independent of print orientation.

Each active grid cell is extruded and walls are generated only at the outer boundary. Caps share vertices, producing a closed mesh. When `pixelMerge` is active, ambiguous diagonal contacts receive a one-pixel bridge to avoid non-manifold edges.

State version 2 defaults new designs to automatic sizing, `matchFace` and `handleDown`. The v1 migration selects manual face and handle sizing plus `glyphDown`, while retaining the four legacy dimensions and all typographic parameters.
