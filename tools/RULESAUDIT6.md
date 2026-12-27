# Auditoría 6 con oráculo independiente (v23e)

## Qué añade
- `audit/oracle6.js` (`node audit/oracle6.js [tableros=2000] [semilla=1] [A|B]`):
  - **Parte A, repuntuación independiente**: una segunda implementación de las reglas 10.1/10.3 (tabla de puntuación, presencia/dominio/control, +1 por país de batalla, +1 por país adyacente a la superpotencia rival, Sudeste Asiático con Tailandia ×2, Formosan Resolution, exclusión de Shuttle Diplomacy, victoria por control de Europa, puntuación final con China Card y desempate) comparada con el motor en miles de tableros aleatorios (60 % con una región favorecida para llegar a Dominio/Control).
  - **Parte B, 28 escenarios** de los límites P3 de la auditoría 5: Formosan (Taiwán BG solo para puntuar si EEUU lo controla, no para golpes, cancelada por China de EEUU incluso en la Carrera Espacial, bono en puntuación final), ABM Treaty (DEFCON +1 y 4 ops; también en titulares/Missile Envy, FAQ #57), Ask Not (descarta Puntuación, mismo número, mazo casi vacío), Wargames (las 3 opciones de la FAQ #100, no se retira por encima de DEFCON 2), Chernobyl (FAQ #94: sí realinear/golpear, no colocar), Reformer (4/6 fichas, sin golpes en Europa), Glasnost + Reformer + Chernobyl (FAQ #90), Grain Sales + Chernobyl/Brezhnev.
- `audit/mutation6.js`: 22 mutantes (tablas, dominio, control, adyacencia, SEA, China Card, Formosan, Shuttle, Europa, ABM, Wargames, Ask Not, Chernobyl, Reformer, tope de PV…): todos detectados.

## Cambio de motor
- **Puntuación final sin tope intermedio (regla 10.3.2)**: «Every Region’s score must be calculated before final victory is determined… these new VPs are added to the current score». El motor recortaba el marcador a ±20 región a región; con una racha que pasara de 20 y luego bajara, el ganador podía invertirse. Ahora se suman las seis regiones sin tope y se decide al final (el marcador se muestra recortado). Hallado por el oráculo 6 en 1 de cada 3000 tableros aleatorios.

## Detalle menor
Our Man in Tehran con el mazo vacío baraja el descarte sin avisar: ahora se registra («Se baraja el descarte»).

## Falsos positivos
Ninguno en esta tanda (las expectativas erróneas de mis escenarios —ops de Duck and Cover al golpear con carta del rival, comprobaciones de «pend» posteriores— se corrigieron en el oráculo).

## Límites (impresos por el oráculo)
Q1 la tabla de puntuación y la adyacencia son transcripción mía; estabilidad/región/BG se leen del motor; Q2 los tableros aleatorios no son necesariamente alcanzables; Q3 textos de Ask Not/Wargames/Formosan leídos del .vmod 2.5 y la FAQ v5; Q4 sin escenario: Terrorism + Iranian Hostage con Quagmire, Shuttle + Formosan en una misma puntuación, Nuclear Subs + Missile Envy, Star Wars + Wargames, ventajas de Carrera Espacial combinadas con eventos; Q5 la lectura sin tope de 10.3.2 es una decisión sobre texto ambiguo. **No se puede afirmar 100 %.**
