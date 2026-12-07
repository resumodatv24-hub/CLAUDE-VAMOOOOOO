// Mapa de tempo: a voz do ElevenLabs (voz/amigo/words.json) -> a voz-guia em que as cenas foram cronometradas
// (voz/amigo/words_guia.json). Enquanto o mp3 não chega, é a identidade (o vídeo segue a voz-guia).
/** tempo real do vídeo (s) -> tempo da coreografia (s) */
export const warp = (t: number) => t;
/** quadro real -> quadro da coreografia (fracionado) */
export const gf = (f: number) => warp(f / 30) * 30;
/** tempo da coreografia -> tempo real (pro som) */
export const unwarp = (t: number) => t;
