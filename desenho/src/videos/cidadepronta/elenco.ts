// O ELENCO PRONTO: os personagens secundários de todos os vídeos da série "Nessa cidade", que moram na CIDADE PRONTA.
// Antagonistas, gente da cidade, a família e os amigos do protagonista, e um gerador de figurantes pro fundo.
// O protagonista é sempre novo (sai da história do usuário); o resto vem daqui. Personagem novo fixo só quando o
// usuário mandar. Use: `const k = new Char(pessoa("kadu").look)` e o rosto de costume `pessoa("kadu").rosto`.
import { Face, Look } from "./chars";

export type Papel = "antagonista" | "cidade" | "família" | "amigo" | "figurante";
export type Pessoa = {
  id: string; nome: string; papel: Papel;
  quem: string;           // uma linha: quem é e como age (pra escrever o roteiro)
  look: Look;
  rosto: Face;            // a cara de sempre
  pose?: { armL?: number; armR?: number; fwdL?: number; fwdR?: number; elbowL?: number; elbowR?: number; lean?: number; nod?: number; tilt?: number };
  lugar: string;          // chave de LUGARES (cidade.ts): onde costuma estar
};

// braços cruzados (o jeito do valentão e da vizinha) e mãos na cintura (o prefeito)
const CRUZA = { fwdL: 1.05, fwdR: 1.05, elbowL: 2.1, elbowR: 2.1, armL: -0.1, armR: -0.1 };
const CINTURA = { armL: 0.75, armR: 0.75, elbowL: -1.5, elbowR: -1.5, lean: 0.06 };

export const ELENCO: Pessoa[] = [
  // ---------------- antagonistas
  { id: "kadu", nome: "Kadu", papel: "antagonista", lugar: "escola", rosto: "angry", pose: CRUZA,
    quem: "o valentão da escola: o maior da turma, cabelo espetado, zoa todo mundo e se acha o dono do pátio",
    look: { shirt: "#3a3442", pants: "#2f3a5a", skin: "#e9b98e", hat: "spiky", hair: "#1d1612", scale: 0.88, wide: 1.3 } },
  { id: "lara", nome: "Lara", papel: "antagonista", lugar: "escola", rosto: "proud", pose: { armR: 0.2, fwdR: 1.2, elbowR: 1.6, armL: 0.2, nod: -0.1, tilt: 0.12 },
    quem: "a metida da escola: a mais popular, rabo de cavalo, sempre com o nariz em pé e uma risadinha de deboche",
    look: { shirt: "#ff8ab8", skin: "#ffe0bf", hat: "ponytail", hair: "#e2b13a", hatCol: "#e2453c", skirt: true, scale: 0.78 } },
  { id: "cida", nome: "Dona Cida", papel: "antagonista", lugar: "bairro", rosto: "yuck", pose: CRUZA,
    quem: "a vizinha fofoqueira e rabugenta: vê tudo da janela, reclama de tudo e conta pra rua inteira",
    look: { shirt: "#8a5aa8", skin: "#f1c7a0", hat: "bun", hair: "#c8c8d0", glasses: true, skirt: true, apron: "#c9b3e6", scale: 0.92 } },
  { id: "bento", nome: "Prefeito Bento", papel: "antagonista", lugar: "prefeitura", rosto: "proud", pose: CINTURA,
    quem: "o prefeito mandão: cartola, bigode, barriga, faz regras malucas e só pensa na própria estátua",
    look: { shirt: "#2f3a5a", skin: "#e9b98e", hat: "top", hatCol: "#1d1a22", hair: "#5a5a62", mustache: true, tie: "#e2453c", collar: true, wide: 1.35 } },
  { id: "gaspar", nome: "Gaspar", papel: "antagonista", lugar: "lojas", rosto: "grin", pose: { fwdL: 0.6, fwdR: 0.6, elbowL: 1.4, elbowR: 1.4, lean: -0.08 },
    quem: "o comerciante espertalhão: chapéu-coco, bigodinho, sorriso de quem vai te enganar no troco",
    look: { shirt: "#8a3a3a", skin: "#f6d2b0", hat: "bowler", hatCol: "#2a2730", mustache: true, tie: "#4fb06a", collar: true, wide: 0.9 } },
  // ---------------- gente da cidade
  { id: "neide", nome: "Professora Neide", papel: "cidade", lugar: "salaDeAula", rosto: "smile", pose: { fwdR: 0.9, elbowR: 1.1, armL: 0.15 },
    quem: "a professora: óculos, coque, paciente, mas quando bate o pé a sala inteira fica quieta",
    look: { shirt: "#3f8f6a", skin: "#c99067", hat: "bun", hair: "#2a1a12", glasses: true, skirt: true } },
  { id: "osvaldo", nome: "Diretor Osvaldo", papel: "cidade", lugar: "escola", rosto: "neutral", pose: { armL: 0.1, armR: 0.1, elbowL: 0.3, elbowR: 0.3, nod: 0.05 },
    quem: "o diretor da escola: careca, bigodão, gravata, sério, mas tem coração mole",
    look: { shirt: "#c9b3e6", skin: "#f1c7a0", hat: "bald", hair: "#8a8a92", mustache: true, tie: "#3f6fb5", collar: true, wide: 1.15 } },
  { id: "ze", nome: "Guarda Zé", papel: "cidade", lugar: "praca", rosto: "proud", pose: { armL: 0.12, armR: 0.12, elbowL: 0.2, elbowR: 0.2 },
    quem: "o guarda da praça: quepe, apito, leva a lei da cidade muito a sério (mesmo as mais esquisitas)",
    look: { shirt: "#3f6fb5", pants: "#2f3a5a", skin: "#8a5a3c", hat: "police", hatCol: "#2f3a5a", mustache: true } },
  { id: "rita", nome: "Bombeira Rita", papel: "cidade", lugar: "bombeiros", rosto: "grin", pose: CINTURA,
    quem: "a bombeira: capacete vermelho, a mais corajosa da cidade, chega antes de todo mundo",
    look: { shirt: "#e2853a", pants: "#3a3442", skin: "#c99067", hat: "helmet", hatCol: "#e2453c", hair: "#1d1612" } },
  { id: "julia", nome: "Doutora Júlia", papel: "cidade", lugar: "hospital", rosto: "smile", pose: { fwdR: 0.7, elbowR: 1.2 },
    quem: "a médica do hospital: jaleco branco, calma, explica tudo direitinho",
    look: { shirt: "#5fb6e8", skin: "#ffe0bf", hat: "long", hair: "#1d1612", coat: "#fbfaf6", glasses: true } },
  { id: "jorge", nome: "Seu Jorge", papel: "cidade", lugar: "lojas", rosto: "laugh", pose: { armL: 0.3, armR: 0.3, elbowL: 0.6, elbowR: 0.6 },
    quem: "o padeiro: chapéu de cozinheiro, barrigudo, ri alto e dá pão de queijo pra criançada",
    look: { shirt: "#fbe08a", skin: "#e9b98e", hat: "chef", hair: "#5a3b2a", apron: "#fbfaf6", mustache: true, wide: 1.35 } },
  { id: "rosa", nome: "Dona Rosa", papel: "cidade", lugar: "lojas", rosto: "smile", pose: { fwdL: 0.5, elbowL: 1.0 },
    quem: "a florista: flor no cabelo, avental verde, sabe o nome de todas as flores (e de todas as fofocas boas)",
    look: { shirt: "#f4a99a", skin: "#f1c7a0", hat: "long", hair: "#c4622f", flower: "#ff8ab8", apron: "#3f8f6a", skirt: true } },
  // ---------------- família do protagonista
  { id: "mae", nome: "Mãe (Clara)", papel: "família", lugar: "casa", rosto: "smile", pose: { armL: 0.2, armR: 0.2, elbowL: 0.5, elbowR: 0.5 },
    quem: "a mãe do protagonista: carinhosa, mas quando fala o nome completo dele é encrenca",
    look: { shirt: "#e27aa0", skin: "#c99067", hat: "long", hair: "#3a2418", skirt: true } },
  { id: "pai", nome: "Pai (Beto)", papel: "família", lugar: "casa", rosto: "grin", pose: { armL: 0.2, armR: 0.2, elbowL: 0.4, elbowR: 0.4 },
    quem: "o pai do protagonista: barba, camisa azul, conta piada ruim e ri sozinho",
    look: { shirt: "#3f8fd2", pants: "#3a3442", skin: "#e9b98e", hat: "hair", hair: "#5a3b2a", beard: "#5a3b2a", wide: 1.1 } },
  { id: "lurdes", nome: "Vó Lurdes", papel: "família", lugar: "casa", rosto: "laugh", pose: { fwdL: 0.5, fwdR: 0.5, elbowL: 1.3, elbowR: 1.3, lean: -0.08 },
    quem: "a avó: cabelo branquinho, óculos, sabe todas as histórias antigas da cidade",
    look: { shirt: "#c9b3e6", skin: "#f6d2b0", hat: "bun", hair: "#f1f1f4", glasses: true, skirt: true, apron: "#fbfaf6", scale: 0.9 } },
  // ---------------- amigos do protagonista
  { id: "pipo", nome: "Pipo", papel: "amigo", lugar: "escola", rosto: "grin", pose: { armR: 2.2, elbowR: 0.4 },
    quem: "o melhor amigo: boné amarelo, fala sem parar, topa qualquer plano (principalmente os ruins)",
    look: { shirt: "#4fb06a", skin: "#8a5a3c", hat: "cap", hatCol: "#ffd23a", scale: 0.76 } },
  { id: "bia", nome: "Bia", papel: "amigo", lugar: "escola", rosto: "smile", pose: { fwdL: 0.6, elbowL: 1.4 },
    quem: "a melhor amiga: cachos, a mais esperta da turma, sempre tem uma ideia",
    look: { shirt: "#ffd23a", skin: "#c99067", hat: "curly", hair: "#1d1612", skirt: true, scale: 0.76 } },
  { id: "teco", nome: "Teco", papel: "amigo", lugar: "escola", rosto: "shock", pose: { fwdL: 0.3, fwdR: 0.3, elbowL: 0.8, elbowR: 0.8 },
    quem: "o amigo medroso: touca e óculos, se assusta com tudo, mas aparece na hora certa",
    look: { shirt: "#8a5ad8", skin: "#ffe0bf", hat: "beanie", hatCol: "#3f8fd2", hair: "#c4622f", glasses: true, scale: 0.74 } },
];
export const pessoa = (id: string) => { const p = ELENCO.find((x) => x.id === id); if (!p) throw new Error(`não tem ${id} no elenco`); return p; };

// ---------------- figurantes: gente de fundo, sempre diferente mas no mesmo estilo
const rnd = (i: number) => { const x = Math.sin(i * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
const pick = <T,>(a: T[], i: number) => a[Math.floor(rnd(i) * a.length) % a.length];
const SKINS = ["#ffe0bf", "#f6d2b0", "#f1c7a0", "#e9b98e", "#c99067", "#8a5a3c", "#6a432c"];
const SHIRTS = ["#3f6fb5", "#e2453c", "#4fb06a", "#ffd23a", "#8a5ad8", "#e2853a", "#2f9a8a", "#e27aa0", "#5fb6e8", "#c46a2f", "#fbfaf6", "#3a3442"];
const HAIRS = ["#1d1612", "#3a2418", "#5a3b2a", "#6a3a22", "#c4622f", "#e2b13a", "#8a8a92"];
/** figurante número i (sempre o mesmo pro mesmo i). crianca: menor (escala ~0,76) */
export const figurante = (i: number, crianca = false): Look => {
  const saia = rnd(i * 3 + 1) < 0.45;
  const hats: Look["hat"][] = saia ? ["long", "bun", "curly", "ponytail", "long"] : ["hair", "curly", "cap", "panama", "beanie", "hair", "spiky", "bald"];
  const hat = pick(hats.filter((h) => !(crianca && (h === "bald" || h === "panama"))), i * 7 + 2);
  return {
    shirt: pick(SHIRTS, i * 5 + 3), skin: pick(SKINS, i * 11 + 4), hat, hair: pick(HAIRS.slice(0, crianca ? 6 : 7), i * 13 + 5),
    hatCol: pick(SHIRTS, i * 17 + 6), skirt: saia, pants: pick(["#2f3a5a", "#3f4f7a", "#3a3442", "#6b4a32"], i * 19 + 7),
    glasses: !crianca && rnd(i * 23 + 8) < 0.2, mustache: !saia && !crianca && rnd(i * 29 + 9) < 0.25,
    wide: crianca ? 1 : 0.92 + rnd(i * 31 + 10) * 0.3, scale: crianca ? 0.72 + rnd(i * 37 + 11) * 0.08 : 0.95 + rnd(i * 41 + 12) * 0.08,
  };
};
/** um rosto qualquer de figurante (que não chame atenção) */
export const rostoFigurante = (i: number): Face => pick<Face>(["smile", "neutral", "talk", "grin", "smile"], i * 43 + 13);
