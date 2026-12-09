"""Gera o preset de rack 'REC OTT' (.flmrack) e o preset 'OTT Mobile' (.flmpst) do FL Studio Mobile."""
import math, struct, sys, os

def chunk(cid, payload): return cid + struct.pack('<I', len(payload)) + payload
def fixed(s, n): b = s.encode(); return b[:n] + b'\0' * (n - len(b[:n]))
def vstr32(s): b = s.encode(); return struct.pack('<I', len(b)) + b

def body(type_id, params, common=(0.5, 1.0, 0.5), cat='Default', name='Default'):
    out = chunk(b'HEAD', struct.pack('<IIB', type_id, 0, 1))
    out += chunk(b'DESC', fixed(cat, 256) + fixed(name, 256) + struct.pack('<I', 0))
    out += chunk(b'PRST', vstr32('') + vstr32(f'{cat}/{name}'))
    out += chunk(b'ADD1', bytes([0, 0, 0x7f]))
    out += chunk(b'PRMS', struct.pack('<%df' % len(params), *params))
    out += chunk(b'SMPR', struct.pack('<3f', *common))
    return out

def rmod(type_id, inst, b): return chunk(b'RMOd', struct.pack('<II', type_id, inst) + b)

# conversões valor real -> 0..1
lin = lambda x, lo, hi: (x - lo) / (hi - lo)
pw2 = lambda x, lo, hi: math.sqrt((x - lo) / (hi - lo))
ex = lambda x, lo, hi: math.log(x / lo) / math.log(hi / lo)

# 1) Filter (9): passa-altas 80 Hz, 24 dB/oit
FILTER = [1.0, ex(80, 16, 20171.1), 0.0, 1.0, 0.0]

# 2) Gate (27): -50 dB, ataque 10 ms, hold 100 ms, release 150 ms
GATE = [1.0, lin(-50, -60, 0), 0.0, 0.01, 0.0, 0.15, 1.0, 1.0, 0.10]

# 3) Equalizer (3): kinds LowShelf=0, Peak=0.5, HiShelf=1
f = lambda hz: ex(hz, 32, 32 * 608.8)
g = lambda db: lin(db, -12, 12)
EQ = [1.0,
      g(-2.5), f(250), 0.5, 0.5,     # Peak 250 Hz -2.5 dB (tira o abafado)
      g(+2.0), f(3000), 0.5, 0.5,    # Peak 3 kHz +2 dB (presença)
      g(-1.5), f(6500), 0.5, 0.5,    # Peak 6.5 kHz -1.5 dB (segura o "S" antes do OTT)
      g(+2.5), f(12000), 0.5, 1.0,   # HiShelf 12 kHz +2.5 dB (ar)
      0.0, 0.0, 0.0, 0.0]

# 4) Compressor (8): -14 dB, 3:1, 10 ms, 80 ms, Auto gain LIGADO e Level 0 dB
#    (com o Auto gain desligado, o app lê o Level como 0..+40 dB, e não -20..+20)
COMP = [1.0, lin(-14, -40, 0), pw2(3, 1, 20), pw2(10, 0, 50), pw2(80, 10, 500),
        0.5, 0.0, 1.0, 0.5, 0.0]

# 5) Multiband Compressor (36) estilo OTT: cortes 88 Hz / 2.5 kHz (os do OTT)
mf = lambda hz: ex(hz, 20, 20 * 512)
th = lambda db: lin(db, -48, 0)
ra = lambda r: lin(r, 1, 31)
at = lambda ms: pw2(ms, 0, 50)
rl = lambda ms: lin(ms, 10, 1000)
d24 = lambda db: lin(db, -24, 24)
def band(thr, ratio, att, rel, gain): return [d24(0), th(thr), ra(ratio), at(att), rl(rel), d24(gain), 0.0]
MBC = ([1.0, d24(0), mf(88), mf(2500), 0.0, 0.0]
       + band(-30, 4, 15, 150, +4)    # Grave
       + band(-32, 6, 5, 100, +5)     # Médio
       + band(-34, 8, 1, 60, +6)      # Agudo
       + [0.5, 0.5, 0.5, 0.0])
MBC_MIX = 0.5   # o "Depth" do OTT: 50 % (Mix do módulo)

# 6) Limiter (28): entrada 0 dB, teto -1 dB
LIM = [1.0, d24(0), d24(0), 0.2, lin(-1, -24, 0)]

# 7) Reverb 2 (35): leve, já vem DESLIGADO (é só ativar)
REV = [0.0, lin(8, 0.51, 22.09), lin(300, 19, 3000), 0.40, 0.055, 1.0, 0.16,
       0.80, lin(10, 0, 125), lin(15, 0, 125), 0.0, lin(20, 0, 1000), 0.0, 0.0, 0.28, 0.5, 0.33, 0.2405, 0.5]

# Sem Gate (no app ele corta o som em -60 dB quando fecha: com gravação baixa, fica mudo)
# e sem Reverb (melhor num canal de envio).
chain = [(9, FILTER, 1.0), (3, EQ, 1.0), (8, COMP, 1.0), (36, MBC, MBC_MIX), (28, LIM, 1.0)]
for t, p, _ in chain:
    assert all(0.0 <= v <= 1.0 for v in p), (t, p)

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
rack = b''.join(rmod(t, i + 2, body(t, p, (0.5, mix, 0.5))) for i, (t, p, mix) in enumerate(chain))
open(os.path.join(out, 'REC OTT.flmrack'), 'wb').write(rack)
open(os.path.join(out, 'OTT Mobile.flmpst'), 'wb').write(body(36, MBC, (0.5, MBC_MIX, 0.5), 'MBand Comp', 'OTT Mobile'))
print('ok', len(rack))
