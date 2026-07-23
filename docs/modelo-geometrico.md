# Modelo geométrico

## Contornos 2D

La geometría parte de un contorno exterior muestreado con un número uniforme de puntos. A partir de él se calculan dos offsets interiores:

1. límite interior del ala exterior;
2. límite de la zona central plana.

En el círculo los offsets son exactos. En el cuadrangular y SVG se usa un offset poligonal con límite de inglete. Cuando aparece una autointersección se recurre a un offset radial seguro y se informa en la interfaz.

## Perfil vertical

La zona central permanece plana. La transición interpola entre el contorno central y el límite del ala mientras su altura sigue la función seleccionada. El ala exterior conserva la altura final.

La superficie inferior y superior de la arcilla se calculan alrededor de un plano medio. El espesor puede disminuir suavemente cerca del extremo para simular un canto redondeado/adelgazado.

## Moldes

- El molde inferior cierra la superficie inferior del plato contra una base plana.
- El molde superior cierra la superficie superior contra un techo plano.
- El plato mostrado entre ambos es una malla cerrada independiente y su volumen se usa en el cálculo de masa.

Las piezas se construyen como mallas triangulares cerradas. Los tests cuentan aristas de borde y aristas no manifold en los preajustes principales.

## Rosca

La rosca se aproxima mediante una onda triangular helicoidal. El radio depende de la altura y del ángulo. La pieza macho y el alojamiento hembra comparten paso y profundidad; la hembra añade la holgura radial configurada.

Una rampa smoothstep reduce el relieve al principio y final de la rosca. La longitud se limita automáticamente para conservar el espesor mínimo en el fondo del alojamiento.

## Sellos

El texto se convierte en una cuadrícula binaria. Cada celda activa se extruye y solo se generan paredes en el límite exterior. Las tapas comparten vértices, lo que produce una malla cerrada. Los contactos diagonales ambiguos se unen con un puente de un píxel para evitar aristas no manifold.

El relieve ocupa desde `-relieve` hasta `+empotramiento`; al exportar, toda la pieza se desplaza a Z=0 para que la cara tipográfica quede apoyada en la bandeja.
