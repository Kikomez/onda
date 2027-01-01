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
- `programa.js` — motor de programación, Mi emisora y Onda Viaje.
- `deck.js` — modo tocadiscos y etiqueta de los vinilos.
- `clasica.js` — carátulas «Clásica» y «Clásica metal».
- `letra.js` — la letra de las canciones (LRCLIB).
- `casete.js` — carátula «Casete portátil».
- `sonidos.js` — sonidos de fondo (grabaciones en `sonidos/`, créditos en `CREDITS.md`).
- `reloj.js` — reloj de mesilla y escritorio.
- `tags.js` — lectura de etiquetas y carátulas de los ficheros locales.
- `sw.js` — copia de la app para abrirla sin conexión.
- `muestras.html` — página de muestras de efectos.

## Instalar en el iPhone

Abre la web publicada en Safari → Compartir → «Añadir a pantalla de inicio».

## Onda 2.7.20 (01-01-2027)

- Detener la reproducción o agotar el temporizador cancela la vuelta pendiente a la radio si falló la alternativa de anuncios o el relleno.
- Los episodios salen de «A continuación» y se reinicia su marca de terminado cuando empiezan a sonar.
- Si el audio HLS confirma una canción pendiente, se muestra al momento y conserva la carátula.
- Al cerrar el reloj se libera también el permiso de pantalla encendida que llegue después del cierre.
- Las canciones eliminadas durante la importación o el análisis permanecen borradas al volver a abrir Onda.
- Anterior y Siguiente omiten las canciones eliminadas. Si quitas la que suena, puede terminar sin volver a entrar en la cola.
- Al quedar una sola favorita, se cierra el modo de ordenación. Al reordenar se conserva la posición de la emisora que suena en la nueva lista.
- Una respuesta tardía de un enlace de radio respeta la selección posterior de otra emisora.

## Onda 2.7.19 (28-12-2026)

- **Radio con avisos de otras apps (Waze)**: si el teléfono retiene el audio de Onda unos segundos (un aviso de navegación) teniendo audio recibido y conexión, Onda ya no lo toma por una pérdida de cobertura: no corta la emisora ni pone el relleno, y reintenta seguir. Antes, con la pantalla apagada, cambiaba al relleno, el iPhone no lo dejaba sonar y la radio se quedaba parada con «Volver a…».
- Si el relleno o la alternativa de los anuncios no pueden sonar, Onda vuelve a la emisora; sin cobertura de verdad, la espera y vuelve sola en cuanto hay señal. Con la pantalla apagada, si otra app tiene el audio un momento, insiste unas veces antes de dejarlo en pausa.

## Onda 2.7.18 (28-12-2026)

- **Carátulas de la radio**: en las emisoras que no dan la carátula (como Rock FM), Onda la busca primero en el catálogo de iTunes (se envían artista y título) y, si no está, en MusicBrainz y Cover Art Archive. Casa aunque la emisora escriba el título algo distinto («PASSENGER» es «The Passenger»). Si MusicBrainz está ocupado, espera su turno y lo vuelve a intentar. Se corrige además una búsqueda repetida por canción que hacía fallar la segunda.

## Onda 2.7.17 (28-12-2026)

- **Letra**: cuando la letra de la canción termina y la emisora aún no ha dicho cuál es la siguiente, la pantalla lo dice («Terminada · esperando la siguiente») y Onda pregunta en ese momento qué suena, en lugar de quedarse parada en el último verso.

## Onda 2.7.16 (28-12-2026)

- **Canción de la radio**: en las emisoras que llevan el título dentro del propio audio, el título cambia cuando de verdad empieza la canción, sin ajustes. En las HLS con etiquetas (cada trozo de audio dice qué suena) es exacto. En las MP3 que lo mandan en el audio (como Rock FM), Onda deja de mirarlo cada 30 s: lo lee en el momento en que cambia y lo muestra cuando el reproductor llega a ese punto. En esas emisoras no aparece «Ajustar desfase», porque no hace falta.
- Si se pierde la cobertura, Onda vuelve a preguntar qué suena al minuto como mucho (antes podía tardar hasta 8 minutos y el título se quedaba congelado, también en la pantalla del coche).

## Onda 2.7.15 (20-12-2026)

- **Anuncios**: al evitar los anuncios, la emisora no se desconecta: sigue sonando en silencio por detrás y al volver se oye sin conexión nueva. Así, las emisoras que ponen un anuncio al conectar (como Los40 Classic) no lo repiten. Con la pantalla bloqueada el iPhone no lo permite y se hace como antes.
- Cuando la emisora marca publicidad, la vuelta sola se decide por la canción que sonaba antes de la tanda.

## Onda 2.7.14 (20-12-2026)

- **Anuncios**: si durante los anuncios vuelves a la emisora a mano (con «Volver a…» del modo coche, con el botón de anuncios o tocando la emisora), Onda ya no la vuelve a quitar a los pocos segundos. El salto automático se reactiva cuando la emisora anuncia una canción (o a los 15 minutos), y «Evitar anuncios» sigue funcionando cuando lo pulsas.

## Onda 2.7.13 (18-12-2026)

- En **Mi Onda → Reloj de mesilla → Esfera** puedes elegir entre 25 diseños. **Tierra** muestra ocho rutas ilustrativas desde Madrid sobre un globo animado. **Ventana** simula lluvia sobre el cristal al anochecer. La luz y el tiempo atmosférico son efectos visuales.
- **Ciudad viva** sustituye a Vista aérea y mantiene su selección. Ahora hay un río con reflejos, un puente colgante, tráfico y un transbordador.
- Desliza un dedo en horizontal para mover la vista. Toca para cambiar de acabado o alternar entre Día, Noche y Auto. Con Reducir movimiento activado, sin WebGL o si faltan los recursos 3D, las tres nuevas esferas muestran un paisaje fijo con la hora actual.
- La primera carga de estas escenas en movimiento requiere conexión. El módulo 3D se comparte con Tourbillon y las texturas de la Tierra se descargan al elegirla.

## Onda 2.7.12 (17-12-2026)

- **Reloj**: la esfera Esqueleto de lujo pasa a ser Tourbillon, ahora en 3D: un reloj de verdad que se mueve un poco, como en la muñeca, para que la luz recorra las piezas. Tornillos de acero azulado con cabeza abombada, chaflán y ranura sobre un avellanado de oro pulido, rubíes engastados en chatones, agujas dauphine facetadas, puentes con el canto pulido y corona estriada. El segundero avanza continuo, sin saltos.
- Si el teléfono no puede dibujar en 3D, se ve la esfera plana de antes.

## Onda 2.7.11 (17-12-2026)

- **Reloj**: nueva esfera Esqueleto de lujo (diseño propio): el movimiento a la vista con puentes antracita, ruedas de oro, rubíes y tornillos azulados, un tourbillon que da una vuelta por minuto y un anillo de zafiro con los números impresos. En Oro rosa, Oro blanco y Cerámica.
- En vertical, Geometría, Ascensor y Modular quedan por debajo de la cámara del teléfono.

## Onda 2.7.10 (17-12-2026)

- **Reloj · Fachada**: siguen encendidas tantas ventanas como minutos, pero cada 15 segundos se apaga una y se enciende otra, para que el edificio tenga vida. En vertical, la hora queda por debajo de la cámara del teléfono.

## Onda 2.7.9 (17-12-2026)

- **Reloj**: nueva esfera Fachada, con fotos de un edificio de viviendas al anochecer: cada minuto se enciende una ventana más (60 en la hora), la hora va en el cielo y en el panel del portal, y tiene dos ambientes, Anochecer y Noche cerrada. Las fotos se guardan con la aplicación y funcionan sin conexión.

## Onda 2.7.8 (17-12-2026)

- **Reloj**: nueva esfera Geometría: cada cifra se construye con rectas y arcos acotados (radios, diámetros, ángulos y cotas) y, al cambiar el minuto, se traza de nuevo. En tres estilos: Calco, Plano y Pizarra.
- Lo que suena va en una franja propia abajo, con su carátula, en vertical y en horizontal: la esfera se dibuja encima y la tarjeta no tapa nada. En el Ascensor va en su pantalla de información y en el Portero, en su pantalla de vídeo.
- Los mandos del reloj se distinguen sobre cualquier esfera, también las de fondo claro.
- **Dial de radio**: una sola aguja sobre la escala del día, con la hora exacta en el visor de frecuencia.
- **Cielo**: el sol y la luna en su posición real (salida, puesta, altura según la estación y fase de la luna).
- **Vista aérea**: un barrio de verdad, con manzanas con chaflán y patio, parques y estanque, tráfico en caravana con semáforos sincronizados y peatones.

## Onda 2.7.7 (17-12-2026)

- **Reloj de mesilla**: 20 esferas, que se eligen en un desplegable con una miniatura de cada una (con la hora real y el color elegido). Nuevas: Dial de radio, Despertador, Cielo, Anillos, Matriz LED, Tubos, Mínima, Vinilo, Portada, Póster, Plano, Ascensor (con los minutos en braille), Portero automático (la planta de la hora; la puerta A la primera media hora y la B la segunda) y Vista aérea (los tejados forman la hora, con coches, semáforos y peatones). Cada una con tres colores y modo noche.
- En horizontal, la esfera ocupa toda la pantalla: lo que suena se ve al tocar, en la barra de abajo.
- Repaso de calidad: el Dial es una radio con altavoz y mandos, la Portada difumina la carátula sin manchas y el Vinilo tiene plato, reflejos y brazo con contrapeso.

## Onda 2.7.6 (17-12-2026)

- Onda arranca aunque el teléfono muestre una pantalla guardada de una versión anterior (antes podía quedarse sin responder por el panel «Ajustar desfase»).
- **Letra**: arriba se ve cuándo empezó la canción y cómo está colocada la letra; abajo, sólo lo que puedes hacer, sin repetir el aviso de que la canción ya sonaba. Los ajustes de los versos guardados antes de la 2.7.4 se descartan una vez, porque se calcularon con la espera anterior del título y ahora retrasarían la letra dos veces.

## Onda 2.7.5 (16-12-2026)

- Los cuatro botones del reproductor se reparten en dos filas. En pantallas bajas se reducen los espacios verticales para mantener visibles Favoritos y los demás mandos. «Sincronizar» pasa a llamarse «Ajustar desfase» en el reproductor y en la letra. El panel explica cómo corregir un cambio adelantado o tardío.

## Onda 2.7.4 (16-12-2026)

- **Zapping**. Una emisora que responde tarde se queda en silencio si el cambio se canceló. La pausa cancela también los cambios en curso y funciona aunque la emisora inicial no esté entre las seis favoritas. Al salir, los mandos de los auriculares y de la pantalla bloqueada vuelven al reproductor.
- **Sin cobertura**. Si el teléfono bloquea la prueba de reproducción, Onda comprueba el estado de la respuesta y el tipo de audio antes de interrumpir el sonido de fondo. Si la emisora impide esa comprobación, puede tardar en volver hasta que desbloquees el teléfono.
- **Temporizador y sonidos**. Al apagarse se descartan las peticiones de reproducción pendientes, incluso si termina de descargarse el sonido de los anuncios. Si eliges varios sonidos seguidos, suena el último que tocaste.
- **Mi emisora**. Si ningún bloque se puede reproducir, la programación queda en pausa y puedes añadir contenido y pulsar «Reanudar».

- **Sincronización de la radio**. Onda estima cuándo llegará el cambio al altavoz con el audio almacenado, la hora de inicio y, si concuerda, la duración que envíe la emisora. La espera automática alcanza 90 segundos y avanza con el audio. Una conexión nueva vuelve al directo. La latencia del servidor y de los altavoces puede variar.
- **Si cambia demasiado pronto**, pulsa «Todavía suena la anterior» en la letra o en «Ajustar desfase» bajo el título. Recuperas la portada y la letra anterior en su posición. Pulsa «Ahora ha cambiado» justo al oír la siguiente. Onda guarda esa corrección en el dispositivo para esta emisora. La recuperación está disponible durante 90 segundos tras el cambio, hasta el siguiente aviso. Si olvidas confirmar, Onda vuelve al tema anunciado al cabo de 90 segundos de reproducción.
- **Para afinarlo**, abre «Ajustar desfase» desde el reproductor o la letra. Suma segundos para retrasar el cambio o réstalos para adelantarlo. Desactiva «Ajuste automático» para fijar la espera desde que llega el aviso. «Restablecer» devuelve esa emisora al modo automático sin corrección. Arrastrar la letra sólo coloca los versos.
- **Precarga**. Mientras se oye el tema actual, Onda prepara la portada siguiente según la calidad elegida. Si activas las letras, también consulta LRCLIB con el artista y el título de la canción siguiente. No se guarda audio adicional.

## Onda 2.7.3 (16-12-2026)

- **Zapping**: el cambio de emisora sólo se da por hecho cuando la nueva suena; si no responde, sigue la de antes y su banda lo indica, y nunca quedan dos sonando. Respeta el volumen de Onda. Al abrirlo con una emisora sonando, la pausa y el play de los auriculares, la pantalla bloqueada o el coche llegan a esa emisora. Lo que suena en cada banda se empieza a consultar al responder al aviso del wifi, y lo gastado en Zapping cuenta en el uso del mes (lo medido y lo estimado, por separado).
- **Sin cobertura**: la emisora se prueba en silencio mientras sigue el relleno, y sólo se vuelve a ella cuando suena de verdad (un error del servidor o la página de un wifi público ya no cortan el relleno).
- **Temporizador**: al vencer lo para todo, también Zapping, las reconexiones y las vueltas automáticas.
- **Evitar anuncios**: en pausa no se vuelve sola a la emisora (vuelve al reanudar), y el tiempo máximo se cumple también con una canción tuya.
- **Mi emisora**: si no hay nada que pueda sonar, se para y lo avisa, con «Añadir música» y «Editar programación».
- **Qué está sonando**: en algunas emisoras grandes se pregunta cada 5 s (salvo en Ahorro), los programas hablados ya no salen como canciones raras y no reaparece un momento la canción anterior.
- **Almacenamiento**: nueva línea «Sonidos de fondo», con lo que ocupa cada grabación y un botón para quitarla. En Ahorro no se descarga por adelantado ningún episodio, y lo descargado para un viaje cuenta en sus datos.
- Si internet devuelve un error del servidor, Onda abre desde su copia guardada; si el navegador no deja guardar datos, Onda funciona y lo avisa. Un sonido que tarda en descargarse ya no sustituye a lo que elegiste después.

## Onda 2.7.2 (15-12-2026)

- **Zapping**: al salir, Onda se queda con el mismo reproductor que sonaba, sin salto, espera ni recarga de la carátula. Tocar la emisora que suena la pone en pausa (sigue recibiéndose, para seguir al instante) y tocarla otra vez, o tocar otra, vuelve a sonar.
- **Sin cobertura**: nuevo apartado en Ajustes. Si la radio se queda sin señal, suena un relleno (de fábrica, ruido rosa, que no necesita nada descargado; también un sonido, una canción de Mi música o el episodio de reserva) y se vuelve sola a la emisora en cuanto responde.
- La canción y la carátula se ponen al día al volver a Onda desde otra app o al recuperar la conexión, y una carátula que ya está en pantalla no se vuelve a cargar.

## Onda 2.7.1 (15-12-2026)

- Zapping: al salir, la emisora sigue sonando sin corte, el botón queda en pausa (y funciona) y la canción y la carátula se ven al momento. Con «Solo la que suena», la parte de arriba queda limpia.

## Onda 2.7.0 (15-12-2026)

Reúne lo probado en las versiones 2.6.2 a 2.6.9:

- **Nuevo modo Zapping**: tus 6 emisoras favoritas principales en una pantalla, con la canción y la carátula de cada una, para cambiar rápidamente entre ellas, casi siempre al instante. Se abre con el icono nuevo de la cabecera o desde Mi Onda, avisa del consumo de datos si no hay wifi y se controla también desde la pantalla bloqueada, los auriculares y el coche.
- **Canción y carátula de la radio siempre que se puedan saber**: ya no se pueden apagar en Ajustes, y el perfil Bajo consumo sólo las consulta con menos frecuencia.
- **Registro de uso** en Ajustes (antes «Registro de reproducción»): apunta también lo que haces en Onda, para poder depurar fallos. Sigue apagado de fábrica y sólo en el teléfono.

## Onda 2.6.9 (15-12-2026)

- Pruebas.

## Onda 2.6.8 (15-12-2026)

- Pruebas.

## Onda 2.6.7 (15-12-2026)

- Pruebas.

## Onda 2.6.6 (15-12-2026)

- Pruebas.

## Onda 2.6.5 (15-12-2026)

- Pruebas.

## Onda 2.6.4 (15-12-2026)

- Pruebas.

## Onda 2.6.3 (15-12-2026)

- Pruebas.

## Onda 2.6.2 (15-12-2026)

- Pruebas.

## Onda 2.6.1 (13-12-2026)

- **La espera de la canción, según cómo informa cada emisora.** Desde la 2.5.6, Onda esperaba en todas lo que el reproductor tiene guardado por delante (en el iPhone, unos 10 s) antes de cambiar la canción y la carátula. En las emisoras que avisan al momento por una conexión abierta (Kiss FM), su aviso ya va a la vez que el audio, y esa espera lo retrasaba: ahora se muestra sin espera, como antes de la 2.5.6.
- Lo demás sigue como en la 2.6.0: las emisoras que dicen cuándo empezó la canción (Triton) cuentan desde esa hora y se les pregunta al acabar; las demás se consultan cada 15-30 s y esperan lo guardado por delante.

## Onda 2.6.0 (13-12-2026)

- **La canción y la carátula de la radio cambian antes.** Onda no recibe un aviso cuando cambia la canción: pregunta a la emisora qué suena. Antes lo hacía cada 60 s (perfil Automático), así que un cambio podía tardar casi un minuto en verse. Ahora pregunta a los servicios de datos ligeros (Triton y similares, 1-2 KB por respuesta, menos de 1 MB por hora) cada 15 s (Automático), 10 s (Alta calidad) o 30 s (Bajo consumo).
- **Justo al acabar la canción**: si la emisora dice cuándo empezó y cuánto dura (Triton), Onda pregunta en ese momento y, si aún no ha cambiado, cada 4 s durante un rato.
- La lectura del nombre dentro del propio audio (ICY), para las emisoras sin servicio de datos, pasa de una vez por minuto a cada 30 s como mucho.
- Se mantiene la espera automática de la 2.5.6, para que el título no se adelante al audio.
- No se ha podido comprobar en directo qué dirección de emisión tienen Los 40 y Los 40 Classic en el catálogo ni qué devuelve Triton para cada una: queda pendiente.

## Onda 2.5.9 (13-12-2026)

- **Arreglado: el botón de reproducir no hacía nada** (tampoco «Evitar anuncios») en algunos iPhone tras la 2.5.8. Si al abrir internet tardaba más de 4 s, el teléfono usaba la pantalla guardada de una versión anterior con el código nuevo; al faltarle botones nuevos, el código fallaba al arrancar y el reproductor quedaba inutilizado, también al reiniciar.
- Ahora la pantalla y el código llevan su número de versión: si no coinciden, Onda quita la pantalla vieja de la copia y se recarga una vez sola.
- Un botón que falte ya no detiene el arranque, y lo que usa el reproductor se prepara antes que lo demás.
- Si algo falla, Onda lo dice en pantalla (aviso rojo con el fichero y la línea; se cierra tocándolo) y guarda los últimos errores en el teléfono.

## Onda 2.5.8 (13-12-2026)

- **Botones bajo el título en una línea**: «Letra», «Programas» y «Evitar anuncios», más compactos. Si en una pantalla estrecha no caben, la fila se desliza de lado; nunca ocupa dos líneas. «Volver a {emisora}» recorta el nombre si es largo.
- **Barra del viaje en una línea**: lo que queda y la llegada a la izquierda, los bloques a la derecha. Al tocarla se abre el plan.
- **La carátula se encoge sola si no cabe todo** (en vertical): lo justo para que los mandos y la fila de abajo (pantalla encendida, compartir, temporizador…) se vean siempre, con un mínimo, y vuelve a su tamaño cuando sobra sitio. Los efectos se dibujan sobre la carátula, así que cada variante queda en su sitio, más pequeña; el tocadiscos, la Clásica y el casete no cambian.
- **Modo coche**: «↩ Volver al viaje», «Volver a la programación» y «Volver a {emisora}» ocupan siempre dos líneas fijas (la segunda se corta con puntos suspensivos), con la flecha a la izquierda y un color más suave.

## Onda 2.5.7 (13-12-2026)

- **«Evitar anuncios»** (antes «Saltar anuncios»), también en el modo coche: Onda no quita la publicidad de la emisora, pone otra cosa mientras dura y después vuelve. Los textos de Ajustes y los avisos lo dicen así.
- **Un episodio descargado como alternativa**: en Ajustes, «Publicidad en la radio», se eligen el podcast, el episodio (sólo descargados, porque suenan al instante) y el punto de inicio en minutos y segundos, con «Escuchar desde aquí» para comprobarlo. De fábrica empieza siempre en ese punto; también puede seguir donde se quedó la vez anterior (retomando unos segundos antes). Atajo: «Usar en los anuncios desde aquí» en la pantalla de un episodio descargado fija ese episodio y el segundo que se está escuchando.
- El episodio reservado no se borra solo (ni al acabarlo ni con «Borrar los escuchados»), no cuenta como escuchado, no cambia su progreso, no entra en la cola ni en Onda Viaje ni en Mi emisora, y no salta su sintonía de entrada. Si se acaba antes de que vuelva la emisora, se vuelve a la emisora. Si falta (borrado a mano), suena el sonido de fondo y Ajustes lo avisa.
- Ajustes enseña sólo las opciones de la alternativa elegida.

## Onda 2.5.6 (13-12-2026)

- **Modo coche y anuncios**: botón «Saltar anuncios» arriba, junto a «Salir». Mientras se saltan, un botón grande «Volver a {emisora}» encabeza las presintonías. El coche se repinta en cada cambio (al saltar, al volver y con cada canción). Si al volver a la emisora no ha arrancado la lectura de lo que suena, se arranca sola, así que vuelven la canción y la carátula.
- **La canción, cuando de verdad suena**: la emisora anuncia la canción al lanzarla, pero su audio llega unos segundos después. Onda mide lo que el reproductor tiene guardado por delante, lo recuerda por emisora y espera ese tiempo (como mucho 20 s) para cambiar el título, la carátula, la letra y el salto automático de anuncios. En las emisoras que dicen a qué hora empezó la canción (Triton), cuenta desde esa hora. Al saltar anuncios, la vuelta por canción nueva espera lo mismo. Es una estimación: el retraso propio de cada emisora no se puede medir desde una web.
- **Onda Viaje y Mi emisora preparan lo siguiente**: un episodio sin descargar se descarga en silencio un minuto antes del cambio, y empieza sin esperas. Si no llega a tiempo, suena por internet como antes y la descarga se cancela. La radio por estilo se elige 15 s antes. El audio de una emisora no se precarga, porque sonaría retrasado respecto al directo. Los podcasts que no permiten descargar desde una web siguen sonando por internet.

## Onda 2.5.5 (13-12-2026)

- **«Saltar anuncios»** (antes «Anuncios»): mientras suena la alternativa, Onda sigue consultando la información de la emisora cada 12 segundos, sin descargar su audio, y **vuelve en cuanto anuncia una canción distinta** de la que había al saltar, aunque estuviera sonando una canción tuya. Vale para el botón y para el salto automático. Sólo en las emisoras que publican esa información aparte del audio; con las demás, se vuelve al tiempo elegido (ahora «como mucho») o al acabar tu canción.
- Ajustes, «Publicidad en la radio», explica qué se detecta y qué no.

## Onda 2.5.4 (13-12-2026)

- **Sonidos de alta calidad**: once grabaciones reales (lluvia, tormenta, olas, arroyo, viento, chimenea, pájaros, noche de verano, cafetería, ciudad y barco) del proyecto abierto Blanket, de dominio público o con licencias CC0 y CC BY (créditos en `CREDITS.md` y en Mi Onda). En AAC, 44,1 kHz, estéreo, 160 kbps, como bucles de unos 2 minutos con el empalme suavizado. Cada una se descarga la primera vez (unos 2,5 MB) y se guarda en el teléfono en una caché propia que no se borra al actualizar; luego suena también sin conexión. Los ruidos rosa y marrón se generan en el teléfono, ahora a 44,1 kHz y en estéreo.
- **Botón del reloj** en la cabecera, a la izquierda del coche y con la misma separación que entre el coche y Ajustes. Sigue también en Mi Onda.
- **El reloj muestra lo que suena**: una tarjeta de cristal con la portada (y un halo de sus colores), el título, el artista y unas barritas mientras suena; abajo en vertical, en la esquina en horizontal, sin cambiar el tamaño del reloj. De noche, tenue y en rojo; en la esfera modular no sale (ya tiene «Ahora suena»).

## Onda 2.5.3 (13-12-2026)

- Reloj de mesilla, esfera modular: las tarjetas se pueden tocar. La del **temporizador** lo pone o lo cambia (15, 30, 60 minutos, al terminar, apagado), y la de **lo que suena** pausa o sigue (si no suena nada, pone tus favoritas). Antes la tarjeta decía «tócalo abajo» y no se entendía dónde.

## Onda 2.5.2 (13-12-2026)

- Reloj de mesilla: en vertical, los botones de color (con nombres largos como «Esfera blanca» o «Verde inglés») se montaban sobre los de las esferas. Ahora esferas, colores y lo que suena van apilados, así que si una fila ocupa dos líneas las demás suben; y los botones de color son más compactos. Comprobado sin solapes en 375 × 667, 390 × 844 y en horizontal.

## Onda 2.5.1 (12-12-2026)

- **Reloj de mesilla y escritorio** (en Mi Onda, o con `?modo=reloj`): un reloj a pantalla completa con la pantalla siempre encendida (en el iPhone, desde iOS 18.4, en la app instalada). Seis esferas inspiradas en los estilos más usados en los relojes inteligentes, dibujadas de nuevo sin marcas ni diseños registrados, cada una en **tres colores**:
  - **Analógica** (azul, esfera blanca, verde inglés): índices en relieve, agujas facetadas y segundero suave.
  - **Cronógrafo** (negro, panda, azul): escala en el bisel, índices luminiscentes, subesferas de segundos, 24 horas y tiempo escuchando, y fecha.
  - **Modular** (colores, blanco, menta): la hora grande y tres datos de Onda: lo que suena, el temporizador de apagado y lo próximo de Mi emisora (o la escucha del mes).
  - **Números** (amanecer, océano, blanco), **Paletas** (negro, blanco, madera; las paletas caen al cambiar el minuto) y **Palabras** (cálido, blanco frío, ámbar; la hora escrita en español).
- Un toque muestra los controles (esfera, color, modo noche, lo que suena, reproducir o pausar y el temporizador); se ocultan solos.
- **Modo noche** en rojo tenue: automático de 22:00 a 7:00, o a mano. La esfera se mueve un poco cada minuto para no marcar la pantalla. En el modo coche no se dibuja.

## Onda 2.5.0 (12-12-2026)

- **Publicidad en la radio**: el botón «Anuncios» bajo el título pone una alternativa al momento: una canción de Mi música (y vuelve al acabarla), otra emisora o un sonido de fondo (y vuelve pasados 2 a 5 minutos). Mientras tanto, el botón pasa a «Volver a…» para regresar antes. Si la emisora marca su publicidad en la información de lo que suena, salta solo (se puede apagar). Se elige en Ajustes, «Publicidad en la radio». Si la alternativa elegida no está (sin canciones, sin la emisora), suena el sonido.
- **Programas de la emisora**: el botón «Programas» busca los podcasts que publica la emisora que suena.
- **Sonidos para dormir o concentrarse** (en Mi Onda): lluvia, mar, viento, chimenea, ruido rosa y marrón. Se generan en el teléfono, sin datos, como un bucle de un minuto sin costuras; suenan con la pantalla bloqueada y respetan el temporizador de apagado.

## Onda 2.4.3 (12-12-2026)

- «Casete portátil» y «Clásica», en vertical: el interruptor de color va junto al borde derecho (antes tapaba en parte el botón «Volver») y «Letra» pasa a ser un botón redondo con su icono junto a «Volver». Probado en anchos de 375 y 390 puntos.

## Onda 2.4.2 (12-12-2026)

- **«Casete portátil»** (en Efectos, a pantalla completa): un reproductor de casete de bolsillo de diseño propio, sin marcas reales. Por la ventana se ve una cinta de 90 minutos con la **etiqueta escrita a bolígrafo azul** (álbum o emisora, artista y canción) y la cinta pasando **poco a poco** de un carrete al otro según lo escuchado, cada carrete a su velocidad. En la radio, una **cara de 45 minutos que se da la vuelta**.
- **Teclas que se hunden** en el canto, con un «clac» mecánico: ▶ se queda abajo mientras suena; ■ pausa y la hace saltar; ◀◀ y ▶▶, un toque, anterior y siguiente; mantenidas, en tu música y los podcasts, rebobinan y avanzan.
- **Interruptor de color** arriba: negro o aluminio. «Clásica» y «Clásica metal» pasan a ser una sola entrada, con su interruptor de grafito o metal. Se recuerda el último elegido.
- El aparato y la etiqueta se dibujan una sola vez; cada imagen sólo redibuja lo que se mueve. En el modo coche no se dibuja nada.
- La letra manuscrita es la del sistema en el iPhone; en los demás, Caveat (de uso libre), cargada con Manrope.

## Onda 2.4.1 (12-12-2026)

Onda Viaje:
- **Horas fijas** de una emisora, de un **episodio pendiente** (dura lo que dure) o de **tu música**. Al añadir una, se sugiere la siguiente hora libre: el final de la última o, si no hay, la siguiente hora en punto. La fila de añadir es más compacta.
- **Cuándo suena cada episodio**: «Cuando encaje» (como antes), «Al empezar», «Al final» o «A una hora…», que lo pone en la fila de horas fijas.
- **La mezcla sólo cuenta lo que hay**: sin canciones, sin emisoras elegidas o sin podcasts pendientes, esa parte no aparece y se dice por qué.
- **Conexión**: en lugar de «Buena / Irregular / Sin conexión», una casilla «Viajaré sin cobertura (sólo lo descargado y tu música)». El aviso de descargar los episodios sale siempre que el plan tenga alguno sin descargar.

## Onda 2.4.0 (12-12-2026)

- **La letra de las canciones**, apagada hasta que se activa en Ajustes, «Qué está sonando». Se busca en LRCLIB, una base abierta de letras (se envían artista y título). Un botón «Letra» bajo el título, y también en el tocadiscos y en «Clásica», abre su pantalla; sólo aparece si hay letra.
- **En la radio**: Onda sabe qué suena y desde cuándo, pero no el segundo exacto. Enseña unas siete líneas con una franja central más clara («vas por aquí») que avanza al ritmo de la canción (con las marcas de tiempo de la letra; si no las hay, repartida en su duración). Si no coincide, se arrastra con el dedo y Onda **aprende el desfase de esa emisora** para las siguientes canciones. La primera canción tras conectar ya había empezado: se coloca a mano sólo para ella. Los desfases se ven y se olvidan en Ajustes.
- **En Mi música**: va al segundo y marca la línea que suena.
- En el modo coche no se dibuja.

## Onda 2.3.6 (12-12-2026)

- Los iconos de **modo coche** y **Ajustes** de la cabecera son algo mayores y están más separados, para no pulsar uno por otro.
- **Registro de reproducción apagado por defecto**: sólo guarda algo si se activa a mano en Ajustes; como mucho los últimos 150 sucesos, de 120 caracteres; se apaga y se borra solo a las 24 horas, y al apagarlo se borra. Lo que guardaron la 2.3.4 y la 2.3.5 se borra al actualizar. Nunca sale del dispositivo.

## Onda 2.3.5 (12-12-2026)

- **Pantalla bloqueada**: el registro de reproducción mostró que, con la pantalla bloqueada y nada sonando, el iPhone no deja abrir una conexión nueva hasta que se vuelve a mirar el teléfono. Ahora, al reanudar una emisora desde el sistema, se sigue con lo que el reproductor ya tenía recibido (sin conexión nueva, unos segundos por detrás del directo). Sólo si no le queda nada se vuelve a pedir el directo.

## Onda 2.3.4 (12-12-2026)

- **Pantalla bloqueada**: al reanudar una emisora pausada (botón del sistema o reanudación fuera de Onda), ya no se desmonta el reproductor para crear otro: se vuelve a pedir el directo sobre el mismo y se reproduce. Con la pantalla bloqueada, el iPhone no deja arrancar un reproductor nuevo.
- **Registro de reproducción** (Ajustes): los últimos 150 sucesos del reproductor (conectar, play aceptado o rechazado, cargando, atascado, error, botones del sistema, pantalla oculta…), con 🔒 si Onda estaba en segundo plano. Se puede copiar y borrar; sólo se guarda en el dispositivo.

## Onda 2.3.3 (12-12-2026)

- **Pantalla bloqueada**: al reanudar una emisora pausada desde la pantalla bloqueada (o los auriculares, o el coche), el iPhone reanudaba el reproductor tal cual, con la conexión ya cortada, y no sonaba. Ahora Onda vuelve a conectar con el directo.
- **«Clásica» en vertical**: más margen arriba, para que nada quede bajo la cámara, y un botón «Volver» grande. Los botones de las barras de título son algo mayores y, como «EQ» y «LISTA», responden en una zona más amplia.
- **Modo coche**: no se dibuja ningún efecto ni carátula (tocadiscos, «Clásica») ni se anima nada detrás, para ahorrar batería.

## Onda 2.3.2 (12-12-2026)

- **Tocadiscos con perspectiva**: el plato y el disco se ven inclinados, posados sobre la lámina de agua, con el canto de aluminio del plato, el grosor del vinilo, el tapete, una sombra de contacto sobre el agua y el canto reflejado en ella. Se dibujan en planta y se inclinan, así que no pierden nitidez.
- **Se nota que gira**: los puntos estroboscópicos del borde y del canto del plato, las motas del vinilo y la etiqueta giran juntos; el brillo de la luz en los surcos se queda quieto, como en un disco de verdad.
- **El brazo se eleva** al pausar (con su columna y la sombra que se queda en el disco y se difumina) y baja al surco al reproducir.
- Las ondas del agua también se ven en perspectiva, y las gotas caen junto al canto del plato.

## Onda 2.3.1 (12-12-2026)

- **«Clásica» y «Clásica metal»** (en Efectos, a pantalla completa): un reproductor de escritorio de los 2000 dibujado de nuevo para Onda, sin gráficos, nombres ni logotipos de ningún programa real. «Clásica» es de metal grafito con pantallas verdes; «Clásica metal», de mediados de los 2000, con metal brillante, formas redondeadas y luz azul. Se dibujan a la resolución de la pantalla.
- Tres ventanas: la principal (tiempo, título que se desplaza, kbps, luces DIRECTO y EN DISCO, analizador u osciloscopio, posición, transporte, ♥, aleatorio y repetir), el **ecualizador de 10 bandas** con preamplificador y la **lista** (Favoritas, Podcasts pendientes y Mi música). En vertical van apiladas; en horizontal, la lista a la derecha. «EQ» y «LISTA» las pliegan.
- El ecualizador, el preamplificador y el balance **actúan donde el sonido pasa por el navegador** (tus canciones y las emisoras que lo permiten, fuera del iPhone). Donde no, la luz dice «SOLO VISUAL». En iPhone el volumen y el balance se ven, pero no se mueven.
- Se abren también con `?modo=clasica` y `?modo=clasica-metal`.
- **Arreglado**: en el tocadiscos, si la portada viene de un servidor que no deja leer sus píxeles, el reflejo mostraba el cartel de texto en lugar de la portada. Ahora refleja la portada.
- **Arreglado**: en el ordenador, las filas de etiquetas (estilos de radio y categorías de podcasts) no se podían desplazar. Ahora se mueven con la rueda del ratón o arrastrando, y tienen una barra fina.

## Onda 2.3.0 (12-12-2026)

- **Mi Onda** es la quinta pestaña de la biblioteca. Contiene Mi emisora y Onda Viaje. Si eliges otro contenido se ofrece reanudar durante ocho segundos. Desde Mi Onda puedes reanudar, editar o detener la programación sin borrar tu emisora.
- **Modo coche** muestra la portada y el logo de la emisora si están disponibles. Si falla la imagen de la canción, se conserva la de la emisora.
- **Qué está sonando** activa de forma predeterminada los tres lectores opcionales y guarda los últimos 50 títulos. Se respetan las elecciones anteriores. El catálogo consulta MusicBrainz y Cover Art Archive. ICY puede consumir datos adicionales.
- En **Ajustes → Aspecto y sonido** elige Ahorro, Equilibrado o Máxima calidad. Las consultas periódicas se hacen cada 90, 60 o 30 segundos, respectivamente, con esperas mayores tras fallos. ICY espera al menos un minuto. Ahorro suspende ICY y las nuevas descargas automáticas. Los tamaños de portada dependen del proveedor. El consumo musical indicado estima los cuerpos recibidos de las consultas, sin cabeceras ni imágenes.
- **Ajustes → Almacenamiento** permite vaciar las imágenes externas y ajustar su límite. Al superar 150 MB se baja a 100 MB por defecto. Se priorizan las favoritas y las recientes. No hay un máximo por número de imágenes. La limpieza por antigüedad es opcional y retira imágenes sin uso durante siete días salvo logos favoritos. La estimación del sitio puede incluir otras páginas del mismo origen.
- La calidad inicial de las portadas de radio es alta. En Aspecto y sonido puedes elegir alta, estándar, reducida o solo logo. El catálogo intenta 1200 px, 500 px y 250 px en ese orden si falla una imagen de calidad alta. Las emisoras con una única resolución conservan la original. Cada perfil propone una calidad y puedes cambiarla después de forma independiente.
- Ajustes abre un apartado a la vez. Almacenamiento permite reducir los historiales, las fichas de podcasts y el espacio para las imágenes, incluso a cero para la caché de imágenes de Onda. La caché HTTP del navegador se gestiona aparte. La música importada empieza sin límite propio y se puede limitar por tamaño de los archivos seleccionados. Los límites de audio no eliminan episodios ni canciones existentes.
- El límite inicial de podcasts es 500 MB e incluye las descargas parciales. Puedes descartar las interrumpidas en Almacenamiento. Se detienen las descargas que lo superen sin borrar episodios completos. El borrado al terminar un episodio es opcional. Se conservan música personal, ajustes y programación.

## Onda 2.2.0 (12-12-2026)

- En **Ajustes → Qué está sonando**, activa la información musical de la radio. Conserva tu elección anterior. Si nunca la has activado, empieza desactivada. El historial guarda hasta 20 títulos en el dispositivo.
- La emisora sigue identificada al cambiar de canción. La portada se comparte entre los estilos, los efectos y el tocadiscos. En el coche tiene prioridad la emisora. Si faltan datos o falla la imagen, se mantiene la escucha y se recupera el logo.
- Se consulta directamente al proveedor de la señal por HTTPS o, en KISS FM España, por WebSocket. Hay lectores para Triton Digital, AzuraCast, Radio.co, Radiojar, laut.fm, Zeno, Icecast y SHOUTcast. La disponibilidad depende de los permisos del navegador, la señal concreta y los datos publicados. Puede haber desfase con el audio.
- **Buscar portadas que falten** permite consultar artista y título en MusicBrainz y pedir una imagen a Cover Art Archive. Se exige coincidencia de ambos campos. La edición puede variar. Las imágenes pertenecen a sus titulares.
- **Ampliar cobertura con ICY** lee muestras adicionales de la señal si faltan datos. Puede consumir datos móviles adicionales, que no se incluyen en la estimación de audio. Para Cadena 100 en HLS se consulta la señal MP3 nacional. Las dos opciones adicionales son voluntarias y requieren activar la información musical.

## Onda 2.1.1 (12-12-2026)

- La presentación «Qué es Onda» (bienvenida y Ajustes) tiene una pantalla nueva, «Tu emisora y tus viajes», que explica Mi emisora y Onda Viaje.

## Onda 2.1 (12-12-2026)

- **Onda Viaje** (en Favoritas): dices cuánto dura el trayecto y Onda prepara un plan con tu música, la radio y tus podcasts pendientes. Se elige la mezcla (arrastrando una barra o con «Más música», «Equilibrada» y «Más charla»), las emisoras, los episodios pendientes de los podcasts que sigues, **horas fijas** al segundo, la conexión en el camino (buena, irregular o sin conexión) y los datos móviles del viaje.
- Cómo reparte el tiempo: primero las horas fijas; después los episodios, **enteros** (el empezado primero); luego la radio en bloques de unos 30 min, y **tus canciones, al azar**, rellenan cada hueco. Sin conexión, solo tu música y lo descargado.
- **El plan**: un horario orientativo con lo que gasta cada bloque, que se puede ordenar o recortar, y **la comprobación antes de salir**: cuánto suena sin conexión, los datos previstos y qué conviene descargar.
- Durante el viaje: una barra del viaje bajo el título y en el modo coche, con lo que queda y lo que viene; ⏮ ⏭ pasan de bloque y los avisos de las horas fijas son los de Mi emisora. Tras una parada de 10 min o más, al volver a sonar Onda **pregunta si alarga el viaje**. Si te acercas al límite de datos, la radio que falta se cambia por música. Al llegar, termina lo que suena y **sigue la última emisora**.
- Se guardan **hasta 5 viajes** (el último usado, primero).

## Onda 2.0 (12-12-2026)

- **Mi emisora** (en Favoritas): tu propia emisora con radio, podcasts y tu música, con nombre, logo y color propios. Se organiza en **franjas** por días y horas (de fábrica: mañanas, tardes y fin de semana) y cada franja en **bloques**: una emisora durante unos minutos, radio de un estilo, unas canciones tuyas o el siguiente episodio pendiente. Un bloque puede ir después del anterior o **a una hora exacta** (hora, minuto y segundo, o cada hora en un minuto).
- **Aviso de cambio**: 10 s antes de un bloque a hora exacta suena un «tin-ton» y aparece la tarjeta: «Cambiar» (por defecto, con cuenta atrás), «Seguir con lo que suena» o «Al terminar lo que suena». En el reloj, la pantalla de bloqueo y el coche, ⏭ cambia y ⏮ sigue. Con la pantalla bloqueada se cambia a la hora prevista.
- **Volver**: si eliges seguir con lo que suena, o pones algo a mano, la programación queda en pausa y «Volver» aparece junto al estado y, en el modo coche, encima de las memorias.
- Las canciones guardan su duración (para Onda Viaje).
- Especificación completa: `docs/programacion.md`.

## Onda 1.10.2 (12-12-2026)

- Los seis logotipos transparentes se usan en la cabecera, la bienvenida, el favicon, el reproductor sin carátula y las etiquetas sin logo. Cada variante incluye logo.svg y PNG de 32, 192 y 512 px.
- Los iconos de instalación, las miniaturas de Ajustes y la imagen de reserva de la pantalla de bloqueo mantienen su fondo.
- Los seis manifiestos ofrecen una silueta monocromática para que el sistema le aplique su propio color cuando el navegador y el lanzador lo admitan.

## Onda 1.10.1 (12-12-2026)

- El pie de la biblioteca muestra la misma versión y fecha que Ajustes. Se corrigen las fechas de la documentación según el historial de Git.

## Onda 1.10.0 (12-12-2026)

- En Ajustes → Icono de Onda se puede elegir Original (por defecto), Claro, Oscuro, OLED, Liquid Glass o Retro Hi-Fi. «Seguir la apariencia del teléfono» alterna entre Claro y Oscuro sin cambiar el estilo del reproductor.
- La selección se guarda en el dispositivo y se aplica a la cabecera, la bienvenida, las imágenes de reserva, las etiquetas sin logo y el favicon. Las portadas existentes tienen prioridad.
- Los seis manifiestos mantienen el mismo identificador, inicio y ámbito. Se ofrece al navegador el icono elegido para la instalación. El sistema puede seguir mostrando el icono anterior en la pantalla de inicio.
- Cada carpeta de icons/ contiene el original SVG, PNG de 32, 180, 192, 512 y 1024 px y una variante de 512 px con margen para máscaras. Los tamaños usados en la app se guardan para uso sin conexión.

## Onda 1.9.1 (12-12-2026)

- Seguridad: política de seguridad de contenidos (CSP) en `index.html`; sin código en línea.
- La copia de logos para usar sin conexión guarda sólo los que se pueden leer, y como mucho 150 (los «opacos» cuentan como varios MB y podían llenar el espacio de las descargas).
- Cancelar una descarga, o «Borrar todo» con descargas en marcha, ya no deja restos en el almacén.
- El consumo de datos de la radio se guarda una vez por minuto, no cada 5 segundos.

## Onda 1.9 (12-12-2026)

- **Bienvenida**: la primera vez que alguien abre Onda (por ejemplo, desde un enlace en WhatsApp) ve siete pantallas que se deslizan: qué es, que es gratis y sin anuncios, radio, podcasts, coche, su música y efectos, Mi emisora y Onda Viaje, y cómo ponerla en la pantalla de inicio de su teléfono (iPhone o Android). Se puede volver a ver en Ajustes, «Qué es Onda», o con [?modo=conoce](https://kikomez.github.io/onda/?modo=conoce).

## Onda 1.8.1 (12-12-2026)

- Tocadiscos: la estantería tiene un orden fijo (favoritas y después lo reciente); el disco que suena está «sacado», y «anterior» y «siguiente» ponen el de su izquierda y el de su derecha.
- Brazo realista en Tocadiscos y Vinilo: base de metal cepillado, contrapeso, brazo tubular, cápsula en ángulo con aguja y levantador, y soporte de reposo.
- Las etiquetas impresas llevan siempre el logo de la emisora; «33⅓» sólo en los vinilos.
- Radio analógica: vúmetro de aguja en lugar del «ojo mágico».

## Onda 1.8 (12-12-2026)

- **Tocadiscos** (primera opción de «Efecto visual», o `?modo=tocadiscos`): la carátula grande con su reflejo en un agua oscura que se ondula con la música, el vinilo girando con su aguja y, a los lados, los lomos de tus favoritas y recientes (tócalos para escucharlos). Toca el agua para lanzar ondas.
- La etiqueta de los vinilos es papel impreso con el nombre y «33⅓»; si hay una portada buena (podcasts, tus canciones o logos grandes), se ve la portada.
- Lámpara de lava, Neón y Polvo de estrellas, rehechos con la tarjeta gráfica: cera iluminada que se funde (unión suave de Inigo Quilez), tubo de neón con brillo y suelo reflectante, y una galaxia de catorce mil estrellas.

## Onda 1.7.2 (12-12-2026)

- El estado («En directo», «En pausa», «Cargando…») es una etiqueta centrada sobre el nombre de lo que suena.
- Botones de coche y ajustes más grandes, para pulsarlos con facilidad.
- El logo de la emisora se ve mayor, sobre un disco claro con un aro de su color.
- Modo coche: nombres centrados. El aviso de versión nueva aparece en el centro de la pantalla.

## Onda 1.7.1 (12-12-2026)

- Los efectos a pantalla completa miden su lienzo en pantalla: en iPhone ya no se ven estirados.
- Aurora boreal más tranquila, sin destellos; los paisajes se dibujan en cada fotograma.
- Modo coche: memorias grandes otra vez y nada bajo la barra del sistema.
- «Efecto visual»: el título y la X quedan siempre visibles.

## Onda 1.7 (12-12-2026)

En Android, abre la web en Chrome y elige «Instalar aplicación» o «Añadir a pantalla de inicio». Abre Onda una vez con conexión antes de usarla sin ella.

- **Pantalla principal**. En el móvil en vertical el reproductor ocupa la pantalla; la biblioteca (Favoritas, Radio, Podcasts, Archivos y Mi Onda) aparece al deslizar hacia arriba o tocando el asa inferior. Mientras conecta, el botón de reproducir gira.
- **Ajustes** (rueda dentada, arriba). Efecto visual, estilo (Onda, Cristal, OLED, Minimal), calidad de señal y ecualizador (no aparece en iPhone: allí el sonido va por el reproductor del sistema para seguir sonando con la pantalla bloqueada).
- **Efectos**, por grupos. Sobre la carátula: Ondas, Vinilo sobre el agua, Estanque y Radio analógica. Paisajes (dibujados con la tarjeta gráfica): Océano, Horizonte, Aurora boreal y Espacio profundo. Luz y color: Polvo de estrellas, Neón cromático y Lámpara de lava.
- **Coche**. Seis memorias con nombre corto, tema de día o de noche y un episodio de reserva descargado: si se corta la radio, «Reserva» cambia a ese episodio y «Volver a radio» recupera la emisora. También se abre directamente con [?modo=coche](https://kikomez.github.io/onda/?modo=coche).
- **Radio**. Enlaces HTTPS directos o listas M3U y PLS de señales alternativas; calidad elegida entre señales de la misma emisora; consumo mensual estimado; títulos opcionales de servidores Icecast compatibles.
- **Podcasts**. RSS con audio HTTPS, capítulos, marcadores y suscripciones traídas de otra app con OPML. Las descargas se guardan por trozos: si se interrumpen, al volver a pulsar descargar siguen donde iban (si el servidor lo admite).
- **Música**. Selección de canciones, aleatorio y repetición.

## Publicar una versión

Las actualizaciones llegan solas: al abrir Onda con conexión se carga lo publicado y la copia sin conexión se renueva. Al abrir una versión nueva por primera vez, la app muestra un aviso con la versión, la fecha y las novedades.

**Cada actualización publicada lleva una versión y una fecha nuevas.** Antes de subir a `main`, cambia a la vez:

1. `app.js` → `VERSION`, `FECHA` (AAAA-MM-DD) y `NOVEDADES` (una o dos frases para el aviso).
2. `index.html` → el número `?v=` de `preferences.css`, `tags.js`, `fx.js`, `deck.js`, `clasica.js`, `casete.js`, `letra.js`, `sonidos.js`, `reloj.js`, `programa.js`, `music.js` y `app.js`.
3. `sw.js` → `APP` (`onda-app-vNN`) y los mismos `?v=` en `SHELL`.
4. Este README → el apartado de la versión con su fecha.

Si sólo cambias `app.js` sin subir los números, quien tenga la app abierta puede seguir unos minutos con la versión anterior.
