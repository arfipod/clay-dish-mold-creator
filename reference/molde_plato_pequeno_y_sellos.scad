/*
  Molde paramétrico de dos piezas para plato pequeño de arcilla
  + sello individual de letras.

  Basado en el croquis proporcionado.

  Dimensiones interpretadas del croquis (mm):
    - diámetro exterior:             110  (R = 55)
    - zona central plana:             60  (R = 30)
    - transición curva radial:        20  (R = 30 -> 50)
    - pestaña exterior plana:          5  (R = 50 -> 55)
    - elevación del borde:              5
    - espesor/hueco para arcilla:       5
    - altura máxima molde inferior:    15
    - espesor molde superior en borde:  5
    - tirador superior:             23 x 23 x 20
    - sello: mango 5 x 5 x 20, relieve de letra 2

  USO:
    Cambia la variable `part` y pulsa F6:
      "exploded"      vista explotada del conjunto
      "assembled"     conjunto cerrado con previsualización de la arcilla
      "lower"         molde inferior listo para exportar a STL
      "upper"         molde superior listo para exportar a STL
      "plate_preview" plato teórico de comprobación
      "stamp"         un sello individual
      "stamp_set"     una colección de sellos individuales

  Nota sobre la fuente:
    El valor por defecto es "Carioca Deco". Debe estar instalada en el
    sistema donde se ejecute OpenSCAD. Puede cambiarse por cualquier fuente
    que aparezca en Help > Font List.
*/

// ---------------------------------------------------------------------------
// SELECCIÓN DE SALIDA
// ---------------------------------------------------------------------------
part = "exploded";
// part = "assembled";
// part = "lower";
// part = "upper";
// part = "plate_preview";
// part = "stamp";
// part = "stamp_set";

// Calidad de las superficies circulares.
$fn = 180;
profile_samples = 120;

// ---------------------------------------------------------------------------
// PARÁMETROS DEL PLATO Y DEL MOLDE (mm)
// ---------------------------------------------------------------------------
plate_diameter       = 110;
flat_diameter        = 60;
curve_radial_width   = 20;
rim_radial_width     = 5;
dish_rise            = 5;
clay_thickness       = 5;

// Molde inferior: 10 mm bajo el centro + 5 mm de subida = 15 mm en el borde.
lower_center_base    = 10;

// Molde superior: 5 mm de espesor mínimo en el borde.
upper_edge_thickness = 5;

// Tirador del molde superior.
handle_size          = 23;
handle_height        = 20;
handle_corner_radius = 2.5;

// Separación visual de las piezas en la vista explotada.
exploded_gap         = 10;

// ---------------------------------------------------------------------------
// PARÁMETROS DE LOS SELLOS (mm)
// ---------------------------------------------------------------------------
stamp_character      = "A";
stamp_characters     = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
stamp_font            = "Carioca Deco:style=Regular";

stamp_handle_size    = 5;
stamp_handle_height  = 20;
stamp_face_size      = 9;
stamp_face_thickness = 2;
stamp_letter_height  = 6;
stamp_letter_relief  = 2;
stamp_letter_spacing = 13;

// true: la letra está invertida para que la impresión en arcilla sea legible.
stamp_mirror_text    = true;

// ---------------------------------------------------------------------------
// VARIABLES DERIVADAS Y COMPROBACIONES
// ---------------------------------------------------------------------------
outer_r      = plate_diameter / 2;
flat_r       = flat_diameter / 2;
curve_end_r  = flat_r + curve_radial_width;
rim_width_ok = outer_r - curve_end_r;
upper_depth  = upper_edge_thickness + dish_rise;

assert(abs(rim_width_ok - rim_radial_width) < 0.001,
       "Las cotas radiales no suman el radio exterior del plato.");
assert(flat_r > 0 && curve_radial_width > 0 && rim_radial_width >= 0,
       "Las dimensiones radiales deben ser positivas.");
assert(clay_thickness > 0 && dish_rise >= 0,
       "El espesor de arcilla debe ser positivo.");

// Curva cosenoidal: plana en el centro y en el borde, sin cambios bruscos
// de pendiente en los extremos de la transición.
function dish_z(r) =
    r <= flat_r      ? 0 :
    r >= curve_end_r ? dish_rise :
    dish_rise * (1 - cos(180 * (r - flat_r) / curve_radial_width)) / 2;

function upper_bottom_z(r) = -upper_depth + dish_z(r);

// ---------------------------------------------------------------------------
// UTILIDADES
// ---------------------------------------------------------------------------
module rounded_rect_prism(size_x, size_y, height, radius) {
    rr = min(radius, min(size_x, size_y) / 2);
    linear_extrude(height = height)
        offset(r = rr)
            square([size_x - 2*rr, size_y - 2*rr], center = true);
}

// ---------------------------------------------------------------------------
// MOLDE INFERIOR
// ---------------------------------------------------------------------------
module lower_mold_raw() {
    rotate_extrude(convexity = 10)
        polygon(points = concat(
            [
                [0,       -lower_center_base],
                [outer_r, -lower_center_base]
            ],
            [
                for (i = [profile_samples : -1 : 0])
                    let(r = outer_r * i / profile_samples)
                        [r, dish_z(r)]
            ]
        ));
}

// Apoyado con la base plana en Z=0, apropiado para exportar e imprimir.
module lower_mold() {
    translate([0, 0, lower_center_base])
        lower_mold_raw();
}

// ---------------------------------------------------------------------------
// MOLDE SUPERIOR
// ---------------------------------------------------------------------------
module upper_mold_raw() {
    union() {
        // Cuerpo circular: cara superior plana en Z=0 y cara de conformado
        // entre Z=-10 (centro) y Z=-5 (borde) con los valores por defecto.
        rotate_extrude(convexity = 10)
            polygon(points = concat(
                [
                    [0,       0],
                    [outer_r, 0]
                ],
                [
                    for (i = [profile_samples : -1 : 0])
                        let(r = outer_r * i / profile_samples)
                            [r, upper_bottom_z(r)]
                ]
            ));

        // Tirador centrado.
        translate([0, 0, 0])
            rounded_rect_prism(
                handle_size,
                handle_size,
                handle_height,
                handle_corner_radius
            );
    }
}

// Orientación natural del croquis: la zona plana central de la cara de
// conformado queda en Z=0 y el tirador apunta hacia arriba.
module upper_mold() {
    translate([0, 0, upper_depth])
        upper_mold_raw();
}

// ---------------------------------------------------------------------------
// PLATO TEÓRICO / VOLUMEN DE ARCILLA
// ---------------------------------------------------------------------------
module plate_preview() {
    rotate_extrude(convexity = 10)
        polygon(points = concat(
            [
                for (i = [0 : profile_samples])
                    let(r = outer_r * i / profile_samples)
                        [r, dish_z(r)]
            ],
            [
                for (i = [profile_samples : -1 : 0])
                    let(r = outer_r * i / profile_samples)
                        [r, dish_z(r) + clay_thickness]
            ]
        ));
}

// ---------------------------------------------------------------------------
// SELLO INDIVIDUAL
// ---------------------------------------------------------------------------
module stamp_text_relief(character = "A") {
    // Extrusión hacia Z negativo: la letra sobresale por debajo de la cara.
    mirror([0, 0, 1])
        linear_extrude(height = stamp_letter_relief, convexity = 10)
            if (stamp_mirror_text)
                mirror([1, 0, 0])
                    text(
                        character,
                        size = stamp_letter_height,
                        font = stamp_font,
                        halign = "center",
                        valign = "center"
                    );
            else
                text(
                    character,
                    size = stamp_letter_height,
                    font = stamp_font,
                    halign = "center",
                    valign = "center"
                );
}

module letter_stamp(character = "A") {
    union() {
        // Cara ligeramente más ancha que el mango para repartir la presión.
        translate([-stamp_face_size/2, -stamp_face_size/2, 0])
            cube([stamp_face_size, stamp_face_size, stamp_face_thickness]);

        // Mango cuadrado 5 x 5 x 20 según el croquis.
        translate([
            -stamp_handle_size/2,
            -stamp_handle_size/2,
            stamp_face_thickness
        ])
            cube([
                stamp_handle_size,
                stamp_handle_size,
                stamp_handle_height
            ]);

        // Letra en relieve de 2 mm, invertida para estampar correctamente.
        stamp_text_relief(character);
    }
}

module letter_stamp_set(characters = "ABC") {
    count = len(characters);
    columns = min(8, count);

    for (i = [0 : count - 1]) {
        row = floor(i / columns);
        col = i - row * columns;
        translate([
            (col - (columns - 1)/2) * stamp_letter_spacing,
            -row * stamp_letter_spacing,
            stamp_letter_relief
        ])
            letter_stamp(characters[i]);
    }
}

// ---------------------------------------------------------------------------
// VISTAS DEL CONJUNTO
// ---------------------------------------------------------------------------
module assembled_view() {
    color("gainsboro")
        lower_mold();

    // La superficie inferior de la arcilla coincide con el molde inferior.
    color([0.72, 0.38, 0.22, 0.75])
        translate([0, 0, lower_center_base])
            plate_preview();

    // La cara inferior del molde superior queda a clay_thickness del inferior.
    color("lightsteelblue")
        translate([0, 0, lower_center_base + clay_thickness + upper_depth])
            upper_mold_raw();
}

module exploded_view() {
    color("gainsboro")
        lower_mold();

    color([0.72, 0.38, 0.22, 0.75])
        translate([0, 0, lower_center_base + exploded_gap])
            plate_preview();

    color("lightsteelblue")
        translate([
            0,
            0,
            lower_center_base + clay_thickness + upper_depth + 2*exploded_gap
        ])
            upper_mold_raw();
}

// ---------------------------------------------------------------------------
// SALIDA
// ---------------------------------------------------------------------------
if (part == "lower") {
    lower_mold();
}
else if (part == "upper") {
    upper_mold();
}
else if (part == "plate_preview") {
    translate([0, 0, 0])
        plate_preview();
}
else if (part == "stamp") {
    // Eleva la letra hasta Z=0 para que el modelo completo quede sobre el plano.
    translate([0, 0, stamp_letter_relief])
        letter_stamp(stamp_character);
}
else if (part == "stamp_set") {
    letter_stamp_set(stamp_characters);
}
else if (part == "assembled") {
    assembled_view();
}
else {
    exploded_view();
}
