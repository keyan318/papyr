"""The figures and scenery of the onboarding story, drawn as SVG strings. See build.py."""
import math,random
HAIR,HL='#3B2630','#6A4648'
SK,SKD,SKL='#D79C76','#A9694F','#EDBD94'
T,TD,TL='#2E8587','#1C5B68','#63B7AE'
CR,GOLD,NAVY,INK='#F4F1E8','#EDB63C','#1B2A5E','#0E1735'
def c(x,y,r,f,ex=''): return f'<circle cx="{x:.4g}" cy="{y:.4g}" r="{r:.3g}" fill="{f}"{ex}/>'
def p(d,f='none',s=None,w=0,ex=''):
    return f'<path d="{d}" fill="{f}"'+(f' stroke="{s}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"' if s else '')+f'{ex}/>'
def r(x,y,w,h,f,ex=''): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{f}"{ex}/>'
def g(b,t='',cl=''):
    if t and cl: return g(g(b,'',cl),t)
    return '<g'+(f' transform="{t}"' if t else '')+(f' class="{cl}"' if cl else '')+f'>{b}</g>'
def curl(x,y,rad,seed=0):
    return c(x,y,rad,HAIR)+p(f'M{x-rad*.5:.1f} {y+rad*.1:.1f}A{rad*.5:.1f} {rad*.5:.1f} 0 0 1 {x+rad*.45:.1f} {y-rad*.15:.1f}','none',HL,max(1,rad*.16))
# mood: brow at the nose, brow at the temple, how far the lid opens, where they look (x, y), mouth curve
MOODS={
 'calm':(-11.5,-10.5,1,.5,.2,1.5),
 'focus':(-9.5,-11,.9,1,.6,0),
 'curious':(-14.5,-13.5,1.08,1,-.6,2),
 'kind':(-13,-11,1,.5,.1,4.5),
 'tired':(-11.5,-8.5,.7,.5,.5,-1.5),
 'worried':(-15.5,-9.5,1.05,.6,-.5,-2.5),
 'strained':(-14,-12.5,1.1,1.2,-.2,-2),
 'grim':(-7.5,-12,.84,1.1,.2,-1.2),
}
def eye(x,y,s,mood='calm',wide=1,skin=SK,shut=False,dx=None):
    """The one eye every face uses. Moods move the lid, the gaze and the brow, never its shape.
    s scales it to the head, wide narrows the far eye of a turned head."""
    _,_,op,gx,gy,m=MOODS[mood]
    if dx is not None: gx=dx
    P=lambda u,v: f'{x+u*s*wide:.2f} {y+v*s:.2f}'
    W=7.2
    if shut: return p(f'M{P(-W,1)}Q{P(0,5.5)} {P(W,1)}','none',HAIR,2.3*s)
    low=4.6 if m<3 else 3.2
    top=lambda u: .6-5.5*op*(1-(u/W)**2)
    bot=lambda u: .6+low*(1-(u/W)**2)
    lid=f'M{P(-W,.6)}Q{P(0,.6-11*op)} {P(W,.6)}'
    o=p(lid+f'Q{P(0,.6+2*low)} {P(-W,.6)}Z','#FBF7EC')
    def disc(cx,cy,q,f):
        pts=[]
        for i in range(28):
            t=math.tau*i/28; u=cx+q*math.cos(t)/wide; v=cy+q*math.sin(t)
            u=max(-W,min(W,u)); pts.append(P(u,max(top(u),min(bot(u),v))))
        return p('M'+'L'.join(pts)+'Z',f)
    o+=g(disc(gx,gy,4.1,'#4A2C22')+disc(gx,gy,2.2,'#1C1016')+c(x+(gx*wide+1.4)*s,y+(gy-1.5 if op>.8 else gy-.7)*s,1.2*s,'#FFFFFF'),cl='look')
    o+=p(f'M{P(-W+1.2,1.2)}Q{P(0,.6+2*low)} {P(W-1.2,1.2)}','none',SKD,1.1*s)
    if m>=3: o+=p(f'M{P(-4.5,7)}Q{P(0,8.6)} {P(4.5,7)}','none',SKD,1*s,' opacity=".6"')
    return o+p(lid,'none',HAIR,2.3*s)
def brow(x,y,s,mood,side,wide=1):
    """side is -1 for the eye on our left, 1 for the one on our right"""
    inn,out,*_=MOODS[mood]
    X=lambda u: f'{x+u*s*wide*side:.2f}'
    return p(f'M{X(-7)} {y+inn*s:.2f}Q{X(1)} {y+(min(inn,out)-3)*s:.2f} {X(8)} {y+out*s:.2f}','none',HAIR,3.7*s)
def face(mood,beard=True,cl=''):
    """Both eyes, turned a little to the right, with the brows and mouth that go with them"""
    m=MOODS[mood][5]
    o=g(eye(6.5,-1,1,mood)+eye(25,-1,1,mood,.84),cl='blink')
    if mood in('tired','worried'): o+=p('M2 7Q7 9 12 7.200M21 7.200Q25 9 29 7','none',SKD,1.1,' opacity=".7"')
    o+=brow(6.5,-1,1,mood,-1)+brow(25,-1,1,mood,1,.84)
    my=29 if beard else 27
    o+=p(f'M13 {my-m*.4:.1f}Q19 {my+m:.1f} 25 {my-m*.4:.1f}','none','#E4A58B' if beard else '#9A5440',2.4)
    return g(o,cl=cl)
def bust(mood='calm'):
    o=p('M14 270C16 214 52 196 98 188H142C188 196 224 214 226 270Z',T)
    o+=p('M92 186C96 214 144 214 148 186L158 192C152 232 88 232 82 192Z',CR)
    o+=p('M100 158H140V190C136 208 104 208 100 190Z',SKD)
    # toga sweep over the left shoulder
    o+=p('M150 190C190 198 222 214 226 270H70C112 262 146 236 150 190Z',TL)
    o+=''.join(p(d,'none',T,3) for d in('M164 197C162 236 132 262 104 270','M184 204C184 240 162 262 142 270','M204 218C206 244 192 262 182 270'))
    o+=p('M30 226C34 244 36 256 36 270M52 208C58 232 60 252 60 270','none',TD,3)
    # hair behind, ears
    o+=''.join(curl(120+math.cos(math.radians(a))*52,98-math.sin(math.radians(a))*52,17) for a in range(-22,203,22))
    o+=f'<ellipse cx="72" cy="122" rx="9" ry="14" fill="{SKD}"/><ellipse cx="168" cy="122" rx="9" ry="14" fill="{SKD}"/>'
    # beard
    o+=p('M74 118C72 160 90 194 120 196C150 194 168 160 166 118Z',HAIR)
    for x,y in((78,142),(83,158),(93,173),(106,185),(120,190),(134,185),(147,173),(157,158),(162,142)): o+=curl(x,y,12)
    # face
    o+=p('M78 98C78 66 162 66 162 98C164 124 160 142 148 146C138 140 128 142 120 146C112 142 102 140 92 146C80 142 76 124 78 98Z',SK)
    o+=p('M120 74C150 72 162 82 162 98C164 124 160 142 148 146C142 142 134 141 128 143C140 120 134 96 120 74Z',SKL,ex=' opacity=".55"')
    # fringe
    for x,y,q in((80,84,14),(97,73,15),(116,68,15),(136,71,15),(154,81,14)): o+=curl(x,y,q)
    look={'calm':'calm','glad':'kind','think':'curious','rest':'calm'}.get(mood,'kind')
    shut=mood in('rest','shut')
    # straight at the reader, unless thinking
    gaze=1.2 if mood=='think' else 0
    o+=g(''.join(eye(x,117,1.42,look,shut=shut,dx=gaze) for x in(99,141)),cl='blink')
    o+=brow(99,117,1.42,look,-1)+brow(141,117,1.42,look,1)
    o+=p('M121 108C122 120 126 128 128 133C124 138 116 138 113 134','none',SKD,3.5)
    o+=p('M98 150C104 140 114 141 120 146C126 141 136 140 142 150C134 155 126 153 120 151C114 153 106 155 98 150Z',HAIR)
    m={'calm':'M112 158Q120 161 128 158','glad':'M108 157Q120 170 132 157','think':'M113 160H126','rest':'M113 159Q120 162 127 159','shut':'M108 157Q120 170 132 157'}[mood]
    o+=p(m,'none','#E4A58B',3.5)
    return o
def head(beard=True,lit=SKL,mood='calm',after=None):
    """turned three quarters to the right so both eyes show, origin about the ear"""
    o=p('M-17 4L-14 52H16L14 20Z',SKD)+p('M-20 -20H10V16L-8 18C-16 14 -20 4 -20 -20Z',HAIR)
    o+=f'<ellipse cx="-14" cy="3" rx="6" ry="9" fill="{SKD}"/>'
    if beard: o+=p('M-14 0C-16 26 -2 50 16 51C32 50 38 30 35 2Z',HAIR)
    if beard:
        for x,y,q in((-10,17,7),(-6,29,8),(3,39,8),(15,45,8),(26,39,8),(32,28,6.5),(33.5,17,4.5)): o+=curl(x,y,q)
    o+=p('M-13 -14C-13 -36 35 -38 35 -12C36 2 35 12 31 21C26 17 22 18 18 19C10 16 0 17 -5 23C-12 14 -14 2 -13 -14Z' if beard else 'M-13 -14C-13 -36 35 -38 35 -12C36 6 33 21 27 31C22 38 13 39 7 34C-4 27 -13 10 -13 -14Z',SK)
    o+=p('M20 -30C31 -29 35 -21 35 -12C36 2 35 12 31 21C28 18 25 17.500 22 18C27 8 20 -4 20 -30Z',lit,ex=' opacity=".6"')
    o+=p('M18.500 -3C19.500 3 23 7 23.500 10.500C22 13.500 17.500 13.500 15.500 11.500','none',SKD,2.6)
    if beard:
        o+=p('M9 31C13 27 25 27 29 31C27 36 11 36 9 31Z',HAIR)
        o+=p('M3 25C7 17 14 16.500 18.500 19.500C23 16.500 29 17.500 33 24C28 27.500 22 26.500 18.500 24.500C14 27.500 8 28 3 25Z',HAIR)
    o+=face(mood,beard,'was' if after else '')+(face(after,beard,'now') if after else '')
    for x,y,q in((-20,12,8),(-23,0,10),(-25,-14,11),(-21,-29,12),(-10,-40,13),(5,-45,13),(20,-42,12),(31,-33,10),(35,-22,6),(-13,-22,9),(-3,-29,10),(10,-32,10),(22,-31,9)): o+=curl(x,y,q)
    return o
def column(x,w,h,f,s,l,y0=0):
    o=r(x-8,y0,w+16,12,l)+r(x-4,y0+12,w+8,8,f)+r(x,y0+20,w,h-40,f)
    n=4
    for i in range(n): o+=r(round(x+w*(i+.62)/n-1,1),y0+24,3.5,h-48,s)
    return o+r(x,y0+20,5,h-40,l)+r(x-4,y0+h-20,w+8,8,f)+r(x-8,y0+h-12,w+16,12,l)
def stars(n,seed,ymax=250):
    R=random.Random(seed)
    return g(''.join(c(R.randint(6,384),R.randint(50,ymax),R.choice([.8,1.1,1.6]),CR) for _ in range(n)),cl='tw')
def moon(x,y,q=26): return c(x,y,q*2.3,'#F6E7B0',' opacity=".09"')+c(x,y,q*1.6,'#F6E7B0',' opacity=".13"')+c(x,y,q,'#F8EBC0')+c(x-7,y-5,5,'#E3D199')+c(x+9,y+7,4,'#E3D199')+c(x+5,y-11,2.6,'#E3D199')
def cloud(x,y,s,f,cl='cl'): return g(g(p('M0 20C0 8 14 4 22 8C28 -6 54 -6 60 8C72 2 88 10 86 20Z',f),f'translate({x} {y}) scale({s})'),cl=cl)
def shelves(wall,shelf,seed=3):
    R=random.Random(seed);o=r(0,0,96,420,wall)
    for y in(96,172,248,324):
        o+=r(0,y,96,6,shelf)
        x=4
        while x<84:
            w=R.randint(8,14);h=R.randint(36,58)
            o+=r(x,y-h,w,h,R.choice(['#23405E','#1F5563','#3A3558','#2B4A52']))+r(x,y-h+7,w,2.5,'#7F8A74',' opacity=".5"');x+=w+2
    return o
def scroll(x,y,s=1): return g(f'<rect x="0" y="0" width="62" height="13" rx="6.500" fill="#E9D7A6"/>'+c(6,6.5,6.5,'#C6AC70')+c(6,6.5,2.6,'#8D7442')+r(32,0,4,13,'#A23B27'),f'translate({x} {y}) scale({s})')
def lamp(x,y): return g(c(0,-20,38,GOLD,' opacity=".10"')+c(0,-20,22,GOLD,' opacity=".18"')+p('M0 -32C8 -22 7 -12 0 -11C-7 -12 -7 -22 0 -32Z',GOLD,ex=' class="flame"')+p('M-16 -8H16C16 4 8 8 0 8C-8 8 -16 4 -16 -8Z','#9A5A34')+r(-10,8,20,5,'#7A4326'),f'translate({x} {y})')
def desk(paper=True,wood='#5B4148',top='#8A6660'):
    o=p('M150 428H400V452H138Z',top)+r(138,452,262,12,'#3F2D3B')+r(146,464,254,90,wood)+r(160,478,100,64,'#4A3440')+r(274,478,120,64,'#4A3440')
    if paper: o+=p('M222 431H338L346 447H214Z','#F3E4B8')+p('M232 436H300M230 440.500H318','none','#8C7A56',1.4,' class="ink"')
    return o
def writer(mood='focus',after=None):
    o=p('M164 286C124 292 100 330 92 392C84 446 74 500 70 560H232C238 510 226 450 220 400C216 352 210 316 196 300Z',T)
    o+=p('M164 286C124 292 100 330 92 392C84 446 74 500 70 560H104C106 500 112 430 124 384C134 344 150 312 176 296Z',TD)
    o+=''.join(p(d,'none',TL,3.5) for d in('M190 306C176 342 156 372 146 420C140 460 138 510 138 556','M204 326C198 360 182 392 176 440','M212 380C206 440 204 500 206 556'))
    # far arm steadies the sheet
    o+=p('M204 350C220 392 240 418 262 430','none',SKD,19)
    # near arm
    o+=p('M168 336C166 374 170 398 184 418','none',SK,35)+p('M182 330C184 370 186 392 194 408','none',SKL,7)
    o+=p('M184 422L250 428','none',SK,24)+p('M188 414L250 420','none',SKL,6)
    o+=p('M140 322C150 300 186 296 194 318C196 342 190 356 178 362C162 362 146 352 140 322Z',T)+p('M150 326C160 344 172 352 184 352','none',TL,3.5)
    hand=c(262,426,12,SK)+p('M264 420L276 430','none',SK,8)+p('M262 418L272 424','none',SKL,4)+p('M274 436L294 388','none',GOLD,4)+p('M274 436L271 443','none',INK,3)
    o+=g(hand,cl='pen')
    o+=g(g(head(mood=mood,after=after),'translate(184 252) rotate(11)'),cl='nod')
    return o
def room(sky,sky2,wall,colf,cols,coll,night=True,shelf=True):
    o=r(0,0,390,560,sky)+r(0,300,390,260,sky2)
    return o
def walker(cloak=(T,TD,TL),beard=True,moving=True,holds=True,mood='calm'):
    f,d,l=cloak
    def leg(cl): return g(p('M0 0L2 52','none',SK,13)+p('M-5 57H16','none','#7A4326',7),cl=cl if moving else '')
    legs='<ellipse cx="2" cy="238" rx="46" ry="6" fill="#1B1526" opacity=".28"/>'+g(leg('legb'),'translate(-6 176)')+g(leg('lega'),'translate(8 176)')
    o=p('M-24 46C-38 80 -40 140 -42 196C-20 206 22 206 38 194C36 140 30 84 20 46Z',f)
    o+=p('M-24 46C-38 80 -40 140 -42 196C-34 200 -26 201 -18 202C-20 150 -18 90 -6 46Z',d)
    o+=''.join(p(x,'none',l,3) for x in('M12 52C2 90 -4 140 -4 200','M20 70C16 110 16 150 18 198'))
    o+=p('M-6 62C-4 92 4 108 26 112','none',SK,14)+p('M-22 52C-16 40 10 40 14 56C14 78 4 92 -8 92C-20 86 -24 70 -22 52Z',f)
    if holds: o+=g(scroll(0,0,.6),'translate(20 104) rotate(-14)')
    return legs+g(o+g(head(beard,mood=mood),'translate(0 14) scale(.82)'),cl='bob' if moving else '')
def back(cloak=(T,TD,TL)):
    f,d,l=cloak
    o=p('M-19 -4H19V40H-19Z',SKD)+p('M-96 250C-98 120 -80 48 -26 30C-10 40 10 40 26 30C80 48 98 120 96 250Z',f)
    o+=p('M26 30C80 48 98 120 96 250H30C52 170 46 90 26 30Z',l)+''.join(p(x,'none',d,4) for x in('M-24 36C-50 90 -60 170 -60 250','M-4 42C-22 100 -28 180 -26 250','M18 38C14 100 8 180 6 250'))
    for x,y,q in((-30,-24,15),(-32,-44,16),(-22,-62,17),(0,-70,18),(22,-62,17),(32,-44,16),(30,-24,15),(-14,-14,16),(14,-14,16),(0,-34,24),(-12,-46,16),(13,-46,16),(0,-14,13)): o+=curl(x,y,q)
    return o
