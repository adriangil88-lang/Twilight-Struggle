# Twilight Struggle — versión digital

Juego completo (reglas 2015 + FAQ v5, cartas opcionales 105/106/108 activables) en JavaScript puro, sin dependencias.

## Cómo usarlo
* **Un solo archivo:** abre `twilight_struggle.html` (funciona sin internet, incluye mapa y cartas).
* **Como app en el móvil (iPhone/Android):** sube la carpeta completa a cualquier hosting estático con HTTPS
  (GitHub Pages, Netlify, Cloudflare Pages…), ábrela en Safari/Chrome y usa *Compartir → Añadir a pantalla de inicio*.
  Queda como app de pantalla completa y funciona offline (service worker).
* `python3 -m http.server` en la carpeta sirve para probarlo en local.

## Modos
* **Contra la IA** (fácil / media / difícil), eliges bando.
* **2 jugadores en el mismo dispositivo** con pantalla de cortina para ocultar la mano.
* **Online entre dos dispositivos** (WebRTC punto a punto, sin servidor): el anfitrión genera un código, el otro
  jugador lo pega y devuelve otro código. La mano del rival nunca viaja al otro dispositivo.
* **IA contra IA** para ver partidas.

## Interfaz
Mapa con zoom/pellizco y botones de región; mano de cartas con las imágenes originales; los países que el rival ha
cambiado desde tu última jugada se resaltan con borde discontinuo y el cambio de influencia (+/−) sobre el mapa;
pestaña *Rival* con su última acción, eventos en efecto y mazos; registro completo.

## IA con autoaprendizaje
* Función de valor por bando (lineal + tanh) sobre rasgos del estado (PV, DEFCON, puntuación de regiones, países
  clave, mano propia, cartas de puntuación probables del rival…), entrenada por TD(λ) en partidas de autojuego
  (`train.js`, Node). Pesos preentrenados en `js/ai_weights.js`.
* Cada decisión se evalúa simulando cada jugada legal (evento/ops/espacio) y completándola con una política voraz.
  *Difícil* añade una respuesta simulada del rival con su mano determinizada.
* La IA sigue aprendiendo de tus partidas (se guarda en el dispositivo; menú → reiniciar aprendizaje).

## Archivos
`js/engine.js` + `js/events.js` reglas y 106 cartas · `js/ai.js` IA · `js/ui.js` interfaz · `js/net.js` online ·
`test_rules.js`, `test_random.js`, `test_ai.js` pruebas · `train.js` entrenamiento · `build_single.py` genera el HTML único.

## Escenarios y variantes
* **Late War** (turno 8, DEFCON 4, −4 PV; EEUU necesita 20 PV al final o con WarGames).
* **Guerra Civil China** (regla 12): espacio propio donde solo la URSS puede poner influencia; hasta que ponga 3 nadie tiene la carta de China y rigen las restricciones 12.4.
* **Puja de torneo**: influencia extra al empezar para el bando elegido (11.1.4). Retener cartas de puntuación pierde la partida siempre (11.1.2).
* No implementado: reparto alterno de cartas y el aviso de bordes de cartas (solo físico), 12.4.1 (Ussuri/Nixon con la carta de China sin dueño).

## Producto
Pantalla de título · ajustes (sonido, vibración, velocidad de animación, tema oscuro/claro/alto contraste, tamaño de letra,
modo daltónico, anuncios para lector de pantalla) · estadísticas y 11 logros · copia de seguridad (exportar/importar JSON con
partidas, aprendizaje de la IA y ajustes) · abandonar, tablas, emotes y reconexión en online · aviso legal (uso personal, © GMT).

## Reglas de torneo y opcionales del diseñador (pantalla de nueva partida)
- **Torneo: revelar cartas retenidas** (11.1.2 / fase F): al final de cada turno se muestran las cartas retenidas de ambos; retener una carta de puntuación pierde la partida. El reparto alterno (11.1.3, la URSS primero) y la puja (11.1.4) están siempre disponibles.
- **Realineamientos sin restricción de DEFCON.**
- **El jugador en fase no pierde influencia al realinear.**
- **Mezclar influencia y realineamientos** con la misma carta (botón "Cambiar a…"), sin influencia en países ya realineados ni realineamientos donde se colocó influencia en esa ronda.
- **Espacio: descartar sin tirar el dado.**

## Interfaz móvil (v11)
- Barra inferior: 💾 Guardar, 🎬 Repetir rival, 🌐 Países (buscador y selección precisa), 🃏 Pilas.
- Menús y listas como hojas inferiores: arrastra hacia abajo para cerrar, hacia arriba (o toca el asa) para ampliar.
- Zoom al tocar un país cuando el mapa está alejado (se desactiva en el menú).
- Háptica en colocar/quitar fichas, dados, golpes y DEFCON (en iPhone usa el truco del interruptor, iOS 17.4+).
- Durante el movimiento del mapa se desactivan los filtros SVG para ir más fluido.

## Gráficos originales (v13)
El tablero, las cajas de país, las fichas de influencia (con número), los marcadores de control y las pistas impresas (DEFCON, PV, turno, ronda, Ops militares, carrera espacial) son los gráficos del módulo original. `gen_orig.py` los convierte desde `Map.gif`, `F-*.gif`, `USA-n.gif`… a `assets/orig/*.webp`.

## v15 · Eventos en vigor y Crisis de los Misiles (según el módulo)
- Botón «Efectos (n)» en la barra inferior: muestra las franjas originales `use-*` (panel EEUU) y `sove-*` (panel URSS) de los efectos activos, leídos del estado real del motor (banderas `fl`/`tf`, Carrera Espacial).
- Crisis de los Misiles: la etiqueta original «MISSILE CRISIS» (`Actions-cmc.gif`) se muestra en Cuba (si la juega la URSS) o en Alemania Occ. y Turquía (si la juega EEUU), donde se puede cancelar.

## v16 · Efectos como en el módulo
- Un efecto con franja en ambos paneles (OTAN, Camp David, Poder Flower, SALT, De Gaulle, Willy Brandt, Mar del Norte, Derribad este muro, Imperio del Mal) se muestra en los dos, igual que en el módulo.
- Al terminar un efecto se muestra su franja de nivel 2 («FIN»), como hace el módulo al voltearla, hasta el final del turno siguiente.
- Texto de las franjas en español con el icono original; al tocarla se ve la franja original en inglés.
- Camp David verificado contra el motor: `EVCAN[13]` impide jugar la Guerra Árabe-Israelí como evento.

## v17 · Auditoría 4 (texto OCR de las 103 imágenes de cartas del módulo vs. motor)
- Corregido: Crisis de los Misiles — según el texto de la carta, EEUU (retirando 2 de Alemania Occ./Turquía) y la URSS (2 de Cuba) pueden cancelarla; antes solo podía el jugador que la jugó.
- Texto de la franja del Reformista corregido (solo bloquea golpes, no realineamientos).
- Discrepancias conocidas, NO resueltas: (1) Aldrich Ames: la imagen del módulo es la edición antigua (la URSS ordena las cartas); el motor implementa el «Remix» de la edición Deluxe (la FAQ v5 dice que lo sustituye), cuyo texto no figura en los archivos entregados. (2) Korean War: la imagen es de 1.ª ed. (baja DEFCON); el motor sigue la 2.ª ed./FAQ. (3) Cartas opcionales 105-109: no hay imagen ni texto en los archivos; sus reglas no se pueden verificar.
- `node test_audit4.js`

## v18 · Edición Deluxe
- Las imágenes de cartas del módulo son de ediciones anteriores; el motor sigue la Deluxe/FAQ v5. Al ampliar una carta afectada (11, 13, 21, 26, 31, 32, 35, 36, 40, 47, 50, 57, 62, 70, 73, 90, 98) se muestra una nota «Deluxe / FAQ» con la regla que aplica el motor.

- Aldrich Ames Remix: texto contrastado con la web (twilightstrategy.com/card-list): «The US reveals their hand of cards, face-up, for the remainder of the turn and the USSR discards a card from the US hand.» Coincide con el motor. Fuente única; no he visto la carta impresa.

## v18c — Auditoría 5 (juego entero)
- Verificado: referencias a assets (sin faltantes), lista de precaché del SW coherente (cartas 104–108 opcionales sin imagen: se tolera y la UI muestra texto).
- Nuevo `test_audit5.js` (15 pruebas): Carta China boca arriba al fin de turno, ops militares, DEFCON +1 al inicio de turno, 20 PV con/sin carta de puntuación retenida (10.3.1), retención de puntuación (ambos/uno), barajado del descarte y mano de 9, puntuación final (China, Europa, empate), DEFCON 1 / tope 5.
- Todas las suites pasan (rules, audit 1–5, cardfuzz, invariants, random, ai). Sin cambios de motor en esta ronda: no se halló ninguna discrepancia nueva.
- Límite honesto: no se puede garantizar el 100 %; quedan las cartas opcionales sin imagen y el Remix verificado sólo por una fuente web.

## v19 — Auditoría de UI móvil (aplicada)
- Mapa: ocupa 58 % de la altura en iPhone 14 Pro (antes ~40 %) y 48 % en SE. La barra de acciones pasa a un menú «⋯» en la cabecera (punto dorado si hay eventos en vigor); mano más compacta.
- Controles del mapa a la izquierda (no tapan la pista de ops militares de la URSS); chips de región y pestañas laterales a 44 px; fundido en los bordes de las filas desplazables.
- Tipografía mínima 11 px; «Ops. mil. (req. N)»; avisos (puntuación, etc.) compactos junto a la barra de acción.
- Iconos SVG propios (sin emojis) en cabecera, zoom y menú; tutorial actualizado.
- Toque tolerante: un toque en el mapa elige el país más cercano (≤28 px).
- Ajustes: título «Nueva partida», botones de modo con subtítulo, hoja alta, aviso de idioma del arte original.
- Horizontal: cabecera y botones de 44 px; las acciones rápidas ya son accesibles desde «⋯».
- No verificable aquí: háptica real (iOS Safari no tiene vibración; hay un truco con <input switch> en fx.js), gestos en un iPhone real.

## v20 — Adaptable a cualquier móvil, iPad y ordenador
- Probado en 20 tamaños: móviles 280–430 px (plegable, SE, 12/14/Pro Max, Pixel, Galaxy), iPad mini/Air/Pro vertical y horizontal, portátiles y monitores hasta 3440×1440. Sin desbordes de página, sin botones < 44 px, sin errores de consola.
- Encuadre del mapa: nunca se muestran franjas vacías (iPad vertical, ventanas altas); se vuelve a encuadrar al girar el dispositivo o redimensionar la ventana si el usuario no ha movido el mapa.
- Móviles muy estrechos (≤340 px): mano y texto más compactos. Horizontal bajo (SE): cabecera de una sola fila.
- Tabletas 601–1100 px: pistas de la cabecera más estrechas. Ordenadores de poca altura: mano más baja para dar mapa.
- Pantallas ≥1800 px: interfaz escalada ×1,25 (×1,5 desde 2400 px) y cartas más grandes; ventanas modales con ancho máximo 620 px.
- Altura con `dvh` (barras de Safari) y mapa 45–79 % de la pantalla según tamaño.

## v20b
- Corregido: en algunos móviles el mapa arrancaba entero y diminuto con una banda vacía debajo. `applyVB` ahora limita la altura al mapa (sin franjas) y el reencuadre automático ya no se desactiva por zooms programáticos (sólo por gestos del jugador).
- Durante la colocación inicial la mano está vacía por reglamento (las 8 cartas se reparten al empezar el turno 1; sólo la URSS ve la Carta China): se muestra una nota explicándolo.

## v21
- **IA con autoaprendizaje en decisiones opcionales**: movimiento, ataque, sacrificios, retiradas, defensa/ataque de objetivos y posicionamiento se eligen muestreando una política aprendida (REINFORCE sobre la autopartida), no siempre la misma opción. Los pesos incluidos no se han reentrenado a fondo: la política parte casi neutra y mejora al entrenar (`node train.js`). No se garantiza que juegue mejor, solo que varía y aprende.
- **Velocidad ½× / ×1 / ⚡** del turno de la IA (menú o selector en el aviso).
- **Cámara guiada**: durante el turno de la IA la vista sigue sus acciones con un subtítulo (se desactiva en el menú).
- **Vídeo 🎬**: repite la jugada del rival del turno anterior a ½× o ×1, con pasos.
- **Deshacer por puntos**: lista los puntos de tu turno e indica qué se deshace (incluido el beneficio del rival y los dados). Al volver, los dados se vuelven a tirar y el resultado puede ser distinto. No disponible online ni IA vs IA.

## v22 — Documentos PDF dentro del juego
- Menú ☰ → «📚 Documentos PDF» (también desde «Reglamento y FAQ»): desplegable con **Reglamento 2015**, **FAQ v5** y **Hoja de cartas opcionales** (los PDF del proyecto), con páginas fieles al original, zoom, ir a página y **buscador** de palabras/frases con resaltado, ▲▼ entre coincidencias y recuento por documento.
- Funciona sin conexión (páginas incluidas en el HTML y en la caché del PWA). En la versión carpeta hay además enlace al PDF original.
- Límites: el proyecto solo contenía esos 3 PDF (no hay playbook ni hojas de ayuda); la hoja de cartas es una imagen sin texto, así que no es buscable.


## v23 · Oráculo 2 (auditoría independiente)
Ver `tools/RULESAUDIT2.md`: 4 fallos reales corregidos (Quagmire/Bear Trap, instantáneas de influencia 6.1.1, jugador en fase tras Grain Sales), 11 mutantes detectados, límites declarados en el propio oráculo.


## v23b · Oráculo 3 (eventos)
Ver `tools/RULESAUDIT3.md`: 147 escenarios (una o más por cada carta), FAQ v5, 12 mutantes detectados, ops con modificadores ahora exactas en el oráculo 2.

## v23c — auditoría 4
Corrige Grain Sales (ops del EEUU, FAQ #67), el golpe tras CMC (FAQ #40) y un duplicado de Missile Envy. Ver `tools/RULESAUDIT4.md`.

## v23d — auditoría 5
Grain Sales en titulares: carta robada no jugable se devuelve, puede ser evento rival (4.5.C), Defectors cancela el titular de la URSS y puede ir a la Carrera Espacial (FAQ #67). Oráculo 5 (mazo, determinismo, clon JSON, 54 escenarios). Ver `tools/RULESAUDIT5.md`.

## v23e — auditoría 6
La puntuación final suma las seis regiones sin tope intermedio de 20 PV (regla 10.3.2). Oráculo 6: repuntuación independiente en miles de tableros y 28 escenarios (Formosan, ABM, Ask Not, Wargames, Chernobyl, Reformer). Ver `tools/RULESAUDIT6.md`.
