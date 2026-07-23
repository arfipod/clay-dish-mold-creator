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

## Thread

The thread is approximated by a helical triangular wave. The radius depends on the height and the angle. The male part and the female housing share the same pitch and depth; the female adds the configured radial clearance.

A smoothstep ramp reduces the relief at the beginning and end of the thread. The length is automatically limited to preserve the minimum thickness at the bottom of the housing.

## Stamps

The text is converted into a binary grid. Each active cell is extruded and walls are generated only at the outer boundary. The caps share vertices, producing a closed mesh. Ambiguous diagonal contacts are joined with a one-pixel bridge to avoid non-manifold edges.

The relief spans from `-relief` to `+embedding`; on export the whole part is shifted to Z=0 so the typographic face rests on the tray.
