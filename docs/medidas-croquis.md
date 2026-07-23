# Reading the reference sketch

Original file: `docs/croquis-referencia.jpg`.

## Dimensions used

- Outer diameter: 110 mm.
- Flat central area: 60 mm diameter.
- Upward transition: 20 mm per side.
- Outer rim: 5 mm per side.
- Edge height: 5 mm.
- Clay sheet thickness: 5 mm.
- Lower base: 10 mm.
- Upper roof: 5 mm.
- Perimeter guide wall: approximately 5 mm high and 2 mm thick.
- Descending cutter: 4.5 mm requested depth, with a 1.6 mm root and 0.6 mm tip.
- Initial fit: 0.30 mm lateral clearance and at least 0.25 mm below the cutter tip.
- Upper knob: 23 × 23 mm and 20 mm high.
- Stamp handle: 5 × 5 mm and 20 mm high.
- Stamp relief: 2 mm.

## Interpretations

The total dimension of 110 mm is not written in a single place, but it is obtained from the chain of dimensions of the profile:

```text
60 + 20 + 20 + 5 + 5 = 110 mm
```

The 5 mm parameter next to the plate is interpreted as clay thickness. The 10 mm lower dimension is used as the initial base of the lower mold. The stamp face was left at 9 × 9 × 2 mm so that it protrudes around the 5 × 5 mm handle; it is fully editable.

All these decisions are visible as parameters and are not hard-coded in the generator.

The outer 110 mm line is interpreted as the cutting line, not as the outside of the guide wall. The cutter therefore grows outwards from Ø110 and the lower wall sits farther out again. The wall top contacts a shoulder on the upper piece at the calculated edge separation; the cutter tip remains clear of the lower mold and does not determine the closing depth.
