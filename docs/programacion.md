# Programación: Mi emisora y Onda Viaje

Especificación acordada antes de programar. **Fase 1 (Mi emisora) construida en Onda 2.0** y **fase 2 (Onda Viaje) en Onda 2.1**, las dos en `programa.js`.

## Objetivo

Resolver «¿qué escucho ahora?» con una sola pulsación, aprovechando que Onda reúne tres fuentes: radio en directo, podcasts y la música del propio usuario.

- **Mi emisora**: una programación que diseña el usuario, con nombre, logo y estilo propios.
- **Onda Viaje**: una programación que Onda prepara para la duración de un trayecto.

Las dos funcionan con el mismo **motor de programación**.

## Conceptos

- **Programa**: una lista ordenada de bloques.
- **Bloque encadenado**: empieza cuando termina el anterior. Nunca entra en conflicto; si algo se retrasa (una llamada, una pausa), todo se corre.
- **Bloque a hora fija**: empieza a una hora exacta, con **hora, minuto y segundo** (por ejemplo, las noticias de una emisora a las 9:00:00). Existe en Mi emisora y en Onda Viaje.

### Tipos de bloque

| Bloque | Qué suena | Cuándo termina |
|---|---|---|
| Radio | una emisora concreta, en directo | al cumplirse sus minutos |
| Radio por estilo | una emisora del estilo elegido | al cumplirse sus minutos |
| Mi música | N canciones del usuario, en orden o al azar | al acabar la última canción |
| Podcast pendiente | el episodio empezado o el más reciente sin escuchar de los que sigue | al acabar el episodio |

## Mi emisora

- **Plantillas** para empezar con un toque: «Mañana informativa», «Tarde musical», «Viaje». Se pueden editar.
- **Editor de bloques**: añadir, quitar, ordenar y fijar la hora de un bloque. Debe ser comprensible para personas poco tecnológicas.
- **Identidad**: nombre, logo y color propios. Se muestra con la etiqueta impresa de los discos, en el reproductor, el modo coche, el tocadiscos, la pantalla de bloqueo y el coche.
- **Franjas**: reglas por hora y día (mañanas, tardes, fin de semana). Se aplican al pulsar «Escuchar mi emisora».
- **Compartir** por enlace: emisoras y podcasts por su identificador; los bloques de música personal quedan como «música de quien la escuche». Nunca viajan archivos personales.
- **Límite**: no puede arrancar sola con la app cerrada (por ejemplo, como despertador). El iPhone no lo permite a una web.

## Onda Viaje

El usuario elige:

- **Duración** del trayecto (y, si quiere, un nombre: «Madrid → Valencia»). Onda no puede leer la ruta de Google Maps ni de Waze.
- **Proporción** entre música, radio y podcasts.
- **Contenidos pendientes** que quiere incluir.
- **Episodios completos**: sólo episodios que quepan enteros en el tiempo restante.
- **Horas fijas**: por ejemplo, las noticias de una emisora en punto.
- **Sin conexión** y **datos móviles disponibles**: Onda estima el consumo (kbps de las emisoras, tamaño de los episodios) y prioriza lo descargado.

**Comprobación antes de salir**: cuánto tiempo cubre lo descargado y qué falta («Te faltan 40 min sin conexión: descargar 2 episodios (110 MB)»). Las descargas sólo avanzan con Onda abierta.

La tabla de horas es orientativa: pausas y llamadas desplazan los bloques encadenados; los de hora fija se respetan con el aviso de cambio.

### Decisiones (12-12-2026)

- Pantallas validadas en la maqueta: preparar, el plan con la comprobación, la barra del viaje bajo el título y el modo coche.
- **Viajes guardados**: hasta 5, el último usado primero.
- **Paradas**: si lo que suena se para 10 min o más, al volver a sonar Onda pregunta sola si alarga el viaje (+15 min, +30 min, +1 h o no). Sin respuesta en 30 s, no se alarga.
- **Al llegar**: termina lo que suena y sigue la última emisora del viaje.
- **Episodios**: solo los pendientes de los podcasts que sigues (los empezados y, de cada podcast, los dos más nuevos sin escuchar).
- **Canciones**: al azar, sin repetir hasta agotar la lista.

### Cómo reparte el tiempo

1. Las horas fijas (si son después de la llegada, o sin conexión, no entran y se avisa).
2. Los episodios elegidos, enteros y en el primer hueco donde caben, hasta la parte de podcasts de la mezcla (con un margen).
3. Lo que queda, entre radio (bloques de unos 30 min, alternando emisoras) y música (bloques de unos 25 min), intercalados; el último bloque de cada hueco lo ajusta hasta la hora fija o la llegada. Dos bloques de música seguidos se juntan.
4. Con límite de datos, la radio que no cabe pasa a música. Durante el viaje se cuentan los datos (radio por sus kbps, episodios sin descargar a unos 128 kbps) y, si un bloque de radio no cabe en lo que queda, suena música.
5. Si el plan se queda corto antes de la llegada, se rellena con radio y música.

## Aviso de cambio programado

Cuando llega un bloque a hora fija y está sonando otra cosa:

- **Empieza 10 s antes** de la hora marcada (8:59:50 para un cambio a las 9:00:00) y el cambio ocurre **exactamente a la hora marcada**.
- **Sonido**: «tin-ton», dos tonos suaves y graves con entrada y salida suaves; se repite una vez a los 5 s si no hay respuesta. No debe alarmar.
- **Tres opciones**, elegidas en el momento, con botones grandes y una sola pulsación (válidas para quien conduce):
  1. **Cambiar** a la hora prevista. Opción por defecto, con cuenta atrás de 10 s.
  2. **Seguir con lo que suena**: la programación queda en pausa.
  3. **Al terminar lo que suena**: cambia cuando acabe el episodio o la canción.
- **Modo coche**: la tarjeta ocupa la pantalla, con botones a tamaño coche.
- **Pantalla bloqueada o app en segundo plano**: no se puede mostrar la tarjeta y el sonido probablemente no suene; se aplica la opción por defecto y el cambio ocurre a la hora prevista.
- **Apple Watch, pantalla de bloqueo y coche**: una web no puede mostrar pantallas propias en el reloj, pero sí el título y los botones del reproductor. Durante los 10 s del aviso:
  - el título pasa a «9:00 · Cadena X — ⏭ Cambiar · ⏮ Seguir»;
  - **⏭ = Cambiar**, **⏮ = Seguir con lo que suena**;
  - «Al terminar» sólo está en la pantalla del teléfono (el reloj sólo ofrece esos botones, y pausar pararía el sonido).
  - Hay que comprobar en el reloj que el título se actualiza a tiempo.
- **No** hay espera automática al final de un episodio: esperar es siempre una elección en el momento (opción 3).
- Las interrupciones (llamadas) no cambian nada de esto: el podcast interrumpido guarda su punto exacto, como ya hace Onda.

### Precisión

- Mientras suena algo, el motor usa los avisos del reproductor (varias veces por segundo) como reloj: el cambio ocurre con menos de un segundo de error, también con la pantalla bloqueada. No se usan temporizadores, que iOS frena con la pantalla bloqueada.
- **La radio por internet llega con retraso** respecto a la emisión real (entre 5 y 30 s según la emisora) y conectar tarda 1 o 2 s. Como la hora se fija al segundo, el usuario puede compensarlo (por ejemplo, 8:59:55). Onda no lo corrige sola: el retraso de cada emisora no se conoce de antemano.

## Volver a la programación

Si el usuario eligió «Seguir con lo que suena», el bloque saltado **no se pierde**:

- Al elegir otra fuente, Onda ofrece reanudar durante ocho segundos. La programación queda accesible en Mi Onda.
- En el coche solo queda el acceso de regreso si hay un viaje en curso.
- «Volver» pone el bloque saltado (una emisora, en directo en ese momento; un episodio, donde iba) y después la programación sigue con el reloj.
- En la siguiente hora fija se vuelve a preguntar.
- En los ajustes de la programación habrá «Dejar la programación» para no recibir más avisos ese día.

## Preparar lo siguiente (2.5.6)

- **Episodio sin descargar**: un minuto antes del cambio (fin del bloque de radio, de la última canción del bloque de música o del episodio anterior, o la hora fija), se descarga en silencio, y empieza sin esperas y como descargado. Si al llegar el cambio no ha terminado, suena por internet como antes y la descarga se cancela (no se pagan los datos dos veces). También se cancela al parar la programación o al elegir algo a mano. Los podcasts que no permiten descargar desde una web no se preparan.
- **Radio por estilo**: la emisora se busca en el catálogo 15 s antes del cambio, y se usa esa.
- **Radio**: su audio no se precarga, porque sonaría retrasado respecto al directo.

## Cortes de cobertura

**Descartado** cubrirlos: ni colchón por detrás del directo ni pasar a contenido descargado. Si se corta la radio actúa la reconexión de siempre y la programación sigue con el reloj: si el bloque de radio termina sin cobertura, empieza el siguiente.

## Arquitectura (para no estropear lo existente)

- Un fichero nuevo, `programa.js`, como `deck.js`: usa las piezas que ya existen (poner una emisora, un episodio o una canción) a través de una pequeña interfaz de `app.js`.
- Cambios mínimos en `app.js`: avisar al motor cuando algo termina o avanza, y que «anterior» y «siguiente» (también ⏭ ⏮) pasen de bloque cuando haya una programación activa o un aviso en curso.
- Datos en claves nuevas del almacén; ninguna migración de lo existente.
- Mi música necesita conocer la **duración de cada canción**: se calcula una vez al añadirla.
- Pestaña Mi Onda para Mi emisora y Onda Viaje.

## Fases

1. Motor de programación + Mi emisora (plantillas, editor, identidad, horas fijas, aviso de cambio, «Volver»).
2. Onda Viaje sobre el mismo motor (duración, proporción, pendientes, episodios completos, sin conexión, datos, comprobación antes de salir).
3. Más adelante y aparte: rebobinado sólo en emisoras que ya lo permiten (HLS).

Cada fase es una versión con su número y fecha, y antes de publicar se repiten todas las pruebas.
