// Convierte lo que pdf.js lee de una página en párrafos cómodos de leer.

const LIGADURAS = { ﬀ: 'ff', ﬁ: 'fi', ﬂ: 'fl', ﬃ: 'ffi', ﬄ: 'ffl', ﬅ: 'st', ﬆ: 'st' };
const limpio = (t) => t.replace(/[\uFB00-\uFB06]/g, (c) => LIGADURAS[c]).replace(/\u00AD/g, '').replace(/[\u0000-\u001F\u200B]/g, '').replace(/\s+/g, ' ');
const mediana = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0;

/** items: [{ texto, x, y, ancho, alto }] en el orden del PDF; y crece hacia arriba. */
export function renglones(items) {
  const lista = [];
  let r = null;
  for (const it of items) {
    const texto = limpio(it.texto);
    if (!texto.trim()) { if (r && texto) r.espacio = true; continue; }
    const mismo = r && Math.abs(it.y - r.y) < Math.max(it.alto, r.alto) * 0.5 && it.x > r.fin - r.alto * 2;
    if (mismo) {
      const junta = !r.espacio && it.x - r.fin < r.alto * 0.18;
      r.texto += `${junta || r.texto.endsWith(' ') || texto.startsWith(' ') ? '' : ' '}${texto}`;
      r.fin = Math.max(r.fin, it.x + it.ancho);
      if (it.alto > r.alto) [r.alto, r.y] = [it.alto, it.y];
      r.espacio = false;
    } else lista.push(r = { texto, x: it.x, y: it.y, fin: it.x + it.ancho, alto: it.alto, espacio: false });
  }
  return lista.map(({ texto, x, y, fin, alto }) => ({ texto: texto.replace(/\s+/g, ' ').trim(), x, y, fin, alto }));
}

/** Devuelve [{ texto, titulo }]. */
export function parrafos(items) {
  let rs = renglones(items);
  // El número de página, solo y en una orilla
  const numero = (r) => /^[-–—\s]*(\d{1,4}|[ivxlc]{1,7})[-–—\s]*$/i.test(r.texto);
  if (rs.length > 1) {
    const ys = rs.map((r) => r.y), alta = Math.max(...ys), baja = Math.min(...ys);
    rs = rs.filter((r) => !(numero(r) && (r.y === alta || r.y === baja)));
  }
  if (!rs.length) return [];
  const letras = rs.flatMap((r) => Array(Math.ceil(r.texto.length / 10)).fill(r.alto));
  const alto = mediana(letras);
  const izquierda = mediana(rs.map((r) => r.x)), derecha = mediana(rs.map((r) => r.fin).sort((a, b) => a - b).slice(Math.floor(rs.length / 2)));
  const saltos = rs.slice(1).map((r, i) => rs[i].y - r.y).filter((d) => d > 0);
  const salto = mediana(saltos) || alto * 1.3;
  const cierra = (t) => /[.!?…:]["'”’)\]]*$/.test(t);
  const salida = [];
  rs.forEach((r, i) => {
    const antes = rs[i - 1], p = salida.at(-1);
    const titulo = r.alto > alto * 1.18 && r.texto.length < 140;
    const baja = antes ? antes.y - r.y : 0;
    const separado = baja > Math.max(salto, Math.min(antes?.alto ?? 0, r.alto) * 1.2) * 1.45;
    const nuevo = !p || p.titulo !== titulo || (titulo ? separado
      : baja <= 0 ? cierra(antes.texto) // otra columna: la frase puede seguir
        : separado || (r.x > izquierda + alto * 0.7 && antes.x <= izquierda + alto * 0.5) || (cierra(antes.texto) && antes.fin < derecha - (derecha - izquierda) * 0.12));
    if (nuevo) return salida.push({ texto: r.texto, titulo });
    // «some-» + «thing» → «something»
    if (/\p{Ll}-$/u.test(p.texto) && /^\p{Ll}/u.test(r.texto)) p.texto = p.texto.slice(0, -1) + r.texto;
    else p.texto += ` ${r.texto}`;
  });
  return salida;
}

const PALABRA = /[\p{L}\p{N}]+(?:['’‑-][\p{L}\p{N}]+)*/gu;
const ABREVIA = /(?:^|\s|["'“‘(])(?:mr|mrs|ms|dr|st|vs|etc|jr|sr|prof|e\.g|i\.e|\p{L})\.["'”’)]*\s*$/iu;

/** Divide un párrafo en frases. */
export function oraciones(texto) {
  const trozos = texto.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*(?=\s|$)|[.!?…]+|$)\s*/g) ?? [texto];
  const salida = [];
  let actual = '';
  for (const t of trozos) {
    actual += t;
    if (/[.!?…]["'”’)\]]*\s*$/.test(actual) && /\s$/.test(actual) && !ABREVIA.test(actual)) { salida.push(actual); actual = ''; }
  }
  if (actual) salida.push(actual);
  return salida;
}

/** [{ texto, palabra: true|false }] sin perder ningún carácter. */
export function trocear(texto) {
  const salida = [];
  let i = 0;
  for (const m of texto.matchAll(PALABRA)) {
    if (m.index > i) salida.push({ texto: texto.slice(i, m.index), palabra: false });
    salida.push({ texto: m[0], palabra: /\p{L}/u.test(m[0]) });
    i = m.index + m[0].length;
  }
  if (i < texto.length) salida.push({ texto: texto.slice(i), palabra: false });
  return salida;
}
