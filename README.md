# Metas: práctica de inglés

Página personal para practicar inglés (Oxford Test of English). Sin framework ni compilación.

- Abrir en la computadora: `python3 -m http.server 8000` en esta carpeta (en Windows, `py -m http.server 8000`) y entrar a http://localhost:8000. No funciona abriendo `index.html` directo.
- Los videos y sus preguntas están en `videos.json`; las palabras, en `palabras.json`.
- Al tocar una palabra ya escrita se busca su significado en `palabras.json` y, si no está, en MyMemory (se le manda solo esa palabra). «Traducir» manda la frase completa.
- Libro: el PDF se abre con pdf.js (en `vendor/pdfjs`, licencia Apache 2.0) y se queda en el navegador.
- Al tocar una palabra del libro se abre su ficha: se manda a MyMemory la palabra y su frase, y a Tatoeba solo la palabra, para traer otra frase ya traducida (CC BY). Si Tatoeba no responde, la frase sale de `palabras.json` o de otra página del libro.
- Tarjetas: cinco escalones por palabra, uno por día como máximo; la lógica está en `js/tarjetas.js`. Las palabras sin emoji buscan una foto libre en Wikimedia Commons y, si no hay, en Openverse; se les manda solo la palabra.
- Hoy: la rutina de 15, 30 o 60 minutos, la racha y el examen de práctica; la lógica está en `js/rutina.js`. El tiempo se cuenta solo mientras practico.
- Respaldo: `respaldo-ingles-FECHA.json` pasa todo de un navegador a otro. Trae transcripciones, así que Git lo ignora.
- Pruebas: `npm test` (Node 20 o más nuevo)
- Las transcripciones nunca van al repositorio: se quedan en el navegador o en `transcripciones/`, que Git ignora.

Fuente: Hanken Grotesk, licencia SIL OFL (en `fuentes/`).
