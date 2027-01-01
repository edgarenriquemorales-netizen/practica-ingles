// Animaciones de respuesta. Solo transform y opacity; ninguna bloquea la escritura.
// Con «reducir movimiento» todas se cambian por aparecer.

const reducido = matchMedia('(prefers-reduced-motion: reduce)');
const PASO_ONDA = 28;

const animar = (el, cuadros, opciones) =>
  reducido.matches
    ? el.animate({ opacity: [0.25, 1] }, { duration: 140, easing: 'ease-out' })
    : el.animate(cuadros, opciones);

/** La letra cae en su casilla con un rebote mínimo. */
export const caer = (letra) =>
  animar(letra, [
    { transform: 'translateY(-55%)', opacity: 0.2, easing: 'cubic-bezier(.4,0,.9,.6)' },
    { transform: 'translateY(6%)', opacity: 1, offset: 0.6, easing: 'ease-out' },
    { transform: 'none' },
  ], { duration: 150 });

/** Una onda recorre las casillas de izquierda a derecha y las va pintando. */
export function onda(casillas) {
  casillas.forEach((el, n) => {
    el.style.setProperty('--espera', reducido.matches ? '0ms' : `${n * PASO_ONDA + 60}ms`);
    if (reducido.matches) return animar(el);
    el.animate([{ transform: 'none' }, { transform: 'translateY(-24%)', offset: 0.45 }, { transform: 'none' }],
      { duration: 230, delay: n * PASO_ONDA, easing: 'ease-in-out' });
  });
}

/** Sacudida suave, una sola vez. */
export const sacudir = (el) =>
  animar(el, { transform: ['none', 'translateX(-4px)', 'translateX(4px)', 'translateX(-2px)', 'none'] }, { duration: 240, easing: 'ease-in-out' });

/** La casilla se voltea como una ficha: primero el reverso, luego la letra. */
export function voltear(el) {
  if (reducido.matches) return animar(el);
  el.animate([{ transform: 'perspective(260px) rotateX(-180deg)' }, { transform: 'perspective(260px) rotateX(0)' }],
    { duration: 250, easing: 'cubic-bezier(.3,.6,.3,1)' });
  el.firstElementChild?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 0.36 }, { opacity: 1 }], { duration: 250 });
}

/** La frase anterior sale y la nueva entra. sentido 1 = el video avanza. */
export function cambiarFrase(vieja, nueva, sentido = 1) {
  if (vieja) {
    vieja.classList.add('sale');
    const a = reducido.matches
      ? vieja.animate({ opacity: [1, 0] }, { duration: 140 })
      : vieja.animate({ transform: ['none', `translateX(${-105 * sentido}%)`], opacity: [1, 0.3] }, { duration: 320, easing: 'cubic-bezier(.5,0,.3,1)' });
    a.onfinish = a.oncancel = () => vieja.remove();
  }
  animar(nueva, { transform: [`translateX(${105 * sentido}%)`, 'none'], opacity: [0.3, 1] }, { duration: 340, easing: 'cubic-bezier(.3,0,.1,1)' });
}

/** Celebración breve al terminar: caen unas hojas, una sola vez. */
export function caenHojas(cuantas = 16) {
  if (reducido.matches) return;
  const formas = ['ginkgo', 'haya', 'roble'];
  const colores = ['#9F4717', '#DF5D23', '#F4A103', '#78272D', '#927730', '#DA7B4F'];
  for (let n = 0; n < cuantas; n++) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('class', 'hoja-cae');
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<use href="#${formas[n % 3]}"/>`;
    el.style.left = `${((n + Math.random()) / cuantas) * 94}%`;
    el.style.fill = el.style.stroke = colores[n % colores.length];
    document.body.append(el);
    const lado = n % 2 ? 1 : -1, giro = Math.random() * 360, alto = window.innerHeight + 120;
    const cuadro = (y, x, g) => ({ transform: `translate(${x * lado}px, ${alto * y}px) rotate(${giro + g * lado}deg)` });
    const a = el.animate([cuadro(0, 0, 0), cuadro(0.33, 46, 70), cuadro(0.66, -20, 20), cuadro(1, 40, 120)],
      { duration: 1300 + Math.random() * 500, delay: Math.random() * 250, easing: 'linear', fill: 'backwards' });
    a.onfinish = a.oncancel = () => el.remove();
  }
}

let transicion = null;
/** Cambia la pantalla. La miniatura y el reproductor comparten nombre, así que una se convierte en el otro. */
export async function cambiarVista(cambio, clase = '') {
  const raiz = document.documentElement;
  if (!document.startViewTransition) {
    await cambio();
    document.querySelector('#app').animate({ opacity: [0, 1] }, { duration: 250 });
    return;
  }
  raiz.dataset.paso = clase;
  const t = (transicion = document.startViewTransition(cambio));
  t.finished.finally(() => { if (transicion === t) { transicion = null; delete raiz.dataset.paso; } });
  t.ready.catch(() => {});
  await t.updateCallbackDone;
}
// Ninguna transición hace esperar: al teclear o tocar, se termina de golpe
for (const e of ['keydown', 'pointerdown']) window.addEventListener(e, () => transicion?.skipTransition(), true);

/** El animal corre hasta su marca mientras sube el porcentaje. */
export function carrera(corredor, distancia, alContar) {
  if (reducido.matches) {
    corredor.style.transform = `translateX(${distancia}px)`;
    corredor.animate({ opacity: [0, 1] }, { duration: 140 });
    return alContar(1);
  }
  const dura = 1100;
  corredor.animate({ transform: ['translateX(0)', `translateX(${distancia}px)`] }, { duration: dura, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
  const pasos = Math.max(3, Math.round(distancia / 40));
  corredor.firstElementChild.animate({ transform: ['translateY(0) rotate(0)', 'translateY(-14%) rotate(4deg)', 'translateY(0) rotate(0)'] }, { duration: dura / pasos, iterations: pasos });
  const salida = performance.now();
  const cuadro = (ahora) => {
    const k = Math.min(1, Math.max(0, (ahora - salida) / dura));
    alContar(1 - (1 - k) ** 3);
    if (k < 1 && corredor.isConnected) requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
}

export const desplazamiento = () => (reducido.matches ? 'auto' : 'smooth');

/** La tarjeta sale hacia un lado con la velocidad (px/ms) con que la solté. */
export function lanzar(el, { dx = 0, dy = 0, vx = 0, lado }) {
  const lejos = (window.innerWidth / 2 + el.offsetWidth) * lado, falta = Math.abs(lejos - dx);
  const dura = Math.min(250, Math.max(130, falta / Math.max(Math.abs(vx), 1.6)));
  const a = reducido.matches
    ? el.animate({ opacity: [1, 0] }, { duration: 140, fill: 'forwards' })
    : el.animate([{ transform: `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)` }, { transform: `translate(${lejos}px, ${dy * 1.4}px) rotate(${lado * 24}deg)` }], { duration: dura, easing: 'cubic-bezier(.3,.3,.7,1)', fill: 'forwards' });
  a.onfinish = a.oncancel = () => el.remove();
}

export const regresar = (el, { dx, dy }) =>
  reducido.matches ? null : el.animate([{ transform: `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)` }, { transform: `translate(${-dx * 0.05}px, 0) rotate(${-dx / 300}deg)`, offset: 0.75 }, { transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.2,.7,.3,1)' });

export const aparecer = (el) => animar(el, { transform: ['translateY(14px)', 'none'], opacity: [0, 1] }, { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' });

/** Mide, cambia y anima cada elemento desde donde estaba hasta donde quedó. */
export function acomodar(elementos, cambio, desde = new Map()) {
  const antes = new Map(elementos.map((el) => [el, desde.get(el) ?? el.getBoundingClientRect()]));
  cambio();
  if (reducido.matches) return;
  for (const [el, a] of antes) {
    const b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) + Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
}

/** La tarjeta se levanta un poco mientras gira. */
export const levantar = (el) => (reducido.matches ? null : el.animate({ scale: [1, 1.05, 1] }, { duration: 560, easing: 'ease-in-out' }));

/** La tarjeta conocida recibe su sello y se va hacia arriba. La siguiente ya se puede usar. */
export function despedir(el, sello) {
  const a = reducido.matches
    ? el.animate({ opacity: [1, 1, 0] }, { duration: 620, fill: 'forwards' })
    : el.animate([{ transform: 'none' }, { transform: 'scale(1.03)', offset: 0.45, easing: 'cubic-bezier(.5,0,.8,.4)' }, { transform: 'translateY(-115%) rotate(-7deg) scale(.9)', opacity: 1, offset: 0.92 }, { transform: 'translateY(-125%) rotate(-8deg) scale(.88)', opacity: 0 }], { duration: 780, fill: 'forwards' });
  if (!reducido.matches) sello.animate({ scale: [1.9, 0.94, 1], opacity: [0, 1, 1] }, { duration: 240, easing: 'cubic-bezier(.2,.7,.3,1)' });
  a.onfinish = a.oncancel = () => el.remove();
}
