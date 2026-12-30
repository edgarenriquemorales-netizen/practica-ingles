# Dictado

Página personal para practicar inglés (Oxford Test of English). Sin framework ni compilación.

- Abrir en la computadora: `python3 -m http.server 8000` en esta carpeta (en Windows, `py -m http.server 8000`) y entrar a http://localhost:8000. No funciona abriendo `index.html` directo.
- Los videos y sus preguntas están en `videos.json`; las palabras, en `palabras.json`.
- Al tocar una palabra ya escrita se busca su significado en `palabras.json` y, si no está, en MyMemory (se le manda solo esa palabra). «Traducir» manda la frase completa.
- Pruebas: `npm test` (Node 20 o más nuevo)
- Las transcripciones nunca van al repositorio: se quedan en el navegador o en `transcripciones/`, que Git ignora.

Fuentes: Caprasimo y Atkinson Hyperlegible Next, licencia SIL OFL (en `fuentes/`).
