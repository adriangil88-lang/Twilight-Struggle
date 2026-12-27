# Oráculo de reglas 2 (independiente) — Twilight Struggle

Ejecutar: `node audit/oracle2.js [partidas] [semilla] [mix|rand|ai]` · mutación: `node audit/mutation2.js` · OCR: `node audit/ocr_cards.js <dir>`.

## Qué es independiente
Tablas propias transcritas a mano (`audit/oracle2_data.js`: 84 países, adyacencias, 109 cartas + opcionales 105/106/108) y recomputación propia de control, accesibilidad 6.1.1, costes, golpes, realineamientos, puntuación regional/final, carrera espacial, penalización de ops militares, DEFCON, mano/robo, China, límites de PV. Solo usa el flujo público del motor (`newGame/legal/act`) y envuelve tareas para observar.

## Resultados (v22 → v23)
Fallos REALES encontrados y corregidos en el motor:
1. Quagmire / Bear Trap: al escapar, la carta (con asterisco) desaparecía del juego sin ir a «retiradas».
2. Titulares: la instantánea de influencia (6.1.1) estaba vacía/obsoleta al resolver operaciones en el titular.
3. Operaciones de un evento hechas por el jugador que NO está en fase (CIA Created, Lone Gunman…) y jugadas extra de Grain Sales: instantánea no actualizada.
4. Grain Sales con «operaciones primero»: tras la jugada extra el motor dejaba como jugador en fase al rival (afectaba a 6.1.1 y a quién pierde con DEFCON 1).
Falsos positivos del oráculo (corregidos en el oráculo): Austria/Finlandia en ambas subregiones de Europa, Missile Envy en mano, jugadas extra/titular, simulaciones internas de la IA.

Tras los arreglos: ~9 000 partidas aleatorias (semillas 2, 21, 22, 23), 100+ partidas IA fácil/media y mixtas con cartas opcionales → SIN VIOLACIONES. Los 9 tests antiguos pasan.

## Prueba de mutación
11 mutantes (control, coste de golpe, ops militares, DEFCON, quién pierde, instantáneas, Quagmire, fase de Grain Sales…): los 11 son detectados.

## Límites (también impresos al final de cada ejecución del oráculo)
L1 Efecto numérico de cada evento: no lo cubre este oráculo (sí test_audit*/test_cardfuzz). L2 Ops con modificadores de evento: solo subconjunto. L3 Jugadas extra: validación ligera. L4 Dados: recomputados del RNG del motor, no su uniformidad. L5 Calidad de la IA no auditada. L6 Cartas opcionales 104/107/109/110 no están en el .vmod. L7 UI, WebRTC y visor PDF fuera. L8 OCR: nombre y era de 81/103 imágenes coinciden; las ops no son legibles por OCR.
No se puede afirmar exactitud al 100 %: queda lo anterior sin verificar de forma independiente.
