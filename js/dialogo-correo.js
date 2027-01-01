import { h, avisar } from './dom.js';
import { correo, guardarCorreo } from './traduccion.js';

/** El correo es opcional: MyMemory da un límite diario mayor a quien lo manda. */
export function pedirCorreo() {
  const estado = h('p.estado', { role: 'status' });
  const campo = h('input', { type: 'email', autocomplete: 'email', placeholder: 'tu@correo.com', value: correo() });
  const cerrar = () => dialogo.close();
  const guardar = (valor) => {
    if (guardarCorreo(valor)) return cerrar();
    avisar(estado, 'No se pudo guardar. Revisa que tu navegador tenga espacio libre.', 'error');
  };
  const formulario = h('form', { method: 'dialog', novalidate: true },
    h('h2', {}, 'Límite del traductor'),
    h('p', {}, 'Con tu correo, MyMemory sube el límite de 5,000 a 50,000 letras al día. No hace falta registrarse.'),
    h('label', {}, 'Tu correo', campo),
    h('p', {}, 'Se guarda solo en este navegador y se manda a MyMemory con cada traducción.'),
    estado,
    h('div.acciones-dialogo', {},
      correo() ? h('button.boton', { type: 'button', onclick: () => guardar('') }, 'Quitar correo') : h('button.boton', { type: 'button', onclick: cerrar }, 'Cancelar'),
      h('button.boton.principal', { type: 'submit' }, 'Guardar')));
  const dialogo = h('dialog.nuevo', {}, formulario);
  formulario.addEventListener('submit', (e) => {
    e.preventDefault();
    const valor = campo.value.trim();
    if (!valor || !campo.checkValidity()) { avisar(estado, 'Ese correo no parece completo. Escríbelo como nombre@correo.com.', 'error'); return campo.focus(); }
    guardar(valor);
  });
  dialogo.addEventListener('close', () => dialogo.remove());
  document.body.append(dialogo);
  dialogo.showModal();
}
