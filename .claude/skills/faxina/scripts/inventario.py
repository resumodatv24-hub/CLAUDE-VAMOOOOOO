#!/usr/bin/env python3
"""Faxina: faz o inventário da sua configuração do Claude Code (skills, instruções, memória, conectores, ganchos e
estilos) e salva num JSON pro Claude analisar. Só LÊ: não apaga nem muda nada. Não mostra senhas nem chaves.
Uso: python3 inventario.py [--pasta .] [--saida faxina-dados.json]
"""
import argparse, glob, json, os, re, time

p = argparse.ArgumentParser()
p.add_argument("--pasta", default=".")
p.add_argument("--saida", default="faxina-dados.json")
a = p.parse_args()
H = os.path.expanduser("~")
CL = os.path.join(H, ".claude")
PROJ = os.path.abspath(a.pasta)
AGORA = time.time()
GRITO = re.compile(r"\b(IMPORTANTE|IMPORTANT|NUNCA|NEVER|SEMPRE|ALWAYS|OBRIGAT[ÓO]RIO|CR[ÍI]TICO|CRITICAL|MUST|PROIBIDO)\b")


def dias(path):
    try:
        return int((AGORA - os.path.getmtime(path)) / 86400)
    except OSError:
        return None


def frontmatter(txt):
    m = re.match(r"^---\s*\n(.*?)\n---", txt, re.S)
    out = {}
    if m:
        for linha in m.group(1).splitlines():
            if ":" in linha and not linha.startswith(" "):
                k, v = linha.split(":", 1)
                out[k.strip()] = v.strip().strip('"')
    return out


def tamanho(pasta):
    t = 0
    for r, _, fs in os.walk(pasta):
        for f in fs:
            try:
                t += os.path.getsize(os.path.join(r, f))
            except OSError:
                pass
    return t


def palavras(s):
    return set(w for w in re.findall(r"[a-zà-ú0-9]{4,}", s.lower()))


# ---------------------------------------------------------------- skills
skills = []
for base, onde in [(os.path.join(CL, "skills"), "global"), (os.path.join(PROJ, ".claude", "skills"), "projeto")]:
    for sk in sorted(glob.glob(os.path.join(base, "*", "SKILL.md"))):
        pasta = os.path.dirname(sk)
        txt = open(sk, encoding="utf-8", errors="ignore").read()
        fm = frontmatter(txt)
        skills.append({"nome": fm.get("name") or os.path.basename(pasta), "onde": onde, "pasta": pasta,
                       "descricao": fm.get("description", "")[:400], "linhas_skill_md": txt.count("\n") + 1,
                       "kb_total": round(tamanho(pasta) / 1024), "dias_sem_mexer": dias(sk),
                       "gritos": len(GRITO.findall(txt))})
parecidas = []
for i in range(len(skills)):
    for j in range(i + 1, len(skills)):
        a1, b1 = palavras(skills[i]["descricao"]), palavras(skills[j]["descricao"])
        if a1 and b1:
            sim = len(a1 & b1) / len(a1 | b1)
            if sim >= 0.45:
                parecidas.append([skills[i]["nome"], skills[j]["nome"], round(sim, 2)])

# ---------------------------------------------------------------- instruções (CLAUDE.md)
cands = [os.path.join(CL, "CLAUDE.md"), os.path.join(PROJ, "CLAUDE.md"), os.path.join(PROJ, "CLAUDE.local.md"),
         os.path.join(PROJ, ".claude", "CLAUDE.md")]
for r, ds, fs in os.walk(PROJ):
    if r.count(os.sep) - PROJ.count(os.sep) > 3:
        ds[:] = []
        continue
    ds[:] = [d for d in ds if not d.startswith(".") and d not in ("node_modules", "venv", ".venv", "dist", "build")]
    if "CLAUDE.md" in fs:
        cands.append(os.path.join(r, "CLAUDE.md"))
instrucoes, vistos, linhas_por_arquivo = [], set(), {}
for c in cands:
    c = os.path.abspath(c)
    if c in vistos or not os.path.isfile(c):
        continue
    vistos.add(c)
    txt = open(c, encoding="utf-8", errors="ignore").read()
    ls = [l.strip() for l in txt.splitlines() if len(l.strip()) > 25]
    linhas_por_arquivo[c] = set(ls)
    instrucoes.append({"arquivo": c, "linhas": txt.count("\n") + 1, "palavras": len(txt.split()),
                       "gritos": len(GRITO.findall(txt)), "exclamacoes_triplas": txt.count("!!!"),
                       "dias_sem_mexer": dias(c), "acima_de_200_linhas": txt.count("\n") + 1 > 200})
repetidas = []
arqs = list(linhas_por_arquivo)
for i in range(len(arqs)):
    for j in range(i + 1, len(arqs)):
        comum = linhas_por_arquivo[arqs[i]] & linhas_por_arquivo[arqs[j]]
        if comum:
            repetidas.append({"arquivos": [arqs[i], arqs[j]], "linhas_iguais": len(comum), "exemplo": sorted(comum)[0][:160]})

# ---------------------------------------------------------------- memória
memoria = []
for m in glob.glob(os.path.join(CL, "projects", "*", "memory")):
    fs = glob.glob(os.path.join(m, "*.md"))
    if fs:
        memoria.append({"pasta": m, "arquivos": len(fs), "kb": round(sum(os.path.getsize(f) for f in fs) / 1024),
                        "mais_antigo_dias": max(dias(f) or 0 for f in fs)})

# ---------------------------------------------------------------- conectores, ganchos e estilos (só nomes)
conectores, ganchos = [], []
for f in [os.path.join(H, ".claude.json"), os.path.join(CL, "settings.json"), os.path.join(PROJ, ".mcp.json"),
          os.path.join(PROJ, ".claude", "settings.json"), os.path.join(PROJ, ".claude", "settings.local.json")]:
    try:
        d = json.load(open(f))
    except (OSError, ValueError):
        continue
    for nome, cfg in (d.get("mcpServers") or {}).items():
        conectores.append({"nome": nome, "onde": f, "tipo": cfg.get("type") or ("url" if cfg.get("url") else "comando")})
    for pr, pc in (d.get("projects") or {}).items():
        if isinstance(pc, dict):
            for nome, cfg in (pc.get("mcpServers") or {}).items():
                conectores.append({"nome": nome, "onde": f"{f} (projeto {pr})", "tipo": cfg.get("type") or ("url" if cfg.get("url") else "comando")})
    for ev, lst in (d.get("hooks") or {}).items():
        ganchos.append({"evento": ev, "quantos": len(lst) if isinstance(lst, list) else 1, "onde": f})
estilos = [os.path.basename(f) for f in glob.glob(os.path.join(CL, "output-styles", "*.md"))]

dados = {"pasta_do_projeto": PROJ, "skills": skills, "skills_parecidas": parecidas, "instrucoes": instrucoes,
         "linhas_repetidas_entre_arquivos": repetidas, "memoria": memoria, "conectores": conectores,
         "ganchos": ganchos, "estilos_de_resposta": estilos}
json.dump(dados, open(a.saida, "w"), ensure_ascii=False, indent=1)
print(json.dumps({"skills": len(skills), "skills_parecidas": len(parecidas), "arquivos_de_instrucao": len(instrucoes),
                  "instrucoes_acima_de_200_linhas": sum(i["acima_de_200_linhas"] for i in instrucoes),
                  "pastas_de_memoria": len(memoria), "conectores": len(conectores), "ganchos": len(ganchos),
                  "estilos": len(estilos)}, ensure_ascii=False, indent=1))
print(f"\nSalvo em {os.path.abspath(a.saida)}")
