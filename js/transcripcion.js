// Lee la transcripción copiada de YouTube y la divide en frases cortas con sus tiempos.

export const MAX_PALABRAS = 13;
const TIEMPO = String.raw`(?:\d{1,2}:)?\d{1,3}:\d{2}`;
const SOLO_TIEMPO = new RegExp(`^${TIEMPO}$`);
const CON_TEXTO = new RegExp(`^(${TIEMPO})(?!\\d)\\s*(.*)$`);

export const aSegundos = (t) => t.split(':').reduce((s, x) => s * 60 + Number(x), 0);

export function aReloj(s) {
  const e = Math.max(0, Math.floor(s));
  return `${Math.floor(e / 60)}:${String(e % 60).padStart(2, '0')}`;
}

/** YouTube a veces copia también «14 segundos» junto al tiempo. Solo se quita si dice lo mismo que el reloj. */
function sinTiempoHablado(texto, segundos) {
  const m = texto.match(/^(?:(\d+)\s*(?:hours?|horas?)[,\s]*(?:y\s+|and\s+)?)?(?:(\d+)\s*(?:minutes?|minutos?)[,\s]*(?:y\s+|and\s+)?)?(?:(\d+)\s*(?:seconds?|segundos?))?/i);
  if (!m?.[0]) return texto;
  const dicho = (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
  return dicho === segundos ? texto.slice(m[0].length).trim() : texto;
}

export function limpiar(texto) {
  return texto
    .replace(/&gt;|&amp;gt;/g, '>').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[’‘]/g, "'").replace(/[“”]/g, '"')
    .replace(/\[[^\]]*\]|\([^)]*\)|♪|♫|>{2,}/g, ' ')
    .replace(/^\s*[-–—]\s+/, '')
    .replace(/^\s*[A-Z][A-Z .']{1,24}:\s+/, '') // «DWIGHT: »: el nombre no se oye
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Devuelve [{ inicio, texto }]. */
export function leer(pegado) {
  let lineas = pegado.normalize('NFC').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const alInicio = lineas.filter((l) => CON_TEXTO.test(l)).length;
  // Si todo llegó en un solo renglón, se separa en cada tiempo
  if (alInicio <= 1) lineas = pegado.replace(new RegExp(`\\s(${TIEMPO})(?=\\s)`, 'g'), '\n$1').split('\n').map((l) => l.trim()).filter(Boolean);
  // Si los tiempos vienen solos en su renglón, «5:30 is fine» es texto y no un tiempo
  const solos = lineas.filter((l) => SOLO_TIEMPO.test(l)).length;
  const separados = solos >= lineas.filter((l) => CON_TEXTO.test(l) && !SOLO_TIEMPO.test(l)).length && solos > 0;

  const partes = [];
  let previo = 0;
  for (const linea of lineas) {
    const m = linea.match(CON_TEXTO);
    // «0:1414 seconds…»: tiempo y lectura pegados
    const pegada = !m && linea.match(new RegExp(`^((?:\\d{1,2}:)?\\d{1,3}:\\d{2})(\\d+ ?(?:seg|sec|min|h).*)$`, 'i'));
    const dato = m ?? pegada;
    const hablado = dato && dato[2] && sinTiempoHablado(dato[2], aSegundos(dato[1])) !== dato[2];
    const esTiempo = dato && (separados ? !dato[2] || hablado : true) && aSegundos(dato[1]) >= previo;
    if (esTiempo) {
      previo = aSegundos(dato[1]);
      partes.push({ inicio: previo, texto: sinTiempoHablado(dato[2], previo), nueva: true });
    } else if (partes.length) {
      const p = partes.at(-1);
      p.texto = `${p.texto} ${p.texto ? linea : sinTiempoHablado(linea, p.inicio)}`.trim();
    }
  }
  return partes.map(({ inicio, texto }) => ({ inicio, texto: limpiar(texto) })).filter((p) => /[\p{L}\p{N}]/u.test(p.texto));
}

const ABREVIATURA = /^(?:mr|mrs|ms|dr|st|vs|etc|jr|sr|prof|\p{L}|(?:\p{L}\.)+\p{L})\.$/iu;
const finDeOracion = (p) => /[.!?…]["')]*$/.test(p) && !ABREVIATURA.test(p.replace(/["'()]/g, ''));
const ENLACE = /^(and|but|so|or|because|that|which|who|when|where|while|if|then|than|to|for|with|in|on|at|from|about|after|before)$/i;

/** Reparte el tiempo de cada renglón entre sus palabras. */
function conTiempos(partes, duracion) {
  return partes.flatMap((p, i) => {
    const palabras = p.texto.split(' ').filter(Boolean);
    const siguiente = partes[i + 1]?.inicio ?? Math.max(duracion || 0, p.inicio + 1);
    const hueco = Math.max(0.4, siguiente - p.inicio);
    const hablado = i + 1 < partes.length || duracion ? Math.min(hueco, palabras.length * 0.6 + 1) : palabras.length * 0.45 + 1;
    const total = palabras.reduce((s, x) => s + x.length + 2, 0);
    let t = p.inicio;
    return palabras.map((texto, k) => {
      const desde = t;
      t += (hablado * (texto.length + 2)) / total;
      return { texto, desde, hasta: t, cierra: k === palabras.length - 1 };
    });
  });
}

/** Une los renglones y busca los mejores cortes: puntuación, pausas y fin de renglón. */
export function dividir(partes, { duracion = 0, max = MAX_PALABRAS } = {}) {
  const w = conTiempos(partes, duracion).reduce((lista, x) => {
    // Un signo suelto se pega a la palabra anterior
    if (!/[\p{L}\p{N}]/u.test(x.texto) && lista.length) lista.at(-1).texto += x.texto === '&' ? '' : x.texto.replace(/^-+$/, '');
    else lista.push(x);
    return lista;
  }, []);
  const n = w.length;
  const costoCorte = w.map((x, i) => {
    if (i === n - 1 || finDeOracion(x.texto)) return 0;
    if (w[i + 1].desde - x.hasta > 1.2) return 0;
    if (/[,;:—–]["')]*$/.test(x.texto)) return 3;
    return (x.cierra ? 5 : 11) + (ENLACE.test(x.texto) ? 5 : 0) - (ENLACE.test(w[i + 1].texto) ? 2 : 0);
  });
  const costoNoCortar = w.map((x, i) => (i === n - 1 ? 0 : w[i + 1].desde - x.hasta > 1.2 ? 40 : finDeOracion(x.texto) ? 7 : 0));
  const mejor = Array(n + 1).fill(Infinity), de = Array(n + 1).fill(0);
  mejor[0] = 0;
  for (let fin = 1; fin <= n; fin++) {
    let dentro = 0;
    for (let largo = 1; largo <= max && fin - largo >= 0; largo++) {
      if (largo > 1) dentro += costoNoCortar[fin - largo];
      const porLargo = largo < 3 ? 8 : largo < 5 ? 2 : largo > 11 ? 2 : 0;
      const c = mejor[fin - largo] + dentro + porLargo + costoCorte[fin - 1] + 1;
      if (c < mejor[fin]) [mejor[fin], de[fin]] = [c, fin - largo];
    }
  }
  const frases = [];
  for (let fin = n; fin > 0; fin = de[fin]) {
    const trozo = w.slice(de[fin], fin);
    // YouTube redondea los tiempos hacia abajo: se deja más margen al final
    const inicio = Math.max(0, trozo[0].desde - 0.15);
    let hasta = Math.max(trozo.at(-1).hasta + 0.6, inicio + 1.2);
    if (duracion) hasta = Math.min(hasta, duracion);
    frases.unshift({ inicio: redondo(inicio), fin: redondo(Math.max(hasta, inicio + 0.5)), texto: trozo.map((x) => x.texto).join(' ') });
  }
  return frases;
}

export const redondo = (s) => Math.round(s * 10) / 10;

const INGLES = new Set('the and you that is it of to in a i we this for are was with on have be not do what they he she so but at my your just all can if there out like no know'.split(' '));
const ESPANOL = new Set('el la los las que de y en un una es por con para no se lo como pero más muy su me te mi yo está esto porque cuando'.split(' '));

/** Compara palabras muy comunes de cada idioma. */
export function pareceIngles(texto) {
  const p = texto.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  if (p.length < 4) return true;
  const cuenta = (s) => p.filter((x) => s.has(x)).length / p.length;
  return cuenta(INGLES) >= 0.1 && cuenta(INGLES) > cuenta(ESPANOL);
}
