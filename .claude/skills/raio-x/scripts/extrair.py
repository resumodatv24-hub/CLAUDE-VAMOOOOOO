#!/usr/bin/env python3
"""Raio-X do Top 1%: junta as suas últimas conversas do Claude Code num resumo pequeno pro Claude avaliar.

Lê só arquivos do seu computador (~/.claude/projects/*/*.jsonl). Nada é enviado pra lugar nenhum por este script.
Uso: python3 extrair.py [--sessoes 30] [--saida raio-x-dados.json]
"""
import argparse, glob, json, os, re, datetime

p = argparse.ArgumentParser()
p.add_argument("--sessoes", type=int, default=30)
p.add_argument("--saida", default="raio-x-dados.json")
a = p.parse_args()

BASE = os.path.expanduser("~/.claude/projects")
TAG = re.compile(r"<(system-reminder|command-name|command-message|command-args|local-command-stdout|local-command-stderr|"
                 r"user-prompt-submit-hook|bash-input|bash-stdout|bash-stderr|task-notification)[^>]*>.*?</\1>", re.S)
INTERROMPEU = "[Request interrupted"
CORRIGE = re.compile(r"^(n[aã]o\b|nope\b|no\b)|t[aá] errad|errou|n[aã]o era|n[aã]o [ée] isso|n[aã]o foi isso|refaz|refa[çc]a|"
                     r"de novo|na verdade|ficou ruim|piorou|wrong|not what i|redo", re.I)
PRONTO = re.compile(r"(confer|verific|testa|teste|check|pronto quando|est[aá] pronto|passou|n[aã]o passou|antes de me mostrar|"
                    r"crit[ée]rio|done means|make sure|garant)", re.I)
PORQUE = re.compile(r"\b(porque|pois|pra que|para que|serve pra|o objetivo|because|so that|in order to)\b", re.I)
EXEMPLO = re.compile(r"(exemplo|igual a(o)?|tipo esse|nesse estilo|modelo|like this|example)", re.I)


def texto(msg):
    c = msg.get("content")
    if isinstance(c, str):
        partes = [c]
    else:
        partes = [x.get("text", "") for x in (c or []) if isinstance(x, dict) and x.get("type") == "text"]
    t = TAG.sub("", "\n".join(partes))
    t = re.sub(r"</?pasted_content[^>]*>", "", t).strip()
    return t


arquivos = sorted(glob.glob(os.path.join(BASE, "*", "*.jsonl")), key=os.path.getmtime, reverse=True)
sessoes = []
for f in arquivos:
    if len(sessoes) >= a.sessoes:
        break
    pedidos, n_claude, interrupcoes, perguntas_claude = [], 0, 0, 0
    try:
        linhas = open(f, encoding="utf-8", errors="ignore").readlines()
    except OSError:
        continue
    for l in linhas:
        try:
            d = json.loads(l)
        except ValueError:
            continue
        if d.get("isSidechain") or d.get("isMeta"):
            continue
        tipo = d.get("type")
        m = d.get("message") or {}
        if tipo == "user":
            c = m.get("content")
            if isinstance(c, list) and any(isinstance(x, dict) and x.get("type") == "tool_result" for x in c):
                continue
            t = texto(m)
            if not t:
                continue
            if t.startswith(INTERROMPEU):
                interrupcoes += 1
                continue
            if t.startswith("Caveat:") or t.startswith("This session is being continued"):
                continue
            pedidos.append(t)
        elif tipo == "assistant":
            c = m.get("content") or []
            tx = " ".join(x.get("text", "") for x in c if isinstance(x, dict) and x.get("type") == "text")
            if tx.strip():
                n_claude += 1
                if tx.strip().endswith("?"):
                    perguntas_claude += 1
    if len(pedidos) < 2:
        continue
    primeiro = pedidos[0]
    seguintes = pedidos[1:]
    sessoes.append({
        "projeto": os.path.basename(os.path.dirname(f))[-40:],
        "data": datetime.datetime.fromtimestamp(os.path.getmtime(f)).strftime("%d/%m/%Y"),
        "pedidos": len(pedidos),
        "respostas_do_claude": n_claude,
        "interrupcoes": interrupcoes,
        "claude_terminou_perguntando": perguntas_claude,
        "primeiro_pedido": primeiro[:900],
        "primeiro_pedido_palavras": len(primeiro.split()),
        "primeiro_tem_conferencia": bool(PRONTO.search(primeiro)),
        "primeiro_tem_porque": bool(PORQUE.search(primeiro)),
        "primeiro_tem_exemplo": bool(EXEMPLO.search(primeiro)),
        "correcoes_depois": sum(1 for t in seguintes if CORRIGE.search(t[:120].strip())),
        "exemplos_de_correcao": [t[:300] for t in seguintes if CORRIGE.search(t[:120].strip())][:3],
        "ultimos_pedidos": [t[:300] for t in pedidos[-3:]],
    })

tot = len(sessoes)
resumo = {
    "sessoes_lidas": tot,
    "pedidos_no_total": sum(s["pedidos"] for s in sessoes),
    "pct_primeiro_pedido_com_conferencia": round(100 * sum(s["primeiro_tem_conferencia"] for s in sessoes) / max(tot, 1)),
    "pct_primeiro_pedido_com_porque": round(100 * sum(s["primeiro_tem_porque"] for s in sessoes) / max(tot, 1)),
    "pct_primeiro_pedido_com_exemplo": round(100 * sum(s["primeiro_tem_exemplo"] for s in sessoes) / max(tot, 1)),
    "media_palavras_primeiro_pedido": round(sum(s["primeiro_pedido_palavras"] for s in sessoes) / max(tot, 1)),
    "media_correcoes_por_sessao": round(sum(s["correcoes_depois"] for s in sessoes) / max(tot, 1), 1),
    "sessoes_com_interrupcao": sum(1 for s in sessoes if s["interrupcoes"]),
}
json.dump({"resumo": resumo, "sessoes": sessoes}, open(a.saida, "w"), ensure_ascii=False, indent=1)
print(json.dumps(resumo, ensure_ascii=False, indent=1))
print(f"\nSalvo em {os.path.abspath(a.saida)}")
