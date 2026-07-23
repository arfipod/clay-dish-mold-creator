# Contribuir

1. Crea una rama desde `main`.
2. Mantén la aplicación como sitio estático, sin exigir un backend para las funciones básicas.
3. Ejecuta `npm test` y `npm run check`.
4. Añade una prueba cuando cambies la geometría, el cálculo de volumen o los exportadores.
5. No incluyas archivos de fuentes de terceros en el repositorio.
6. Describe en el pull request cualquier cambio que pueda alterar medidas o compatibilidad con diseños JSON anteriores.

Los parámetros persistidos incluyen un campo `version`. Los cambios incompatibles deben acompañarse de una migración explícita.
