# Oráculo 3 — efecto de cada evento (Twilight Struggle)

Ejecutar: `node audit/oracle3.js [id-carta]` · mutación: `node audit/mutation3.js`.

## Qué hace
147 escenarios, al menos uno por cada una de las 106 cartas (1–103 + opcionales 105/106/108). Cada escenario fija un tablero, juega la carta como evento, resuelve las decisiones y compara con lo que dicen el texto de la carta (imágenes del .vmod; PDF de cartas para las opcionales), la FAQ v5 y el reglamento 2015, calculado con tablas propias (`oracle2_data.js`). Incluye ~30 rulings concretos de la FAQ (NATO vs Brush War, Shuttle Diplomacy elimina el país por completo, WWBY y victoria automática, Junta/Tear Down sin ops militares, Wargames a DEFCON 3-5, Defectors en titulares y carrera espacial, CMC con Alemania Occ./Turquía, Red Scare mínimo 1…). Además: χ² de dados y barajado.

## Resultado
0 fallos del motor en esta pasada (los fallos que salieron al escribirlo eran errores de mis expectativas, comprobados contra imagen de carta/FAQ: Iran-Iraq War = 2 ops militares, Truman Doctrine solo en país no controlado por nadie, Shuttle Diplomacy retira el país por completo).
Mutación: 12 mutantes de eventos detectados (tras reforzar Alliance for Progress y NATO). Oráculo 2 ampliado: ops con Chernobyl, Reformer, OTAN, EEUU/Japón y restricciones de evento ahora con igualdad exacta (+3 mutantes detectados). Oráculo 2: ~1 600 partidas aleatorias y 60 de IA con semillas nuevas → sin violaciones; los 10 tests antiguos pasan.

## Límites (impresos también por los propios oráculos)
M1 ramas secundarias de eventos con decisiones encadenadas · M2 «permanencias» comprobadas por indicador y una consecuencia · M3 las expectativas las escribí yo (error de comprensión compartido con el motor posible; el OCR falla con cifras) · M4 temporización entre jugadores solo parcial · M5 cartas robadas aleatoriamente no se verifican más allá de la estadística. De oracle2: L3 jugadas extra, L5 calidad de la IA, L6 cartas 104/107/109/110 ausentes del .vmod, L7 UI/WebRTC/PDF, L8 ops de cartas sin cotejo con imagen.
No se puede garantizar el 100 %.
