# Esferas 3D

`tourbillon.js` exporta el reloj mecánico y la fábrica `crearPaisaje` de `paisajes.js`. Las cuatro esferas comparten un módulo de [Three.js](https://threejs.org), cargado bajo demanda. Desde esta carpeta se regenera el fichero raíz `reloj3d.js` con estos comandos.

    npm install --no-package-lock
    npm run build

El reloj llama a `render(ancho, alto, acabado, giro)` desde su bucle de dibujo y libera la escena con `dispose()` al cambiar de esfera o salir. Las texturas se resuelven desde la URL del módulo. La clave `aereo` mantiene compatibles las preferencias de Vista aérea.

Los fondos de emergencia y las miniaturas están en `paisajes/`. Para renovarlos, importa `reloj3d.js` en la raíz de la aplicación y usa `crearPaisaje(id)` para cada identificador (`aereo`, `tierra`, `ventana`). Dibuja con acabado 0 y giro 0 a 720 × 1380 y 1380 × 720, esperando a que `render` devuelva el lienzo. Exporta en el mismo fotograma como WebP con calidad 0,86 y los sufijos `.webp` y `-h.webp`, respectivamente.
