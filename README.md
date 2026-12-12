# Onda

Reproductor web de radio por internet, podcasts y música local. Sin cuentas, sin suscripciones, sin compilar nada.

- **Emisoras** del directorio abierto [radio-browser.info](https://www.radio-browser.info): búsqueda por nombre y estilo, país y géneros, carga sin límite al bajar.
- **Podcasts** del catálogo público de Apple (sin Apple ID): buscar, descubrir por categorías, seguir, episodios nuevos, «A continuación», continuar donde lo dejaste, marcar escuchados, −15 s / +30 s y velocidad.
- **Favoritas** y todo lo demás se guardan en el propio dispositivo.
- **Sin conexión**: la app abre en modo avión; los episodios descargados y tus canciones suenan sin cobertura.
- **Descargas de podcasts**: a mano o automáticas de los podcasts que elijas, con gestión del espacio y borrado al terminar. Sólo si el servidor del podcast lo permite, y sólo con la app abierta.
- **Reconexión automática** de radio y podcasts si se corta la cobertura.
- **Archivos**: tus canciones quedan guardadas en el dispositivo; lee título, artista y carátula (MP3, M4A, FLAC). No se sube nada.
- **Efectos visuales** a elegir: Ondas (por defecto), Vinilo sobre el agua, Estanque, Aurora boreal, Polvo de estrellas, Neón cromático y Lámpara de lava.
- Temporizador (también «al terminar»), pantalla encendida, AirPlay, mandos de la pantalla de bloqueo.

## Ficheros

- `index.html` — diseño y estilos.
- `app.js` — reproductor, radio, podcasts y archivos.
- `fx.js` — efectos a pantalla completa (el agua es una simulación de ondas).
- `tags.js` — lectura de etiquetas y carátulas de los ficheros locales.
- `sw.js` — copia de la app para abrirla sin conexión.
- `muestras.html` — página de muestras de efectos.

## Instalar en el iPhone

Abre la web publicada en Safari → Compartir → «Añadir a pantalla de inicio».

## Onda 1.6

En Android, abre la web en Chrome y elige «Instalar aplicación» o «Añadir a pantalla de inicio». Espera a que termine la primera carga con red antes de usarla sin conexión. Tras actualizar desde una versión anterior, cierra las ventanas de Onda y vuelve a abrirla.

- **Ajustes** junto a los efectos. Elige Onda, Cristal, OLED o Minimal. Para ver el fondo de la carátula selecciona Cristal y Ondas. Los efectos a pantalla completa incluyen Horizonte, Océano, Espacio profundo y Radio analógica.
- **Coche**. Antes de salir, elige seis favoritas, sus nombres cortos, el tema y un episodio de reserva descargado. Si se corta la radio, «Reserva» cambia a ese episodio. «Volver a radio» recupera la emisora. También puedes abrir [el modo coche directamente](https://kikomez.github.io/onda/?modo=coche). Los mandos externos dependen del sistema y del vehículo.
- **Radio**. Añade enlaces HTTPS directos o listas M3U y PLS de señales alternativas. La calidad se elige entre señales conocidas de la misma emisora. El consumo es una estimación mensual a partir de los kbps publicados, también en wifi. La consulta opcional de títulos usa el estado público de servidores Icecast compatibles y conserva los últimos 20 títulos.
- **Podcasts**. Admite RSS con audio HTTPS, capítulos integrados en el XML, marcadores y suscripciones OPML. Las lecturas externas requieren que el servidor permita el acceso desde el navegador. Si una descarga se interrumpe, vuelve a pulsar descargar para aprovechar los bloques guardados cuando el servidor admita rangos.
- **Música**. Selección de canciones locales, reproducción aleatoria y repetición. El ecualizador y la compresión de picos solo se aplican si se puede procesar la señal mediante Web Audio. En iPhone se conserva el reproductor del sistema.
- **Copias**. El JSON contiene datos personales y puede incluir direcciones privadas. Guarda el fichero en un lugar seguro y restaura solo copias propias. No contiene archivos de sonido. Importar OPML añade canales, mientras que restaurar JSON sustituye los ajustes y listas indicados.
- **Actualizaciones**. Al cambiar los recursos, incrementa la versión de la caché en sw.js y usa los mismos identificadores de versión para los recursos en index.html y en SHELL. El nuevo servicio espera a que se cierren las ventanas o se pulse «Actualizar Onda» en Ajustes.
