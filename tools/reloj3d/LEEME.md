# Esfera Tourbillon (3D)

`tourbillon.js` es la fuente de la esfera Tourbillon del reloj, dibujada con [three.js](https://threejs.org).
Se empaqueta en `reloj3d.js` (en la raíz), que `reloj.js` carga sólo cuando se elige esta esfera.

Para regenerarlo, desde esta carpeta:

    npm install
    npm run build

`node_modules` no se sube al repositorio. Si el teléfono no tiene WebGL, o mientras `reloj3d.js` se
descarga, el reloj enseña el dibujo plano de la misma esfera (`lujo2d` en `reloj.js`), que también es
el de la miniatura hasta que el 3D está cargado.
