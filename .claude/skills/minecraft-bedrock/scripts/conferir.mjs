#!/usr/bin/env node
// Confere um addon de Minecraft Bedrock e, se passar, empacota.
// Uso: node conferir.mjs <pasta do projeto> [--pacote <pasta de saída>]
// O projeto deve ter behavior_packs/ e/ou resource_packs/. Sai com 1 se houver erro.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const iPacote = args.indexOf("--pacote");
const saida = iPacote >= 0 ? path.resolve(args.splice(iPacote, 2)[1] ?? ".") : null;
if (!args[0] || !fs.existsSync(args[0])) {
  console.error("Uso: node conferir.mjs <pasta do projeto> [--pacote <pasta de saída>]");
  process.exit(2);
}
const projeto = path.resolve(args[0]);
// shortcut: o cache não se atualiza sozinho, apague esta pasta quando sair versão nova do jogo.
const cache = path.join(os.tmpdir(), "bedrock-conferir");
const erros = [];

function rodar(cmd, argumentos, extra = {}) {
  const r = spawnSync(cmd, argumentos, { encoding: "utf8", maxBuffer: 1 << 28, ...extra });
  if (r.error) throw r.error;
  return { status: r.status, texto: `${r.stdout}${r.stderr}`.trim() };
}

function instalar(pasta, pacotes) {
  const destino = path.join(cache, pasta);
  const pronto = path.join(destino, ".pronto");
  if (!fs.existsSync(pronto)) {
    fs.mkdirSync(destino, { recursive: true });
    const r = rodar("npm", ["install", "--prefix", destino, "--no-audit", "--no-fund", "--ignore-scripts", ...pacotes], {
      shell: process.platform === "win32",
    });
    if (r.status !== 0) throw new Error(`npm install falhou (${pacotes.join(" ")}):\n${r.texto}`);
    fs.writeFileSync(pronto, "");
  }
  return path.join(destino, "node_modules");
}

function arquivos(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === "node_modules" || e.name === ".git") return [];
    const p = path.join(dir, e.name);
    return e.isDirectory() ? arquivos(p) : [p];
  });
}

// JSON do Bedrock aceita comentários; strings ficam intactas.
const lerJson = (f) =>
  JSON.parse(
    fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, s) => s ?? ""),
  );
const antiga = (versao, minima) => {
  const [a, b] = [versao, minima].map((v) => String(v).split(".").map(Number));
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) < b[i];
  return false;
};

const todos = arquivos(projeto);

// 1. Falha silenciosa que o validador oficial não acusa: componente custom em format_version < 1.21.90.
for (const f of todos.filter((f) => /[\\/](blocks|items)[\\/].*\.json$/.test(f))) {
  let json;
  try {
    json = lerJson(f);
  } catch (e) {
    erros.push(`${path.relative(projeto, f)}: JSON inválido: ${e.message}`);
    continue;
  }
  const def = json["minecraft:block"] ?? json["minecraft:item"];
  if (!def) continue;
  const partes = [def, ...(def.permutations ?? [])];
  const custom = partes.flatMap((p) => Object.keys(p.components ?? {})).filter((c) => c.includes(":") && !/^(minecraft|tag):/.test(c));
  if (custom.length && antiga(json.format_version, "1.21.90"))
    erros.push(`${path.relative(projeto, f)}: ${custom.join(", ")} é ignorado em format_version ${json.format_version}; use 1.21.90 ou mais novo`);
}

// 2. Scripts contra a versão exata declarada em cada manifesto.
for (const f of todos.filter((f) => path.basename(f) === "manifest.json")) {
  let manifesto;
  try {
    manifesto = lerJson(f);
  } catch (e) {
    erros.push(`${path.relative(projeto, f)}: JSON inválido: ${e.message}`);
    continue;
  }
  const script = manifesto.modules?.find((m) => m.type === "script");
  if (!script) continue;
  const entrada = path.join(path.dirname(f), script.entry ?? "");
  if (!script.entry || !fs.existsSync(entrada)) {
    erros.push(`${path.relative(projeto, f)}: o entry "${script.entry}" não existe`);
    continue;
  }
  const deps = (manifesto.dependencies ?? []).filter((d) => d.module_name);
  // "2.13.0-beta" não existe no npm; a tag beta aponta para o tipo da versão estável atual do jogo.
  const pacotes = deps.map((d) => `${d.module_name}@${/beta/.test(d.version) ? "beta" : [].concat(d.version).join(".")}`).sort();
  const mods = instalar(["tipos", ...pacotes].join("_").replace(/[^\w.-]/g, "-"), ["typescript@5.9.3", ...pacotes]);
  // O jogo tem console, mas os tipos da Mojang não o declaram.
  const consoleDts = path.join(mods, "..", "console.d.ts");
  fs.writeFileSync(consoleDts, "declare const console: Record<'log' | 'info' | 'warn' | 'error', (...a: unknown[]) => void>;\n");
  const r = rodar(process.execPath, [
    path.join(mods, "typescript", "bin", "tsc"),
    ..."--noEmit --allowJs --checkJs --skipLibCheck --target es2022 --module es2022 --moduleResolution bundler --lib es2022 --baseUrl".split(" "),
    mods, consoleDts, entrada,
  ], { cwd: projeto });
  if (r.status !== 0) erros.push(`Scripts (${pacotes.join(", ")}):\n${r.texto}`);
  else console.log(`Scripts OK com ${pacotes.join(", ")}`);
}

// 3. Validador oficial da Mojang.
const mct = path.join(instalar("mct", ["@minecraft/creator-tools@latest"]), "@minecraft", "creator-tools");
const v = rodar(process.execPath, [path.join(mct, "skills", "debug-addon", "scripts", "validate-summary.mjs"), projeto]);
console.log(v.texto);
if (v.status !== 0) erros.push("O validador da Mojang encontrou erros ou não terminou (veja acima)");

if (erros.length) {
  console.error(`\nREPROVADO\n- ${erros.join("\n- ")}`);
  process.exit(1);
}
if (saida) {
  // Não use o `mct export`: ele reescreve as versões do manifesto, no projeto e no pacote.
  const JSZip = createRequire(path.join(mct, "package.json"))("jszip");
  const pacotes = todos.filter((f) => path.basename(f) === "manifest.json").map((f) => path.dirname(f));
  const zip = new JSZip();
  for (const p of pacotes) {
    // Um pacote só vira .mcpack, que precisa do manifesto na raiz.
    const pasta = pacotes.length === 1 ? "" : `${path.basename(p)}_${path.basename(path.dirname(p)) === "behavior_packs" ? "bp" : "rp"}/`;
    for (const f of arquivos(p)) zip.file(pasta + path.relative(p, f).split(path.sep).join("/"), fs.readFileSync(f));
  }
  fs.mkdirSync(saida, { recursive: true });
  const destino = path.join(saida, `${path.basename(projeto)}.${pacotes.length === 1 ? "mcpack" : "mcaddon"}`);
  fs.writeFileSync(destino, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log(`Pacote: ${destino}`);
}
console.log("\nAPROVADO nos arquivos. Ainda falta testar dentro do jogo.");
