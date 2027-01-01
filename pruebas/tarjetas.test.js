import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from '../js/tarjetas.js';

const lista = JSON.parse(await readFile(new URL('../palabras.json', import.meta.url)));
const hoy = '2026-12-30';
const mapa = (...ps) => new Map(ps.map((p) => [p.palabra, p]));

test('sube un escalón por día, baja uno al fallar y nunca se sale de 0 a 5', () => {
  let p = T.acertar(T.nueva('seat'), '2026-12-01');
  p = T.acertar(p, '2026-12-01');
  assert.equal(p.escalon, 1);
  p = T.fallar(p, '2026-12-01');
  p = T.fallar(p, '2026-12-01');
  assert.deepEqual([p.escalon, p.fallos], [0, 2]);
  p = T.acertar(p, '2026-12-01');
  assert.equal(p.escalon, 0, 'ese día ya había subido');
  for (const d of [2, 3, 4, 5, 6, 7]) p = T.acertar(p, `2026-12-0${d}`);
  assert.equal(p.escalon, 5);
  assert.ok(T.completada(p) && T.completada(T.dominar(T.nueva('x'), hoy)));
});

test('el día es el de mi reloj', () => assert.equal(T.elDia(new Date(2026, 0, 5, 23, 59)), '2026-01-05'));

test('el grupo tiene 10 como máximo, repasa primero y deja fuera lo completado', () => {
  const a1 = lista.filter((p) => p.nivel === 'A1');
  assert.equal(T.elegirGrupo(a1, new Map(), hoy).length, 10);
  const vistas = a1.slice(0, 20).map((p, i) => ({ ...T.nueva(p.en), escalon: i % 5, visto: '2026-12-29', ultimaMal: i === 13 }));
  const progreso = mapa(...vistas, T.dominar(T.nueva(a1[30].en), '2026-12-01'));
  const g = T.elegirGrupo(a1, progreso, hoy);
  assert.equal(g.filter((p) => progreso.has(p.en)).length, 6);
  assert.ok(g.includes(a1[13]), 'la que fallé sale antes');
  assert.ok(!g.includes(a1[30]));
  const pocas = a1.slice(0, 3);
  assert.equal(T.elegirGrupo(pocas, mapa(...pocas.map((p) => ({ ...T.nueva(p.en), visto: hoy }))), hoy).length, 3, 'si ya las vi hoy, las repite');
  assert.equal(new Set(g).size, 10);
});

test('un nivel se abre al completar el anterior', () => {
  const e = T.estadoDeNiveles(lista, new Map());
  assert.deepEqual(e.map((x) => x.abierto), [true, false, false, false, false]);
  const todas = lista.filter((p) => p.nivel === 'A1').map((p) => T.dominar(T.nueva(p.en), hoy));
  assert.deepEqual(T.estadoDeNiveles(lista, mapa(...todas)).map((x) => x.abierto), [true, true, false, false, false]);
  todas.pop();
  assert.equal(T.estadoDeNiveles(lista, mapa(...todas))[1].abierto, false);
});

test('todas las palabras tienen hueco en su frase', () => {
  for (const p of lista) {
    const h = T.hueco(p.frase, p.en);
    assert.ok(h, p.en);
    assert.equal(h.antes + h.palabra + h.despues, p.frase);
  }
  assert.deepEqual(T.hueco('I don’t know.', "don't"), { antes: 'I ', palabra: 'don’t', despues: ' know.' });
  assert.equal(T.hueco('Art is here, start.', 'tar'), null);
  assert.equal(T.hueco('Seat.', 'seat'), null);
  assert.equal(T.hueco('', 'seat'), null);
});

test('las opciones salen del grupo, sin repetir y con la correcta', () => {
  const g = lista.slice(0, 10), o = T.opciones(g[3], g);
  assert.equal(new Set(o).size, 4);
  assert.ok(o.includes(g[3].en) && o.every((x) => g.some((p) => p.en === x)));
  assert.equal(T.opciones(g[0], g.slice(0, 2)).length, 2);
});

test('las letras salen revueltas y se pueden ordenar', () => {
  const l = new T.Letras('look after');
  assert.equal(l.lugares.join(''), 'lookafter');
  assert.notEqual(l.fichas.join(''), 'lookafter');
  assert.equal([...l.fichas].sort().join(''), [...'lookafter'].sort().join(''));
  for (const c of 'lookafter') assert.ok(l.escribir(c) >= 0);
  assert.ok(l.completa);
  assert.equal(l.escribir('z'), -1);
  l.borrar();
  assert.equal(l.sueltas.length, 1);
});

test('una ficha que llega hace sitio o cambia de lugar', () => {
  const l = new T.Letras('abcd');
  const [a, b, c, d] = [0, 1, 2, 3];
  l.poner(a); l.poner(b);
  l.poner(c, 0);
  assert.deepEqual(l.puestas, [c, a, b, null]);
  l.poner(b, 0);
  assert.deepEqual(l.puestas, [b, a, c, null]);
  l.poner(d, 3); 
  l.quitar(b);
  l.poner(b, 2);
  assert.deepEqual(l.puestas, [a, c, b, d]);
});

test('desde el segundo fallo acomoda una letra, y siempre se puede terminar', () => {
  for (let vuelta = 0; vuelta < 200; vuelta++) {
    const l = new T.Letras(['banana', 'well-known', 'tooth', 'go'][vuelta % 4]);
    let k = 0;
    while (!l.completa && k++ < 40) {
      while (!l.llena) l.poner(l.sueltas[0]);
      if (l.completa) break;
      const r = l.comprobar();
      assert.equal(r.dada >= 0, l.fallos >= 2);
      assert.equal(new Set(l.puestas.filter((x) => x !== null)).size, l.puestas.filter((x) => x !== null).length);
      l.fijas.forEach((f, i) => f && assert.equal(l.fichas[l.puestas[i]], l.lugares[i]));
    }
    assert.ok(l.completa, l.lugares.join(''));
  }
  const l = new T.Letras('banana');
  l.escribir('n');
  l.resolver();
  assert.ok(l.completa);
});

test('al cerrar el grupo cada palabra sube o baja; las dominadas no se tocan', () => {
  const palabras = ['a', 'b', 'c'].map((en) => ({ en }));
  const r = T.cerrarGrupo({ palabras, fallos: ['b'], dominadas: ['c'] }, mapa({ ...T.nueva('b'), escalon: 2 }), hoy);
  assert.deepEqual(r.map((x) => [x.palabra.en, x.antes.escalon, x.despues.escalon]), [['a', 0, 1], ['b', 2, 1]]);
});

test('al marcar una como conocida entra otra que no esté en el grupo ni dominada', () => {
  const palabras = ['a', 'b', 'c', 'd'].map((en) => ({ en, es: en })).concat({ en: 'e', es: '' });
  const grupo = { palabras: palabras.slice(0, 2) };
  const progreso = mapa({ ...T.nueva('c'), escalon: 5 });
  assert.equal(T.reemplazo(palabras, grupo, progreso, hoy).en, 'd');
  grupo.palabras.push(palabras[3]);
  assert.equal(T.reemplazo(palabras, grupo, progreso, hoy), undefined);
});

test('quitar varias también las saca del grupo a medias', () => {
  const grupo = { palabras: ['a', 'b', 'c'].map((en) => ({ en })), cola: ['b', 'c'], fallos: ['c'], dominadas: [], total: 3 };
  const g = T.sinPalabras(grupo, new Set(['c']));
  assert.deepEqual([g.palabras.length, g.cola, g.fallos, g.total], [2, ['b'], [], 2]);
  assert.equal(T.sinPalabras(grupo, new Set(['a', 'b', 'c'])), null);
  assert.equal(grupo.cola.length, 2);
});
