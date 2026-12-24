"""Draws the story and writes it into the app:
    python3 scripts/onboarding/build.py
"""
import json, os
from art import *

def penhand():
    w=writer(); a=w.index('<g class="pen">'); return w[a:w.index('</g>',a)+4]
def night_room(withman=True,moonx=292,moony=120,mood='calm'):
    o=r(0,0,390,560,'#14264A')
    o+=stars(34,4)+moon(moonx,moony)+cloud(210,222,1.1,'#223A62')+cloud(300,258,.9,'#2B4772','cl2')
    o+=p('M96 380C150 330 200 352 250 330C300 312 350 336 390 322V440H96Z','#1A3354')
    o+=shelves('#0F2038','#2A3B58')+column(100,34,420,'#4C7583','#335766','#6F9AA3')+column(346,34,420,'#4C7583','#335766','#6F9AA3')
    o+=r(0,400,390,160,'#101F3B')
    if withman: o+=writer(mood)
    o+=desk()+scroll(318,416,.9)+scroll(326,405,.8)
    if withman: o+=penhand()
    return o
def cols(n,step,w,h,cl,f,s,l): return g(''.join(column(i*step,w,h,f,s,l) for i in range(n)),cl=cl)
SC={}
def line(y,t,d,s=22): return f'<text x="62" y="{y}" class="say" style="animation-delay:{d}s" font-size="{s}">{t}</text>'
argue=(line(168,'This is in my way.',.6)+r(60,159,186,3,'#A23B27',' class="strike"')+line(214,'Is it? Or is this',2.4)+line(243,'the work itself?',2.6)
 +line(290,'What blocks the path',4.2)+line(319,'can become the path.',4.4)+line(362,'Adapted from Meditations, 5.20',5.2,14))
SC[0]=night_room(moonx=284,moony=176)
# 1 boy in Rome
SC[1]=(r(0,0,390,560,'#F2C98A')+c(310,150,34,'#FBE9B8')+cloud(40,120,1,'#F8DDAA')+cloud(210,210,.8,'#F8DDAA','cl2')
 +p('M0 400C60 340 130 352 190 330C260 306 330 340 390 318V460H0Z','#D79A68')
 +p('M236 330V292H252V278C270 262 300 262 316 278V292H332V330Z','#C28255')
 +column(20,46,420,'#EBDCC0','#CDB48D','#FBF2DF')+column(112,40,420,'#EBDCC0','#CDB48D','#FBF2DF')+r(0,0,176,34,'#DEC79F')
 +r(0,420,390,140,'#A86B4B')+r(0,420,390,8,'#C4875F')
 +g(walker(('#8A6A55','#6A4D3D','#A98870'),False,False,mood='curious'),'translate(246 306) scale(.56)')
 +''.join(g(p('M0 0Q8 -8 14 0Q20 -8 28 0','none','#8A5A40',2.5),f'translate({x} {y})','bird') for x,y in((210,110),(248,90),(270,130))))
# 3 dawn: he walks the palace terrace as the sun comes up
SC[3]=(r(0,0,390,560,'#F0A97A')+r(0,0,390,170,'#D98A7C',' opacity=".55"')+g(c(230,290,120,'#F9D79A',' opacity=".35"')+c(230,290,76,'#FBE6B4'),cl='sun')
 +p('M0 380C70 330 140 356 200 340C270 322 330 350 390 330V470H0Z','#8D5F72')+p('M0 410C80 380 160 396 230 384C290 374 340 390 390 380V470H0Z','#6B4964')
 +cols(8,195,40,440,'par2','#A77479','#87595F','#D29A8B')+r(0,436,390,124,'#4A3350')+r(0,436,390,8,'#7A5268')
 +g(walker(mood='tired'),'translate(150 226)'))
# 4 morning desk
SC[4]=(r(0,0,390,560,'#BFD6D3')+c(292,130,40,'#FBEFC8')+cloud(200,190,1.1,'#DDE9E4')+cloud(290,90,.8,'#DDE9E4','cl2')
 +p('M96 380C150 330 200 352 250 330C300 312 350 336 390 322V440H96Z','#8FB3AB')
 +shelves('#8C6A5A','#B58F76',8)+column(100,34,420,'#EFE6D2','#D1C2A3','#FCF7EA')+column(346,34,420,'#EFE6D2','#D1C2A3','#FCF7EA')+r(0,400,390,160,'#7A5A4E')
 +writer('focus')+desk(wood='#8A5B48',top='#B98567')+penhand())
# 5 forum
pap=''.join(g(g(p('M0 0H34V44H0Z','#F6EAC6')+p('M6 10H28M6 18H28M6 26H20','none','#A08D62',2)+c(27,37,4,'#A23B27'),f'rotate({a})'),f'translate({x} {y})',f'fly f{i}') for i,(x,y,a) in enumerate(((330,120,12),(290,220,-14),(340,300,8),(250,90,-8),(310,380,16))))
SC[5]=(r(0,0,390,560,'#9CC3D0')+cloud(60,90,1.2,'#C6DEE3')+cloud(240,140,1,'#C6DEE3','cl2')+p('M0 330H60V250H140V300H230V230H330V310H390V450H0Z','#C9A98B')
 +r(0,0,390,46,'#D8C7A6')+cols(8,130,30,440,'par','#EFE4CB','#D0BE9A','#FBF5E6')+r(0,440,390,120,'#B08F73')+r(0,440,390,8,'#CDAE90')
 +g(walker(mood='strained'),'translate(140 226)')+pap)
# 6 Danube
snow=''.join(c((i*53)%390,(i*37)%60-70,1.6+(i%3)*.8,CR,f' class="snow" style="animation-delay:-{(i*.73)%9:.2f}s;animation-duration:{7+i%5}s"') for i in range(34))
def tent(x,y,s,f,d): return g(p('M0 0L58 -78L116 0Z',f)+p('M58 -78L78 0H46Z',d)+p('M58 -78V-92','none',d,4),f'translate({x} {y}) scale({s})')
SC[6]=(r(0,0,390,560,'#4B5F78')+r(0,0,390,150,'#3B4C66',' opacity=".7"')+p('M0 300L70 210L120 262L190 180L262 268L320 214L390 290V400H0Z','#6B7F96')+p('M190 180L214 210L196 204L178 214L166 208Z','#DCE5EA')+p('M70 210L88 232L72 228L56 236Z','#DCE5EA')
 +p('M0 340C90 326 280 330 390 344V404H0Z','#2F4A66')+''.join(p(f'M{x} {y}h{w}','none','#7F9DB2',2.5,' class="cl"') for x,y,w in((20,356,60),(130,366,80),(260,354,50),(200,384,70),(60,388,40)))
 +p('M0 400C100 384 280 388 390 402V560H0Z','#B9C6CF')+g(''.join(tent(k*390+10,424,1.1,'#8E5A4B','#5E3A38')+tent(k*390+230,426,1.2,'#8E5A4B','#5E3A38')+p(f'M{k*390+186} 440V300','none','#4A3440',6)+r(k*390+170,304,34,44,'#A23B27')+c(k*390+187,292,10,GOLD) for k in range(3)),cl='camp')
 +g(walker(('#9A3A2C','#6E2826','#C2604A'),mood='grim'),'translate(170 228)')+snow)
# 7 full mind
words=''.join(f'<text x="{x}" y="{y}" fill="{CR}" font-family="Marcellus, serif" font-size="{s}" class="word" style="animation-delay:{d}s">{t}</text>' for t,x,y,s,d in(('the war',38,96,20,.6),('my children',232,82,19,1.1),('the verdict',22,186,17,1.6),('tomorrow',262,250,18,2.1),('was I unjust?',60,254,16,2.6)))
SC[7]=(r(0,0,390,560,'#101D3F')+g(g(head(mood='worried'),'translate(150 400) scale(1.75) rotate(-4)'),cl='nod')+p('M96 480C40 490 0 520 -10 570H260C250 520 210 486 178 482Z',T)+p('M96 480C40 490 0 520 -10 570H40C50 530 70 500 110 486Z',TD)+words)
# 8 untangle
SC[8]=(r(0,0,390,560,'#14264A')+stars(20,5,200)+shelves('#0F2038','#2A3B58')+r(0,400,390,160,'#101F3B')
 +p('M222 74H376V336C346 344 250 328 222 336Z','#F0DFAF')+r(214,64,170,14,'#C6AC70',' rx="7"')
 +writer('worried','kind')+desk()+penhand())
# 9 argue on the page
SC[9]=r(0,0,390,560,'#14264A')+stars(24,6,300)+r(0,452,390,108,'#101F3B')+p('M40 120H350V430C300 440 90 420 40 430Z','#F0DFAF')+r(30,108,330,16,'#C6AC70',' rx="8"')+r(30,424,330,16,'#C6AC70',' rx="8"')+argue
# 10 empty desk
SC[10]=night_room(False)+lamp(196,420)

# 2 his teacher, Junius Rusticus, handing over a book from his own library
def grey(b): return b.replace(HAIR,'#A9AEBC').replace(HL,'#D3D7E0')
SC[2]=(r(0,0,390,560,'#E9C9A0')+r(96,60,250,300,'#F6E6C4')+c(250,130,30,'#FFF6DA')+p('M96 300C150 262 220 282 280 258C310 246 330 252 346 248V360H96Z','#C9B083')
 +shelves('#8C6A5A','#B58F76',8)+column(100,34,420,'#EFE6D2','#D1C2A3','#FCF7EA')+column(338,34,420,'#EFE6D2','#D1C2A3','#FCF7EA')
 +r(0,436,390,124,'#8A5F4C')+r(0,436,390,8,'#A87860')
 +g(g(walker(beard=False,moving=False,holds=False,mood='curious'),'scale(-.92 .92)'),'translate(268 246)')
 +g(grey(walker(('#7C4A5E','#59324A','#A0708A'),True,False,False,'kind')),'translate(130 226)')
 +g(scroll(0,0,.72),'translate(158 324)','give'))
# 11 your turn: Marcus with books by teachers of your own
def book(x,h,f,t,d): return g(r(0,-h,h*.69,h,f,' rx="2"')+r(0,-h,5,h,'#000',' opacity=".22"')+r(h*.16,-h*.82,h*.4,3,t)+r(h*.16,-h*.74,h*.28,3,t),f'translate({x} 446)',f'rise d{d}')
SC[11]=(r(0,0,390,560,NAVY)+stars(26,2,210)+c(195,270,170,'#2A3F7D',' opacity=".5"')+g(bust('glad'),'translate(75 136)')
 +r(0,404,390,156,'#101F3B')+r(0,446,390,10,'#8A6660')+r(0,456,390,8,'#3F2D3B')
 +book(24,104,'#1C2370','#E2B850',1)+book(108,92,'#F1F1ED','#1B2A5E',2)+book(186,112,'#7E2A4B','#F4F1E8',3)+book(276,96,'#EDB02E','#1E2A56',4))

# 12 to 16: what Papyr is for. Open pages, a gratitude journal, and the reader's own shelf.
PAGE,EDGE,DARK='#F7EFD9','#DCCBA0','#2B2235'
def hand(x,y,t,s=22,d=.6,f=DARK,anchor='start'): return f'<text x="{x}" y="{y}" class="hand" text-anchor="{anchor}" style="animation-delay:{d}s;fill:{f}" font-size="{s}">{t}</text>'
def printed(x,y,t,s=15,anchor='start'): return f'<text x="{x}" y="{y}" class="print" text-anchor="{anchor}" font-size="{s}">{t}</text>'
def table(top='#8A6660',front='#4A3440'): return r(0,452,390,10,top)+r(0,462,390,98,front)
def spread(cloth):
    """An open book, seen from above."""
    return (r(16,146,358,284,cloth,' rx="8"')+r(23,150,344,274,EDGE,' rx="5"')+r(25,150,340,270,PAGE,' rx="4"')
     +p('M195 150V420','none','#CDBB8E',2)+r(181,150,14,270,'#CDBB8E',' opacity=".28"')+r(195,150,9,270,'#CDBB8E',' opacity=".18"'))
def photo(x,y,w,h,inside,a): return g(g(r(-w/2,-h/2,w,h,'#FFFDF6',' rx="2"')+inside+r(-17,-h/2-7,34,13,GOLD,' opacity=".7"'),'','rise d1'),f'translate({x} {y}) rotate({a})')
sea=(r(-58,-60,116,96,'#F0A97A')+c(14,-10,17,'#FBE6B4')+r(-58,-6,116,42,'#2E8587')+p('M-6 4H34M2 13H26','none','#FBE6B4',2.5)+p('M-58 36V22C-30 14 20 24 58 18V36Z','#E9C9A0')
 +c(-24,-6,6,HAIR)+p('M-32 27C-33 8 -30 1 -24 1C-18 1 -15 8 -16 27Z','#7E2A4B')+c(-8,2,4.6,HAIR)+p('M-14 28C-15 13 -13 8 -8 8C-3 8 -1 13 -2 28Z',GOLD))
cake=(r(-50,-40,100,66,'#3A3558')+r(-26,-2,52,20,'#F1D9C0')+r(-26,-2,52,7,'#A23B27')+''.join(r(x,-15,3,13,CR)+c(x+1.5,-19,3.4,GOLD) for x in(-16,-2,12))
 +c(0,-6,15,'#0E1735',' opacity=".62"')+p('M-4 -13L8 -6L-4 1Z',CR))
SC[12]=(r(0,0,390,560,'#3B2A4E')+c(195,280,230,'#54406A',' opacity=".6"')+spread('#2E8587')
 +photo(103,240,132,136,sea,-4)+hand(103,338,'Mia’s first sea',24,1.1,anchor='middle')+hand(44,378,'She laughed at every',18,1.4)+hand(44,400,'single wave.',18,1.5)
 +hand(216,190,'Dad turned 60',25,1.7)+photo(281,268,114,88,cake,3)+hand(216,350,'He pretended not to',19,2.1)+hand(216,372,'cry. We all saw.',19,2.2)+hand(216,400,'14 August',17,2.5,'#8A5A1E'))
# The cover itself, a real painting, is set on this table by story-dom.tsx.
SC[13]=r(0,0,390,560,'#5A2A3E')+c(195,270,220,'#74384F',' opacity=".6"')+table('#A8705F','#43202F')+'<ellipse cx="200" cy="453" rx="136" ry="6" fill="#1B1526" opacity=".35"/>'
def tick(x,y,d): return p(f'M{x} {y}l5 6l10 -13','none','#2E8587',3.4,f' class="say" style="animation-delay:{d}s"')
SC[14]=(r(0,0,390,560,'#12363F')+c(195,280,220,'#1D4B55',' opacity=".7"')+r(56,122,284,322,'#7E2A4B',' rx="8"')+r(64,126,270,312,EDGE,' rx="5"')+r(64,126,266,308,PAGE,' rx="4"')+r(64,126,12,308,'#CDBB8E',' opacity=".35"')
 +p('M292 122H314V196L303 184L292 196Z',GOLD)+printed(94,170,'What this year taught me',14)+p('M94 182H270','none','#CDBB8E',1.5)
 +tick(96,216,.8)+hand(124,220,'Rest before I’m tired.',25,.6)+tick(96,264,1.6)+hand(124,268,'Ask for help sooner.',25,1.4)
 +tick(96,312,2.4)+hand(124,316,'Say the kind thing',25,2.2)+hand(124,342,'out loud.',25,2.4)+hand(124,398,'Read this again in June.',21,3.2,'#A23B27'))
SC[15]=(r(0,0,390,560,NAVY)+stars(20,9,130)+c(195,270,210,'#2A3F7D',' opacity=".5"')+table()
 +g(book(0,128,'#7E2A4B','#F4F1E8',1),'translate(8 6)')+g(book(0,120,'#EDB02E','#1E2A56',2),'translate(300 6)')
 +r(72,126,246,318,'#1F5563',' rx="8"')+r(80,130,232,308,EDGE,' rx="5"')+r(80,130,228,304,PAGE,' rx="4"')+r(80,130,11,304,'#CDBB8E',' opacity=".35"')
 +printed(106,170,'Which worry from last',15.5)+printed(106,192,'month never happened?',15.5)+hand(106,226,'The meeting. I lost two',22,1)+hand(106,250,'nights of sleep over it.',22,1.3)
 +p('M106 276H284','none','#DCCBA0',1.5)+printed(106,308,'What was enough',15.5)+printed(106,330,'about today?',15.5)+hand(106,364,'Soup. Rain on the',22,2.2)+hand(106,388,'window. You calling.',22,2.5))
def spine(x,w,h,f,t): return r(x,262-h,w,h,f,' rx="2"')+r(x,262-h+12,w,3,t)+r(x,262-22,w,3,t)
leaf='M98.4 102Q92.2 57 84.5 12Q100 -1 115.5 12Q107.8 57 101.6 102Z'
stem=g(''.join(p(leaf,GOLD,ex=f' transform="rotate({a} 100 112)"') for a in(-72,-48,-24,0,24,48,72))+p('M95.5 112h9l2 84h-13z',GOLD),'translate(-37 -52) scale(.37)')
SC[16]=(r(0,0,390,560,'#14264A')+stars(26,11,230)+moon(316,150,22)+r(0,262,390,9,'#8A6660')+r(0,271,390,6,'#3F2D3B')
 +spine(30,24,96,'#7E2A4B',GOLD)+spine(56,30,112,'#2E8587',CR)+spine(88,20,90,'#EDB02E',NAVY)+spine(110,28,104,'#F1F1ED','#1B2A5E')+spine(140,24,116,'#A23B27',GOLD)+spine(166,32,98,'#3A3558','#E2B850')
 +table()+lamp(326,444)+g(r(118,296,116,156,'#0E1735',' rx="3"')+r(122,292,112,156,'#2B3F86',' rx="3"')+r(122,292,8,156,'#0E1735',' opacity=".35"')+g(stem,'translate(182 366)')+p('M206 448H220V474L213 466L206 474Z','#A23B27'),cl='rise d1'))

SRC=os.path.join(os.path.dirname(__file__),'../../src/components/onboarding')
HEAD='// Generated by scripts/onboarding/build.py. Edit the drawing there, not here.\n'
svg=lambda m: '<svg viewBox="0 0 240 270" xmlns="http://www.w3.org/2000/svg">'+bust(m)+'</svg>'
q=lambda s: json.dumps(s,ensure_ascii=False)
with open(os.path.join(SRC,'scenes.ts'),'w') as f:
    f.write(HEAD+'/** One drawing per scene, 390 by 560, in story order. */\nexport const SCENES: string[] = [\n'+''.join(f'  {q(SC[i])},\n' for i in range(len(SC)))+'];\n')
with open(os.path.join(SRC,'marcus.ts'),'w') as f:
    f.write(HEAD+'/** Marcus from the front. `shut` is `glad` mid-blink. */\nexport const MARCUS = {\n'+''.join(f"  {m}: {q(svg(m))},\n" for m in('calm','glad','think','shut'))+'};\n')
