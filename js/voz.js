// Voz del navegador. Solo para la muestra; en la etapa 2 suena el video.

const sintesis = window.speechSynthesis;
sintesis?.getVoices();

/** Devuelve false si este navegador no puede leer en inglés. */
export function decir(texto, lento = false) {
  const voces = sintesis?.getVoices().filter((v) => v.lang.startsWith('en')) ?? [];
  if (!voces.length) return false;
  sintesis.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  u.voice = voces.find((v) => v.lang === 'en-GB') ?? voces[0];
  u.lang = u.voice.lang;
  u.rate = lento ? 0.6 : 0.95;
  sintesis.speak(u);
  return true;
}
