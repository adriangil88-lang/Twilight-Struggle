# Auditoría 4 con oráculo independiente (v23c)

## Qué añade
- `audit/harness.js` (compartido) y `audit/oracle4.js`: (1) fuzz de **sobre** para ~73 cartas (qué fichas/PV/DEFCON puede cambiar un evento, nunca fuera del sobre, influencia ≥ 0); (2) tabla **EXACT** de 22 cartas deterministas; (3) 21 escenarios de temporización/permanencia (Grain Sales + HIL DEFCON 1, Containment/Brezhnev/Red Scare, reinicio de banderas por turno, CIA Created 7.4.3, Quagmire, CMC, Subs vs Duck and Cover, Defectors…).
- Oráculo 2 ampliado: modificadores exactos de Iran-Contra, LADS y SALT; regla CMC.
- Mutantes nuevos (mutation2/3): SALT, LADS, Iran-Contra, Chernobyl, NATO, Reformer, Vietnam, Comecon, Colonial, Kitchen. Resultado: todos detectados (oracle 4 deja sin detectar solo «NATO sin requisito», cubierto por oracle 3).

## Fallos reales corregidos
1. **Grain Sales (FAQ #67)**: si la jugaba la URSS, las ops del EEUU se saltaban. Ahora las conduce EEUU.
2. **CMC (FAQ #40)**: la opción de golpe del rival estaba oculta; la FAQ permite iniciarlo y pierde de inmediato. Restaurada; la IA nunca la elige si hay alternativa.
3. **Missile Envy duplicada** (descarte y mano) al volver a jugarse vía Grain Sales: corregido en `TASK.dispose`.

## Resultado
Oráculo 2 sin violaciones (seeds 81, 91–95; rand/ai/mix); oráculo 3: 147 escenarios OK; oráculo 4: 21 OK, 0 escapes del sobre; tests heredados OK.

## Límites (también impresos por los oráculos)
N1 cartas sin sobre (puntuación, azar, ops libres); N2 el sobre acota magnitudes, no destino exacto; N3 respuestas aleatorias uniformes; M3 expectativas escritas por mí leyendo imágenes; M4 temporización entre jugadores solo parcial; M5 mano/mazo fijos en escenarios. **No se puede afirmar 100 %.**
