// Envuelve la IFrame Player API de YouTube: toca un tramo del video y se detiene.

// Margen para no cortar la primera ni la última palabra: los tiempos de YouTube son aproximados
const ANTES = 0.8, DESPUES = 0.6;

let api;
function cargarApi() {
  return (api ??= new Promise((listo, mal) => {
    if (window.YT?.Player) return listo();
    const falla = () => { api = null; mal(new Error('sin conexión')); };
    const plazo = setTimeout(falla, 15000);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(plazo); listo(); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { clearTimeout(plazo); s.remove(); falla(); };
    document.head.append(s);
  }));
}

const MENSAJES = {
  2: 'El link de este video no es válido.',
  5: 'Este navegador no pudo reproducir el video.',
  100: 'Este video ya no existe o es privado.',
  101: 'El dueño de este video no deja verlo fuera de YouTube.',
  150: 'El dueño de este video no deja verlo fuera de YouTube.',
  153: 'YouTube no reconoció esta página. Ábrela desde un servidor, no como archivo suelto.',
  red: 'No se pudo cargar YouTube. Revisa tu conexión.',
};

export class Reproductor {
  /** alEstado('sonando' | 'pausa' | 'bloqueado'), alError(mensaje, código), alListo({ titulo, duracion }) */
  constructor(caja, id, { alEstado, alError, alListo }) {
    Object.assign(this, { alEstado, alError, alListo, listo: false, tramo: null, activo: false });
    this.#crear(caja, id);
  }

  async #crear(caja, id) {
    try { await cargarApi(); } catch { if (!this.muerto) this.alError(MENSAJES.red, 'red'); return; }
    if (this.muerto) return;
    const lugar = document.createElement('div');
    caja.append(lugar);
    this.yt = new window.YT.Player(lugar, {
      width: '100%', height: '100%', videoId: id,
      playerVars: { controls: 0, disablekb: 1, playsinline: 1, rel: 0, fs: 0, iv_load_policy: 3, origin: location.origin },
      events: {
        onReady: () => {
          if (this.muerto) return;
          this.listo = true;
          this.alListo({ titulo: this.yt.getVideoData?.()?.title ?? '', duracion: this.yt.getDuration?.() ?? 0 });
          if (this.tramo && this.activo) this.#arrancar();
        },
        onStateChange: (e) => this.#cambio(e.data),
        onError: (e) => { this.#parar(); this.alError(MENSAJES[e.data] ?? 'YouTube no pudo reproducir este video.', e.data); },
        onApiChange: () => this.#sinSubtitulos(),
      },
    });
  }

  /** Los subtítulos darían la respuesta. */
  #sinSubtitulos() {
    try { this.yt.unloadModule('captions'); this.yt.unloadModule('cc'); } catch { /* este video no tiene */ }
  }

  tocar(inicio, fin, velocidad = 1) {
    // Sin llegar al final del video, donde YouTube pone sugerencias
    const tope = (this.listo && this.yt.getDuration?.()) || Infinity;
    this.tramo = { inicio: Math.max(0, inicio - ANTES), fin: Math.max(fin, Math.min(fin + DESPUES, tope - 0.2)), velocidad };
    this.activo = true;
    if (this.listo) this.#arrancar();
  }

  #arrancar() {
    const { inicio, velocidad } = this.tramo;
    this.yt.setPlaybackRate(velocidad);
    this.yt.seekTo(inicio, true);
    this.yt.playVideo();
    this.visto = null;
    this.#vigilar();
    clearTimeout(this.plazo);
    // Los celulares piden tocar el video la primera vez
    this.plazo = setTimeout(() => {
      const e = this.yt.getPlayerState?.();
      if (this.activo && e !== 1 && e !== 3) this.alEstado('bloqueado');
    }, 2500);
  }

  #cambio(estado) {
    if (estado === 1) {
      clearTimeout(this.plazo);
      this.#sinSubtitulos();
      if (!this.tramo) return this.yt.pauseVideo();
      const t = this.yt.getCurrentTime();
      // Si toqué el video en vez de Repetir, también repite la frase
      if (!this.activo || t < this.tramo.inicio - 1.5 || t > this.tramo.fin) {
        this.activo = true;
        this.yt.seekTo(this.tramo.inicio, true);
        this.visto = null;
      }
      this.#vigilar();
      this.alEstado('sonando');
    } else if (estado === 2 || estado === 0) {
      if (this.activo && estado === 2 && this.yt.getCurrentTime() < this.tramo.inicio - 1.5) return; // pausa al buscar
      this.#parar();
      this.alEstado('pausa');
    }
  }

  /** YouTube informa el tiempo a saltos; entre salto y salto se calcula. */
  #vigilar() {
    clearInterval(this.reloj);
    this.reloj = setInterval(() => {
      if (!this.activo || this.yt.getPlayerState() !== 1) { this.visto = null; return; }
      const dicho = this.yt.getCurrentTime(), ahora = performance.now();
      if (!this.visto || this.visto.dicho !== dicho) this.visto = { dicho, ahora };
      const t = dicho + Math.min(0.5, ((ahora - this.visto.ahora) / 1000) * this.tramo.velocidad);
      if (dicho >= this.tramo.inicio - 1.5 && t >= this.tramo.fin) {
        this.#parar();
        this.yt.pauseVideo();
      }
    }, 40);
  }

  #parar() {
    clearInterval(this.reloj);
    clearTimeout(this.plazo);
    this.activo = false;
  }

  detener() {
    this.#parar();
    if (this.listo) this.yt.pauseVideo();
  }

  destruir() {
    this.muerto = true;
    this.#parar();
    try { this.yt?.destroy(); } catch { /* ya no estaba */ }
  }
}
