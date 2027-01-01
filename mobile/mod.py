# Monta a versao mobile do mod: troca os textos de teclado e cria o icone
import shutil,sys,glob
import xml.etree.ElementTree as ET
from PIL import Image,ImageDraw,ImageFont
src,dst,lib,icone=sys.argv[1:5]
shutil.rmtree(dst,ignore_errors=True); shutil.copytree(src,dst)
im=dst+'/images/'; bold=dst+'/fonts/sharex.ttf'; fina=lib+'/openfl/9,4,1/assets/fonts/NotoSans-Regular.ttf'
def acha(font,txt,larg): # tamanho que da a mesma largura do texto original
    return max((s for s in range(8,90) if ImageFont.truetype(font,s).getlength(txt)<=larg),default=8)
def aviso(f,antes,x0,x1,base,novo):
    i=Image.open(im+f).convert('RGBA'); w,h=i.size
    fo=ImageFont.truetype(bold,acha(bold,antes,x1-x0+6))
    nw=int(x0+fo.getlength(novo)+w-x1); r=30
    o=Image.new('RGBA',(nw,h)); o.paste(i.crop((0,0,x0-4,h)),(0,0))
    o.paste(i.crop((x0-6,0,x0-5,h)).resize((nw-r-x0+4,h)),(x0-4,0))
    fim=i.crop((0,0,r,h)).transpose(Image.Transpose.FLIP_LEFT_RIGHT) # canto direito = o esquerdo espelhado
    fundo=i.getpixel((x0-6,h//2)); px=fim.load()
    for y in range(14,h-14):
        for x in range(r-3): px[x,y]=fundo
    o.paste(fim,(nw-r,0))
    m=Image.new('L',o.size); ImageDraw.Draw(m).text((x0-2,base),novo,255,fo,anchor='ls')
    g=Image.new('RGBA',o.size); d=ImageDraw.Draw(g)
    for y in range(h): v=int(238-max(0,min(1,(y-30)/50))*20); d.line((0,y,nw,y),(v,v,v,255))
    o.paste(g,(0,0),m); o.save(im+f)
aviso('avisoExcluir.png','Espaço: Excluir',112,433,73,'Embaixo: Excluir')
aviso('avisoPrint.png','Aperte Espaço',108,419,67,'Toque Embaixo')
def troca(f,caixa,fundo,itens):
    i=Image.open(im+f).convert('RGBA'); d=ImageDraw.Draw(i); d.rectangle(caixa,fundo)
    for x,y,fo,tam,cor,t,anc in itens: d.text((x,y),t,cor,ImageFont.truetype(fo,tam),anchor=anc)
    i.save(im+f)
B=(255,255,255)
troca('morte/telaAzul.png',(115,650,480,678),(0,120,215),[(125,672,fina,17,B,'TOQUE  Reiniciar o PC',"ls"),(350,672,fina,17,B,'VOLTAR  Desistir',"ls")])
for f in ('telaFinal.png','telaFinalExcluir.png'):
    i=Image.open(im+f).convert('RGBA')
    troca(f,(900,600,1055,626),i.getpixel((895,612)),[(1050,620,bold,19,(205,205,212),'TOQUE  Continuar','rs')])
# "Press Enter to Begin" do titulo: mesma cor e transparencia de cada quadro
i=Image.open(im+'titleEnter.png').convert('RGBA'); o=Image.new('RGBA',i.size)
fo=ImageFont.truetype(bold,acha(bold,'Press Enter to Begin',442))
for t in ET.parse(im+'titleEnter.xml').getroot():
    x,y,w,h=(int(t.get(k)) for k in ('x','y','width','height'))
    cor=max(i.crop((x,y,x+w,y+h)).getcolors(w*h),key=lambda c:(c[1][3],max(c[1][:3]),c[0]))[1]
    q=Image.new('RGBA',(w,h)); ImageDraw.Draw(q).text((12,66),'Touch to Begin',cor[:3]+(255,),fo,anchor='ls',stroke_width=4,stroke_fill=(0,0,0,255))
    q.putalpha(q.getchannel('A').point(lambda a:a*cor[3]//255)); o.paste(q,(x,y))
o.save(im+'titleEnter.png')
for f in glob.glob(dst+'/data/*/morte.lua'):
    s=open(f,encoding='utf-8',newline='').read(); a="if keyboardJustPressed('ENTER') then"
    assert s.count(a)==1
    # quem morreu batendo na tela nao pula a tela azul sem querer
    open(f,'w',encoding='utf-8',newline='').write(s.replace(a,"if tempo > tempoTravado + 0.6 and keyboardJustPressed('ENTER') then"))
# icone: logo do proprio mod em cima do fundo do titulo
l=Image.open(im+'logoBumpin.png').convert('RGBA').crop((0,0,622,492)); l=l.crop(l.getbbox())
b=Image.open(im+'tituloFundo.png').convert('RGB').crop((280,0,1000,720)).resize((512,512))
l=l.resize((470,round(470*l.height/l.width))); b.paste(l,(21,(512-l.height)//2),l); b.save(icone)
