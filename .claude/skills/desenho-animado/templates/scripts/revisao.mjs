// Revisão antes do render. Roda a composição com a prop {"revisao": {...}}: o componente passa por todos os quadros
// (revisao.ts) e escreve os problemas no console; aqui eles viram out/<pasta>/revisao.md + revisao.json e uma foto do
// pior quadro de cada problema (rev_<n>_<quadro>.jpg) pra conferir com os olhos.
// uso: COMP=<Composição> CHROME=<chrome> node scripts/revisao.mjs out/<pasta> [passo=1] [fotos=30]
import fs from "node:fs";
import path from "node:path";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP; }
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const [dir = "out/revisao", passo = "1", nFotos = "30"] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const browserExecutable = process.env.CHROME || (process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "/usr/bin/google-chrome");
const chromiumOptions = { gl: "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const id = process.env.COMP;
if (!id) { console.error("defina COMP=<nome da composição>"); process.exit(1); }

let probs = []; let elenco = {}; let fim = "";
const onBrowserLog = (l) => {
  const t = l.text;
  if (t.startsWith("REVISAO|")) probs.push(JSON.parse(t.slice(8)));
  else if (t.startsWith("REVISAO_ELENCO|")) elenco = JSON.parse(t.slice(15));
  else if (t.startsWith("REVISAO_FIM|")) fim = t;
  else if (l.type === "error") console.log("[erro]", t.slice(0, 300));
};
const props = { revisao: { passo: Number(passo) } };
const comp = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions, inputProps: props });
const t0 = Date.now();
await renderStill({ composition: comp, serveUrl, frame: 0, output: path.join(dir, "rev_tmp.jpg"), imageFormat: "jpeg", scale: 0.1, inputProps: props,
  browserExecutable, chromiumOptions, timeoutInMilliseconds: 900000, onBrowserLog });
fs.rmSync(path.join(dir, "rev_tmp.jpg"), { force: true });
if (!fim) { console.error("a composição não rodou a revisão (falta ligar revisar() no componente quando a prop revisao existe?)"); process.exit(2); }
console.log(fim, `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);

const fps = comp.fps, s = (f) => (f / fps).toFixed(2);
// junta as partes do mesmo boneco no mesmo objeto ao mesmo tempo ("cabeça, corpo, mão direita dentro de porta")
const juntos = [];
for (const p of probs.sort((a, b) => a.de - b.de)) {
  const m = p.tipo === "atravessando" && /^(.+?) (dentro d[eo] .+)$/.exec(p.oque);
  const alvo = m ? m[2] : p.oque, parte = m ? m[1] : "";
  const j = juntos.find((q) => q.tipo === p.tipo && q.quem === p.quem && q.alvo === alvo && q.cena === p.cena && p.de <= q.ate + 6 && p.ate >= q.de - 6);
  if (j) { j.de = Math.min(j.de, p.de); j.ate = Math.max(j.ate, p.ate); if (parte && !j.partes.includes(parte)) j.partes.push(parte); if (p.medida > j.medida) { j.medida = p.medida; j.pior = p.pior; j.onde = p.onde; } }
  else juntos.push({ ...p, alvo, partes: parte ? [parte] : [] });
}
probs = juntos.map(({ alvo, partes, ...p }) => ({ ...p, oque: partes.length ? `${partes.join(", ")} ${alvo}` : p.oque }));
const ordem = ["atravessando", "acessório-atravessando", "acessório-torto", "acessório-solto", "fundo-preto", "câmera-dentro", "câmera-raspando", "afundado", "flutuando", "tapado", "cabeça-cortada", "sem-sombra", "câmera-colada", "parado", "câmera-parada", "faltando", "posição-inválida"];
probs.sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo) || a.de - b.de);
probs.forEach((p, i) => (p.n = i + 1));
let md = `# Revisão antes do render: ${id}\n\n${probs.length} problemas. Cada um tem uma foto do pior quadro (rev_<n>_<quadro>.jpg).\n` +
  `Confira cada foto: conserte o que for erro de verdade e anote em SCRIPT.md o que for de propósito (pulo, mão segurando objeto, boneco dentro da bolha...).\n\n`;
for (const tipo of ordem) {
  const l = probs.filter((p) => p.tipo === tipo); if (!l.length) continue;
  md += `## ${tipo} (${l.length})\n| n | cena | de-até (s) | pior quadro | quem | o quê | onde (x, y, z) | medida |\n|---|---|---|---|---|---|---|---|\n`;
  for (const p of l) md += `| ${p.n} | ${p.cena} | ${p.de < 0 ? "-" : `${s(p.de)}-${s(p.ate)}`} | ${p.pior < 0 ? "-" : p.pior} | ${p.quem} | ${p.oque} | ${p.onde || "-"} | ${p.medida} |\n`;
  md += "\n";
}
md += "## Quem aparece em cada cena (% dos quadros)\n| cena | bonecos |\n|---|---|\n";
for (const [c, m] of Object.entries(elenco)) md += `| ${c} | ${Object.entries(m).map(([n, v]) => `${n} ${v}%`).join(", ")} |\n`;
fs.writeFileSync(path.join(dir, "revisao.md"), md);
fs.writeFileSync(path.join(dir, "revisao.json"), JSON.stringify({ problemas: probs, elenco }, null, 1));
console.log(`${dir}/revisao.md`);

// fotos dos piores quadros (os mais graves primeiro)
const graves = probs.filter((p) => p.pior >= 0).slice(0, Number(nFotos));
const comp2 = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions, inputProps: {} });
for (const p of graves) {
  await renderStill({ composition: comp2, serveUrl, frame: p.pior, output: path.join(dir, `rev_${p.n}_${p.pior}.jpg`), imageFormat: "jpeg", jpegQuality: 85, scale: 0.4,
    inputProps: {}, browserExecutable, chromiumOptions, timeoutInMilliseconds: 180000 });
}
console.log(`${graves.length} fotos em ${dir}`);
