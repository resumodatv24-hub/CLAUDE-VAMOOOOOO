# A Cidade Pronta

É a cidade de todos os vídeos da série "Nessa cidade" (pedido do usuário pra economizar créditos).
**Só se faz cidade nova quando o usuário mandar.** Cada história usa esta cidade e só põe os bonecos e os objetos
dela. Fotos em `cidade-pronta/` na raiz do repositório (cidade inteira, mapa com os nomes e um quadro de cada lugar).

## Medidas
- **Tamanho:** 290 x 290 m, com 9 quarteirões.
- **Ruas:** asfalto de 10 m nos eixos x = ±40 e z = ±40, com calçada de 3 m dos dois lados (de 5 a 8 m do eixo).
- **Direções:** x = leste, z = sul (o norte é -z).
- **Fora da cidade** (|x| ou |z| > 145): campo verde, prédios ao longe e morros.

## Os lugares (`LUGARES` em `cidade.ts`)
| lugar | onde | o que tem |
|---|---|---|
| Praça central | x -31..31, z -18..31 | fonte em (0, 6) (raio 4,4), 4 bancos e postes em volta, canteiros, árvores, coreto em (-17, 21) (entrada virada pra sudeste), ponto de ônibus em (33.6, -14) com o ônibus parado na rua |
| Prefeitura | frente em z = -20 | escadaria (z -19,5 a -18), colunas, porta grande em x = 0, torre com relógio |
| Escola | portão em (0, -48.5) | muro baixo com grade, pátio de cimento (z -97 a -49), quadra roxa em (-6, -75) com traves, bancos, prédio verde-água com relógio (frente em z = -98) |
| Sala de aula (interior) | x 14..30, z -92..-72, pé-direito 3,4 m | porta em (14, -74.9) virada pro pátio, 3 janelas a oeste e 2 ao norte e ao sul, lousa na parede leste, 12 carteiras viradas pra lousa, mesa da professora em (27.3, -82), estante, relógio |
| Rua das lojas | calçada x 45..48 | 8 lojas de frente pra oeste com toldo e placa de desenho: padaria z -28, café -20 (mesinhas na calçada), sorveteria -12, farmácia -4, floricultura 4 (baldes de flor), livraria 12, brinquedos 20, mercado 28 (caixotes de fruta); bosque atrás |
| Bairro das casas | x -52..-48 (quintais) | casas de frente pra rua x = -40, cerquinha branca com portãozinho, caixa de correio da casa em (-48.6, -4.6) |
| A casa (interior) | x -64..-52, z -7..7, pé-direito 3,2 m | **sala + cozinha** (z -7 a 0): sofá, TV, tapete, mesinha, balcão com fogão, geladeira, mesa com 4 cadeiras. **Quarto** (z 0 a 7): cama em (-62.75, 3.6), criado-mudo, guarda-roupa, escrivaninha com computador embaixo da janela leste, estante de brinquedos, pôster. Porta da rua em (-52, -3); porta do quarto em (-55.9, 0) |
| Parque | x -32..32, z 48..122 | lago em (0, 95) (16 x 10 m; não dá pra andar nele) com patos, caminho em volta, parquinho em (-18, 60) (escorregador, balanço, gangorra), mesas de piquenique, carrinho de sorvete em (6, 52) |
| Campo de futebol | centro (-85, 90), 44 x 28 m | traves em x = -106 e -64, arquibancada no lado norte (z ≈ 72) |
| Bombeiros | frente em z = -48, x -100..-76 | quartel vermelho com 2 portões e torre, caminhão de bombeiro parado na rua |
| Hospital | frente em z = 48, x 58..98 | marquise azul, porta de vidro, ambulância parada na rua |
| Prédios altos | quarteirão nordeste | torres de 18 a 36 m |

## Como usar num vídeo
```ts
import { Cidade, LUGARES, CASA, SALA, ball, car } from "../cidadepronta/cidade";
const c = new Cidade(); R.add(c.root);           // no construtor do mundo do vídeo
// a cada quadro:
c.luz(foco, 10);                                 // sol e sombra em volta do foco (8-12 m num plano normal)
c.ceu(cam, scene);                               // céu atrás da câmera + neblina
c.carrosEm(tw);                                  // os 6 carros dando a volta na praça (pistas de fora, mão direita)
```
- **Planos fechados olhando pro sul:** use `c.luz(foco, raio, V(0.35, 0.8, -0.5))`, o sol vindo do norte. Isso vale
  pro hospital e pra tudo que tem a frente virada pro norte.
- **Interiores:** paredes e teto não fazem sombra (`cast: false`), então o sol ilumina o cômodo por dentro. A câmera
  fica a mais de 30 cm da parede, com `near` de 0,05.
- **Revisão:** os prédios são "assados" (uma malha por material). Aparecem pra revisão como um bloco só, que é o
  tamanho do prédio mesmo. As paredes da casa e da sala de aula são peças separadas, então a revisão pega braço
  atravessando parede.
- **Coisa nova da história** (placa, bola, buquê, bicho): faça no arquivo do vídeo e ponha num lugar livre da cidade.
  Não mexa em `cidade.ts`, a não ser que o usuário peça lugar novo.

## Fotos
```
COMP=CidadeInteira node scripts/bridge-stills.mjs out/cidade/inteira_ 0,1 1.5    # 0 = vista aérea, 1 = mapa de cima
COMP=CidadeLugares node scripts/bridge-stills.mjs out/cidade/lugar_ 0,1,2,3,4,5,6,7,8,9,10,11 1
```
As câmeras de cada foto (`LUGARES_VISTAS` em `Vista.tsx`) servem de ponto de partida pros planos dos vídeos.

## O elenco (`elenco.ts`)
Personagens secundários fixos: a mesma cara em todos os vídeos. Protagonista é novo em cada história; personagem fixo
novo só quando o usuário mandar.

| id | nome | papel | onde fica | quem é |
|---|---|---|---|---|
| `kadu` | Kadu | antagonista | escola | o valentão da escola: o maior da turma, cabelo espetado, zoa todo mundo e se acha o dono do pátio |
| `lara` | Lara | antagonista | escola | a metida da escola: a mais popular, rabo de cavalo, sempre com o nariz em pé e uma risadinha de deboche |
| `cida` | Dona Cida | antagonista | bairro | a vizinha fofoqueira e rabugenta: vê tudo da janela, reclama de tudo e conta pra rua inteira |
| `bento` | Prefeito Bento | antagonista | prefeitura | o prefeito mandão: cartola, bigode, barriga, faz regras malucas e só pensa na própria estátua |
| `gaspar` | Gaspar | antagonista | lojas | o comerciante espertalhão: chapéu-coco, bigodinho, sorriso de quem vai te enganar no troco |
| `neide` | Professora Neide | cidade | salaDeAula | a professora: óculos, coque, paciente, mas quando bate o pé a sala inteira fica quieta |
| `osvaldo` | Diretor Osvaldo | cidade | escola | o diretor da escola: careca, bigodão, gravata, sério, mas tem coração mole |
| `ze` | Guarda Zé | cidade | praca | o guarda da praça: quepe, apito, leva a lei da cidade muito a sério (mesmo as mais esquisitas) |
| `rita` | Bombeira Rita | cidade | bombeiros | a bombeira: capacete vermelho, a mais corajosa da cidade, chega antes de todo mundo |
| `julia` | Doutora Júlia | cidade | hospital | a médica do hospital: jaleco branco, calma, explica tudo direitinho |
| `jorge` | Seu Jorge | cidade | lojas | o padeiro: chapéu de cozinheiro, barrigudo, ri alto e dá pão de queijo pra criançada |
| `rosa` | Dona Rosa | cidade | lojas | a florista: flor no cabelo, avental verde, sabe o nome de todas as flores (e de todas as fofocas boas) |
| `mae` | Mãe (Clara) | família | casa | a mãe do protagonista: carinhosa, mas quando fala o nome completo dele é encrenca |
| `pai` | Pai (Beto) | família | casa | o pai do protagonista: barba, camisa azul, conta piada ruim e ri sozinho |
| `lurdes` | Vó Lurdes | família | casa | a avó: cabelo branquinho, óculos, sabe todas as histórias antigas da cidade |
| `pipo` | Pipo | amigo | escola | o melhor amigo: boné amarelo, fala sem parar, topa qualquer plano (principalmente os ruins) |
| `bia` | Bia | amigo | escola | a melhor amiga: cachos, a mais esperta da turma, sempre tem uma ideia |
| `teco` | Teco | amigo | escola | o amigo medroso: touca e óculos, se assusta com tudo, mas aparece na hora certa |

```ts
import { pessoa, figurante, rostoFigurante } from "../cidadepronta/elenco";
import { Char } from "../cidadepronta/chars";
const kadu = new Char(pessoa("kadu").look);          // pose padrão: pessoa("kadu").pose, rosto: pessoa("kadu").rosto
const gente = [1, 2, 3, 4].map((n) => new Char(figurante(n)));   // figurantes adultos (cada número = uma pessoa)
const criancas = [5, 6].map((n) => new Char(figurante(n, true))); // figurantes crianças
```
Fotos:
```
COMP=ElencoFichas node scripts/bridge-stills.mjs out/elenco/ficha_ 0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17 1
COMP=ElencoGrupo node scripts/bridge-stills.mjs out/elenco/grupo_ 0,1 1
```
