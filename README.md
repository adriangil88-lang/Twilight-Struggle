# Twilight Struggle — versión digital (v22)

Juego completo de **Twilight Struggle** (reglas 2015, FAQ v5, cartas opcionales) en JavaScript puro, sin dependencias. Contra la IA (con autoaprendizaje), 2 jugadores en el mismo dispositivo, online punto a punto o IA contra IA.

## ✅ Jugar sin conexión (todo descargado en tu escritorio)

1. Pulsa en **[`twilight_struggle.html`](twilight_struggle.html)** → botón **⬇ Download raw file** (o abre *Code → Download ZIP* para tener todo el proyecto).
2. Guárdalo en el escritorio y **haz doble clic**: se abre en el navegador **sin internet**. Ese único archivo (16 MB) ya incluye el tablero, todas las cartas, los PDFs del reglamento/FAQ y la IA.
3. Tus partidas, estadísticas y el aprendizaje de la IA se guardan en el propio navegador de ese equipo.

> Consejo: abre siempre el mismo archivo con el mismo navegador para conservar tus partidas guardadas.

### En iPhone / iPad
Descarga `twilight_struggle.html` desde Safari → *Guardar en Archivos*. Ábrelo desde Archivos (*Vista rápida*/Safari). Para instalarlo como app con caché offline, aloja la carpeta completa en cualquier hosting estático con HTTPS y usa *Compartir → Añadir a pantalla de inicio*.

## Novedades v22
- **Documentos PDF dentro del juego** (menú ☰ → 📚): Reglamento 2015, FAQ v5 y hoja de cartas opcionales, con desplegable y buscador con resaltado.
- IA con autoaprendizaje también en las decisiones opcionales; velocidad ½×/×1/⚡; cámara guiada en el turno de la IA; 🎬 repetición de la jugada del rival; deshacer por puntos de tu turno.

Más detalle y límites conocidos: [`LEEME.md`](LEEME.md).

## Desarrollo
```
node test_rules.js   # y test_audit*.js, test_invariants.js, test_random.js, test_ai.js
python3 build_single.py   # regenera twilight_struggle.html
```
Entrenar la IA: `node train.js`.
