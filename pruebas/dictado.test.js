import test from 'node:test';
import assert from 'node:assert/strict';
import { separar, coincide, Dictado } from '../js/dictado.js';
import { diferencia } from '../js/entrada.js';

const forma = (f) => separar(f).map((p) => p.piezas.map((x) => (x.tipo === 'casilla' ? '_' : x.texto)).join(''));
const teclear = (d, t) => { for (const c of t) c === ' ' ? d.espacio() : d.escribir(c); };
const escrito = (d) => d.casillas.map((c) => c.escrita || '_').join('');

test('los signos quedan fijos entre las casillas', () => {
  assert.deepEqual(forma("don't well-known U.S. $3,000 it's 5:30"),
    ["___'_", '____-_____', '_._.', '$_,___', "__'_", '_:__']);
  assert.deepEqual(forma('Wait—what?  “Yes…”'), ['____—', '____?', '“___…”']);
});

test('se califica cada caso con signos, sin importar mayúsculas', () => {
  for (const [f, t] of [["don't", 'DONT'], ['well-known', 'wellknown'], ['U.S.', 'us'], ['$3,000', '3000'], ["it's 5:30", 'its530'], ['café', 'cafe']]) {
    const d = new Dictado(f);
    teclear(d, t);
    assert.equal(d.comprobar().tipo, 'completa', f);
  }
  assert.ok(!coincide('a', 'b'));
});

test('teclear el signo o el espacio por costumbre no estorba', () => {
  const d = new Dictado("I don't know");
  teclear(d, "i don't know");
  assert.equal(d.comprobar().tipo, 'completa');
});

test('espacio a media palabra salta a la siguiente y luego se regresa a lo vacío', () => {
  const d = new Dictado('hello you');
  teclear(d, 'he you');
  assert.equal(escrito(d), 'he___you');
  assert.equal(d.cursor, 2);
});

test('borrar regresa, también entre palabras', () => {
  const d = new Dictado('ab cd');
  teclear(d, 'abc');
  d.borrar(); d.borrar();
  assert.equal(escrito(d), 'a___');
  assert.equal(d.cursor, 1);
});

test('la última casilla no se sobrescribe si sigo tecleando', () => {
  const d = new Dictado('hi');
  teclear(d, 'hixx');
  assert.equal(escrito(d), 'hi');
  d.borrar();
  assert.equal(escrito(d), 'h_');
});

test('las palabras correctas se fijan y el cursor va a lo que hay que corregir', () => {
  const d = new Dictado('we are here');
  teclear(d, 'weatehese');
  const r = d.comprobar();
  assert.deepEqual([r.tipo, r.nuevas, r.malas], ['fallo', [0], [3, 7]]);
  assert.equal(d.cursor, 3);
  d.escribir('r');
  assert.equal(d.cursor, 7);
  d.borrar();
  assert.equal(d.cursor, 3, 'borrar deshace lo último que escribí');
  teclear(d, 'rr');
  assert.equal(d.comprobar().tipo, 'completa');
});

test('revela una letra al segundo fallo y otra con cada fallo siguiente', () => {
  const d = new Dictado('house', { azar: () => 0 });
  teclear(d, 'xxxxx');
  assert.equal(d.comprobar().revelada, -1);
  assert.equal(d.comprobar().revelada, 0);
  assert.equal(d.comprobar().revelada, 1);
  assert.equal(d.casillas.filter((c) => c.revelada).length, 2);
  d.borrar();
  assert.equal(d.casillas[1].escrita, 'o', 'lo revelado no se borra');
});

test('nunca revela una letra que ya está bien, y puede completar la frase', () => {
  const d = new Dictado('cat', { azar: () => 0.99 });
  teclear(d, 'cax');
  d.comprobar();
  const r = d.comprobar();
  assert.equal(r.revelada, 2);
  assert.equal(r.tipo, 'completa');
});

test('una frase sin tocar no cuenta como fallo', () => {
  const d = new Dictado('hi');
  assert.equal(d.comprobar().tipo, 'vacia');
  assert.equal(d.fallos, 0);
});

test('palabras tapadas: solo se escriben las que faltan', () => {
  const d = new Dictado('we are here', { tapadas: [1] });
  assert.equal(escrito(d), 'we___here');
  teclear(d, 'are');
  assert.equal(d.comprobar().tipo, 'completa');
  assert.deepEqual(d.aLaPrimera, { bien: 1, total: 1 });
});

test('diferencia entre dos valores del campo', () => {
  assert.deepEqual(diferencia('••', '••a'), { borradas: 0, texto: 'a' });
  assert.deepEqual(diferencia('••ab', '••a'), { borradas: 1, texto: '' });
});

test('saltar escribe la palabra, sigue con la próxima y la cuenta como fallada', () => {
  const d = new Dictado('we are here');
  teclear(d, 'we ax');
  const r = d.saltar();
  assert.equal(r.palabra, 1);
  assert.deepEqual(r.puestas, [3, 4]);
  assert.equal(d.cursor, 5);
  d.irA(0);
  teclear(d, 'we');
  const otra = Dictado.restaurar(JSON.parse(JSON.stringify(d.exportar())), 'we are here');
  otra.irA(5);
  otra.saltar();
  assert.equal(otra.completa, false); // «we» está escrita pero falta comprobarla
  assert.equal(otra.cursor, 0);
  assert.equal(otra.comprobar().tipo, 'completa');
  assert.deepEqual(otra.aLaPrimera, { bien: 1, total: 3 });
  assert.deepEqual(otra.falladas.map((f) => f.palabra), ['are', 'here']);
  assert.equal(otra.saltar(), null);
});
