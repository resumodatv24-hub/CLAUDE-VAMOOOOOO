"""Confere os arquivos do addon contra os esquemas oficiais da Mojang.

Uso (dentro de playground-do-heitor/):
  git clone --depth 1 https://github.com/Mojang/bedrock-samples.git /tmp/bedrock-samples
  python3 ferramentas/validar.py /tmp/bedrock-samples/metadata/json_schemas . client_server/packaging/3.0.0/Manifest.json
"""
import json, sys, pathlib, urllib.parse
from jsonschema import Draft7Validator
from referencing import Registry, Resource
from referencing.jsonschema import DRAFT7

ROOT = pathlib.Path(sys.argv[1])  # metadata/json_schemas
ADDON = pathlib.Path(sys.argv[2])

def retrieve(uri):
    path = urllib.parse.unquote(uri.split("#")[0]).lstrip("/")
    return Resource.from_contents(json.load(open(ROOT / path)), default_specification=DRAFT7)

registry = Registry(retrieve=retrieve)

def check(schema_rel, data, label):
    schema = json.load(open(ROOT / schema_rel))
    v = Draft7Validator(schema, registry=registry)
    errs = sorted(v.iter_errors(data), key=lambda e: list(e.path))
    print(f"== {label}: {'OK' if not errs else str(len(errs))+' erro(s)'}")
    for e in errs:
        print("   ", "/".join(map(str, e.path)) or "(raiz)", "->", e.message[:300])

bp = ADDON / "PlaygroundDoHeitor_BP"; rp = ADDON / "PlaygroundDoHeitor_RP"
blk = json.load(open(bp/"blocks/bloco_comando_vermelho.json"))
check("server/block/1.26.60/Blocks.json", blk["minecraft:block"], "bloco")
for f in sorted((bp/"items").glob("*.json")):
    check("server/item/1.26.50/ItemDocument.json", json.load(open(f))["minecraft:item"], f.name)
cat = json.load(open(bp/"item_catalog/crafting_item_catalog.json"))
check("server/crafting_catalog/1.26.50/Crafting Catalog Document.json", cat["minecraft:crafting_items_catalog"], "catálogo")
for m in (bp/"manifest.json", rp/"manifest.json"):
    check(sys.argv[3], json.load(open(m)), str(m.relative_to(ADDON)))
