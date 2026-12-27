# Auditoría 5 con oráculo independiente (v23d)

## Qué añade
- `audit/oracle5.js` (`node audit/oracle5.js [partidas=60] [semilla=1] [A|B]`):
  - **Parte A** (partidas completas con conductor propio): orden del mazo (el robo toma siempre del tope, el mazo solo cambia al barajar), barajado del descarte (sin China ni eliminadas), composición por eras (Guerra Media en T4, Tardía en T8, opcionales solo con la opción), **determinismo** (misma semilla y respuestas → mismo estado) y **clon JSON a mitad de partida** (la partida guardada/en línea continúa idéntica).
  - **Parte B** (54 escenarios): ramas encadenadas y temporización de M1/M4 contra el texto de las cartas (imágenes del .vmod y PDF opcionales) y la FAQ v5: Olympic (boicot, empate, +2), Summit (regiones), Junta (FAQ #47: golpe libre sin ops militares, otra región), Ortega, Tear Down con DEFCON 3 (FAQ #96), CMC + Junta (FAQ #40), Aldrich Ames Remix, Star Wars, Special Relationship, Our Man in Tehran (reconstruye y baraja), Quagmire/Bear Trap (descarte 2+, tiradas 3/5, sin carta, puntuación, Missile Envy forzada, Red Scare), WWBY + Quagmire, Missile Envy + WWBY a DEFCON 2, Grain Sales en titulares.
- `audit/mutation5.js`: 17 mutantes (mazo, eras, barajado, determinismo, China, Grain Sales, Defectors, Junta, Quagmire, Olympic, Tehran, Aldrich, Summit, Star Wars…): todos detectados.

## Fallos reales corregidos (motor)
1. **Grain Sales en titulares perdía la carta**: si la carta robada no podía jugarse (UN Intervention, FAQ #32) se descartaba en vez de devolverse. Ahora se devuelve y Grain Sales opera con sus 2 ops.
2. **Grain Sales en titulares solo ofrecía cartas propias**: la regla 4.5.C obliga a crear un titular «aunque ayude al rival». Ahora puede jugarse cualquier carta (menos China y UN Intervention) como evento.
3. **Defectors robada con Grain Sales** (FAQ #67) no cancelaba el titular de la URSS cuando el del EEUU se resuelve antes; ahora sí (y no si la URSS ya se resolvió). Se quitó un descarte duplicado de Defectors.
4. **Grain Sales en titulares + Carrera Espacial** (FAQ #67): la carta robada puede ir al espacio si sus ops bastan; no estaba ofrecido.
5. (v23c, ya corregido antes de esta tanda) Missile Envy duplicada.

## Falsos positivos del oráculo (documentados)
- Our Man in Tehran: «Remaining drawn cards are returned to the draw deck, and it is reshuffled» (carta 108): el reordenado del mazo es correcto.
- Oráculo 2, regla 2.2.2: en titulares (4.5.C) se puede jugar como evento una carta del rival; ahora exento.
- Junta/Ortega: los golpes libres no cuentan como ops militares (regla 8.2.5, FAQ #47): mi expectativa inicial estaba mal.

## Límites (impresos por el propio oráculo)
P1 conductor aleatorio uniforme, no IA entrenada; P2 expectativas leídas por mí de las cartas/FAQ, y la carta 98 del .vmod 2.5 trae el texto antiguo mientras el motor sigue el Remix Deluxe de la FAQ; P3 sin escenario aún: ABM/Missile Envy en titulares, Ask Not + Aldrich, Formosan en puntuación final, Wargames con efectos pendientes, Chernobyl/Reformer con extras de Grain Sales; P4 robo aleatorio solo por orden/composición; P5 combinaciones de 3+ eventos solo al azar. **No se puede afirmar 100 %.**
