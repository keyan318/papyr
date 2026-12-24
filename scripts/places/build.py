"""Draws the places you can write in, and writes them into the app:
    python3 scripts/places/build.py

Each place is 390 by 844, a stack of layers that move by themselves (see places.css). What matters sits
between y=90 and y=310: below that the journal lies on top. The stills in assets/places are photographed
from the same drawings with Chrome.
"""
import json, math, os, random, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..')
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(HERE, '..', 'onboarding'))
from art import c, p, r, g, column, walker, lamp, scroll

W, H = 390, 844
def sky(id, *stops, y=0, h=H, x=-40, w=470):
    s = ''.join(f'<stop offset="{o}" stop-color="{f}"/>' for o, f in stops)
    return f'<linearGradient id="{id}" x1="0" y1="0" x2="0" y2="1">{s}</linearGradient>' + r(x, y, w, h, f'url(#{id})')
def glow(id, x, y, q, f, o=.8):
    return f'<radialGradient id="{id}"><stop offset="0" stop-color="{f}" stop-opacity="{o}"/><stop offset="1" stop-color="{f}" stop-opacity="0"/></radialGradient>' + c(x, y, q, f'url(#{id})')
def el(x, y, rx, ry, f, ex=''): return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{f}"{ex}/>'
def puff(x, y, s, f): return g(p('M0 22C-2 10 12 5 21 9C27 -7 53 -8 60 7C72 1 90 9 87 22Z', f), f'translate({x} {y}) scale({s})')
def ridge(y, amp, seed, f, step=26, base=H, x0=-40, x1=430):
    """A line of hills or peaks, filled down to base"""
    R = random.Random(seed); d = f'M{x0} {base}V{y}'; x = x0
    while x < x1:
        x += step; d += f'Q{x-step/2:.0f} {y+R.uniform(-amp,amp):.0f} {x} {y+R.uniform(-amp,amp)*.5:.0f}'
    return p(d + f'V{base}Z', f)
def pine(x, y, s, f, snow=None):
    o = r(-3, -8, 6, 10, '#2A2330')
    for i in range(4):
        w, t = 30 - i * 6, -8 - i * 17
        o += p(f'M{-w} {t}Q0 {t+7} {w} {t}L0 {t-32}Z', f)
        if snow: o += p(f'M{-w*.5:.0f} {t-14}Q{-w*.2:.0f} {t-9} 0 {t-13}Q{w*.25:.0f} {t-8} {w*.5:.0f} {t-14}L0 {t-32}Z', snow)
    return g(o, f'translate({x} {y}) scale({s})')
def cypress(x, y, h, f, l): return p(f'M{x} {y}C{x-h*.17:.1f} {y-h*.2:.1f} {x-h*.1:.1f} {y-h*.7:.1f} {x} {y-h}C{x+h*.1:.1f} {y-h*.7:.1f} {x+h*.17:.1f} {y-h*.2:.1f} {x} {y}Z', f) + p(f'M{x+1} {y-h*.9:.1f}C{x+h*.07:.1f} {y-h*.6:.1f} {x+h*.1:.1f} {y-h*.3:.1f} {x+3} {y-4}Z', l)
def frond(x, y, a, s, f, l, n=11):
    """A palm or fern leaf, growing to the right before it is turned by a"""
    o = p('M0 0Q60 -26 128 14', 'none', l, 2.5)
    for i in range(n):
        t = (i + 1) / (n + .5); px = 2*(1-t)*t*60 + t*t*128; py = 2*(1-t)*t*-26 + t*t*14; q = 34 * math.sin(math.pi * min(1, t * .8 + .18)) + 6
        o += p(f'M{px-5:.0f} {py:.0f}Q{px+q*.3:.0f} {py-q*.75:.0f} {px+q*.95:.0f} {py-q*.6:.0f}Q{px+q*.4:.0f} {py-q*.25:.0f} {px+4:.0f} {py:.0f}Z', l if i % 3 == 0 else f)
        o += p(f'M{px-5:.0f} {py:.0f}Q{px+q*.1:.0f} {py+q*.8:.0f} {px+q*.6:.0f} {py+q:.0f}Q{px+q*.4:.0f} {py+q*.35:.0f} {px+4:.0f} {py:.0f}Z', f)
    return g(o, f'translate({x} {y}) rotate({a}) scale({s})')
def bird(x, y, s, f): return g(p('M0 0Q7 -8 13 0Q19 -8 26 0', 'none', f, 2.4), f'translate({x} {y}) scale({s})')
def stone(x, y, rx, ry, f, l): return el(x, y, rx, ry, f) + p(f'M{x-rx*.7:.0f} {y-ry*.35:.0f}Q{x-rx*.1:.0f} {y-ry*1.05:.0f} {x+rx*.6:.0f} {y-ry*.45:.0f}', 'none', l, max(2, ry * .16))

def beach():
    base = sky('bs', (0, '#7CC7DA'), (.6, '#BFE6E4'), (1, '#FBE9C6'), h=212) + glow('bg', 292, 146, 96, '#FFF3C4') + c(292, 146, 27, '#FFF6D8')
    base += p('M-40 206C-4 176 34 164 66 176C92 162 124 176 156 206Z', '#6FA8A5') + p('M-40 206C0 188 44 184 92 206Z', '#4E8E8B')
    base += sky('bw', (0, '#3FA3B5'), (.55, '#53BFC2'), (1, '#9BDDCF'), y=204, h=110)
    R = random.Random(5)
    for _ in range(26):
        y = R.randint(210, 262); w = (y - 200) * R.uniform(.25, .6) + 6
        base += p(f'M{R.randint(-10, 380)} {y}h{w:.0f}', 'none', '#D5F3EA' if R.random() < .5 else '#2F8FA5', 1.6, ' opacity=".7"')
    for i in range(8): base += p(f'M{292-24+i*2+R.randint(-6,6)} {211+i*6}h{40-i*3}', 'none', '#FFF6D8', 2, ' opacity=".8"')
    sand = sky('bd', (0, '#E9CF9C'), (.12, '#F3DDB0'), (1, '#EFD6A4'), y=292, h=560)
    shells = ''.join(c(R.randint(0, 390), R.randint(330, 740), R.choice([1, 1.5, 2]), R.choice(['#D9B984', '#FBEBCB'])) for _ in range(110))
    shells += ''.join(p(f'M{x} {y}q{w/4} -7 {w/2} 0t{w/2} 0', 'none', '#DFC290', 3) for x, y, w in ((30, 390, 90), (210, 436, 130), (60, 520, 120), (240, 600, 110), (20, 690, 120)))
    # a starfish, a scallop, and a line of footprints coming up from the water
    star = 'M' + 'L'.join(f'{math.sin(i*math.pi/5)*(22 if i%2==0 else 9):.1f} {-math.cos(i*math.pi/5)*(22 if i%2==0 else 9):.1f}' for i in range(10)) + 'Z'
    shells += g(p(star, '#E07A55', '#E07A55', 6) + ''.join(c(math.sin(i*math.tau/5)*q, -math.cos(i*math.tau/5)*q, 1.6, '#F6B48E') for i in range(5) for q in (6, 12, 18)), 'translate(322 688) rotate(14)')
    shells += g(p('M0 16C-26 8 -24 -18 0 -20C24 -18 26 8 0 16Z', '#F7C9BC') + ''.join(p(f'M0 14L{x} {y}', 'none', '#DE9C8E', 1.8) for x, y in ((-17, -6), (-9, -15), (0, -18), (9, -15), (17, -6))), 'translate(66 632) rotate(-18)')
    shells += ''.join(g(el(0, 0, 5, 9, '#DDBE88') + el(1, -13, 3.6, 3, '#DDBE88'), f'translate({150+i*21+(9 if i%2 else -5)} {372+i*36}) rotate({24 if i%2 else 10}) scale({.62+i*.06:.2f})') for i in range(8))
    boat = p('M0 0H44L36 12H9Z', '#7A3F35') + p('M21 -3V-46L46 -5Z', '#FFFDF4') + p('M18 -3V-38L-2 -5Z', '#F1D9B2') + p('M20 0V-50', 'none', '#5A3230', 2) + p('M-6 15H50', 'none', '#D5F3EA', 2.4)
    def wave(y, f, foam, amp, seed):
        R = random.Random(seed); d = ''; x = -60
        while x < 450: d += f'q15 {amp*R.uniform(.5,1.2):.1f} 30 0t30 0'; x += 60
        # Clear at the back, so it runs out of the sea rather than sitting on it.
        return f'<linearGradient id="bt{seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{f}" stop-opacity="0"/><stop offset=".6" stop-color="{f}"/></linearGradient>' + p(f'M-60 {y-52}V{y}{d}V{y-52}Z', f'url(#bt{seed})') + p(f'M-60 {y}{d}', 'none', foam, 6)
    palm = frond(-34, 92, 8, 1.35, '#2F7E58', '#4FA36C') + frond(-30, 88, 40, 1.15, '#23684B', '#3E9062') + frond(-34, 80, -20, 1.1, '#2B7552', '#4A9C69')
    return [('', base), ('pl-drift', puff(36, 96, .95, '#F2FBF7') + puff(196, 78, .7, '#E4F5F1')), ('pl-bob', g(boat, 'translate(158 200) scale(.82)')),
            ('', sand), ('pl-tide', wave(306, '#9BDDCF', '#FFFFFF', 12, 2)), ('pl-tide pl-late', wave(292, '#74CDC6', '#E9FBF4', 10, 7)),
            ('', shells), ('pl-glide', bird(84, 128, .8, '#3A6E7C') + bird(112, 116, .6, '#3A6E7C')), ('pl-sway', palm)]

def waterfall():
    base = sky('ws', (0, '#D8EFD9'), (1, '#A9D8C4'), h=330) + glow('wg', 195, 96, 170, '#FFFBE0', .9)
    base += ridge(128, 26, 3, '#97C9B2', base=330) + ridge(156, 22, 8, '#74B09A', base=340)
    # the cliffs, stepping in toward the falls
    for d, f in (('M-40 84C10 76 44 96 74 90C104 86 118 112 142 116L150 330H-40Z', '#3F7267'), ('M430 70C384 74 350 88 320 86C292 88 270 108 246 116L238 330H430Z', '#3F7267'),
                 ('M-40 138C0 126 28 150 58 146C84 146 96 176 112 184L128 340H-40Z', '#2C5A54'), ('M430 126C398 128 370 146 338 146C314 148 292 172 276 184L262 340H430Z', '#2C5A54')): base += p(d, f)
    for d in ('M30 160V210L46 236V300', 'M84 176L78 214L92 250V310', 'M118 130L124 176L118 204', 'M350 160V214L336 240V306', 'M300 180L306 226L292 256V310', 'M268 132L264 170L270 206'): base += p(d, 'none', '#234A47', 3, ' opacity=".7"')
    moss = lambda x, y, w, f: p(f'M{x} {y}' + ''.join(f'q{w/10} 13 {w/5} 0' for _ in range(5)) + f'Q{x+w/2} {y-16} {x} {y}Z', f)
    base += moss(-10, 146, 78, '#6DB06A') + moss(330, 146, 78, '#6DB06A') + moss(62, 98, 62, '#82C27A') + moss(272, 98, 62, '#82C27A') + moss(-20, 92, 80, '#5BA062') + moss(322, 86, 90, '#5BA062')
    base += p('M140 112C160 104 230 104 250 112L262 330H128Z', '#C7EDEA')
    drops = ''
    R = random.Random(12)
    for i in range(64):
        x, y, h, w, f = R.uniform(140, 250), R.uniform(0, 240), R.uniform(26, 74), R.uniform(1.6, 5), R.choice(['#FFFFFF', '#FFFFFF', '#8FD0D2', '#E6FAF6'])
        for k in (0, 1, 2): drops += p(f'M{x:.0f} {y-240+k*240:.0f}v{h:.0f}', 'none', f, round(w, 1), ' opacity=".85"')
    pool = sky('wp', (0, '#8FD3CC'), (.3, '#4BA39F'), (1, '#2C7A7B'), y=318, h=190)
    pool += ''.join(p(f'M{x} {y}h{w}', 'none', '#D2F2EA', 2, ' opacity=".6"') for x, y, w in ((40, 352, 50), (270, 346, 70), (120, 372, 130), (10, 398, 70), (290, 392, 60), (180, 418, 90), (60, 440, 80)))
    bank = p('M-40 470C30 446 90 478 160 466C240 452 320 482 430 458V850H-40Z', '#3C5F4C') + p('M-40 500C40 480 110 512 200 498C280 486 340 510 430 494V850H-40Z', '#2F4F42')
    bank += stone(60, 482, 52, 26, '#6B8580', '#93ABA3') + stone(338, 476, 60, 30, '#5E7974', '#89A39B') + stone(286, 498, 30, 15, '#748E87', '#9FB5AC') + stone(120, 506, 26, 13, '#5E7974', '#89A39B')
    bank += ''.join(p(f'M{x} {y}q{-6} -14 -3 -24M{x} {y}q1 -16 7 -26M{x} {y}q8 -8 14 -16', 'none', '#5E9A66', 2.6) for x, y in ((40, 580), (330, 560), (180, 560), (90, 660), (290, 670), (200, 720), (24, 730), (360, 744)))
    bank += ''.join(c(x, y, 5, '#F5D7E4') + c(x, y, 2, '#E9B64A') for x, y in ((70, 612), (316, 612), (232, 600), (130, 700), (340, 706), (56, 690)))
    mist = ''.join(el(x, y, a, b, '#FFFFFF', f' opacity="{o}"') for x, y, a, b, o in ((160, 322, 48, 17, .75), (222, 326, 54, 18, .75), (195, 312, 40, 20, .6), (122, 332, 38, 11, .45), (270, 334, 40, 11, .45)))
    fern = lambda side: g(frond(-20, 300, -34, 1.05, '#2F7A4E', '#57A565') + frond(-24, 322, -4, 1, '#286A45', '#4C9A5D') + frond(-22, 344, 24, .9, '#225B3D', '#3F8A53'), 'translate(390 0) scale(-1 1)' if side else '')
    leaves = frond(-26, 30, 34, 1.1, '#2C704A', '#4E9A5F') + g(frond(-26, 24, 40, 1.15, '#2C704A', '#4E9A5F'), 'translate(390 0) scale(-1 1)')
    return [('', base), ('pl-fall', drops, (128, 110, 134, 218)), ('', pool), ('pl-mist', mist), ('pl-mist pl-late', mist), ('', bank), ('pl-glide', bird(110, 84, .7, '#3F7267') + bird(250, 98, .55, '#3F7267')), ('pl-sway', fern(0) + leaves), ('pl-sway pl-late', fern(1))]

def castle():
    R = random.Random(9)
    base = sky('cs', (0, '#2A2558'), (.45, '#6A4A86'), (.8, '#D9798A'), (1, '#F5B58A'), h=330)
    stars = ''.join(c(R.randint(0, 390), R.randint(10, 170), R.choice([.8, 1.1, 1.6]), '#FFF3DA') for _ in range(46))
    base += glow('cg', 82, 124, 62, '#FBEBC5', .5) + c(82, 124, 19, '#FBEFD2') + c(76, 120, 3.6, '#E9D6AE') + c(89, 130, 2.8, '#E9D6AE')
    sky_, base = base, ''
    base += ridge(262, 24, 4, '#7A4A7C', base=340) + ridge(284, 14, 6, '#5A3A6C', base=340)
    A, B, C, WIN = '#3D3160', '#2F264E', '#54457A', '#FFCF6E'
    def tower(x, y, w, roof=True, f=A):
        o = r(x, y, w, 340 - y, f) + r(x + w * .68, y, w * .32, 340 - y, B)
        if roof: o += p(f'M{x-6} {y}L{x+w/2} {y-w*1.45:.0f}L{x+w+6} {y}Z', '#8C3F5E') + p(f'M{x+w/2} {y-w*1.45:.0f}L{x+w+6} {y}H{x+w*.62:.0f}Z', '#6B2E4E')
        else: o += ''.join(r(x - 4 + i * (w + 8) / 7, y - 9, (w + 8) / 7, 11, f) for i in (0, 2, 4, 6)) + r(x - 4, y, w + 8, 6, C)
        return o
    win = lambda x, y, s=1: p(f'M{x} {y}v{-9*s}q{3.5*s} {-6*s} {7*s} 0v{9*s}Z', WIN)
    base += tower(214, 176, 30) + tower(330, 190, 28) + tower(296, 156, 34) + tower(254, 134, 38) + r(196, 232, 184, 110, A) + ''.join(r(196 + i * 21, 222, 12, 12, A) for i in range(9)) + r(196, 238, 184, 5, C) + tower(180, 206, 32, False) + tower(362, 212, 36, False)
    base += p('M270 340V288Q287 262 304 288V340Z', '#1D1636') + ''.join(p(f'M{x} 340V274', 'none', '#54457A', 1.6) for x in (278, 287, 296))
    lights = ''.join(win(*a) for a in ((225, 206), (225, 234, .8), (269, 172, 1.2), (269, 208), (308, 190), (308, 222), (340, 222), (191, 236), (376, 244), (232, 270), (330, 268), (352, 268)))
    def flag(x, y, s=1): return p(f'M{x} {y}v{-24*s}', 'none', '#1D1636', 2) + p(f'M{x} {y-24*s}q{8*s} -5 {15*s} 0t{13*s} 0v{11*s}q{-6*s} 5 {-13*s} 0t{-15*s} 0Z', '#E5B045')
    flags = flag(273, 80) + flag(313, 108, .8) + flag(229, 134, .8)
    wall = ''.join(r(x, 292, 56, 48, '#6A5F80') + r(x, 292, 56, 7, '#8D82A3') + r(x + 49, 299, 7, 41, '#544A6B') for x in (-22, 66, 154, 242, 330)) + r(-40, 330, 470, 90, '#5E5475') + r(-40, 330, 470, 8, '#8D82A3')
    wall += sky('cf', (0, '#4A4062'), (1, '#2E2748'), y=412, h=440)
    for row in range(3):
        for i in range(8): wall += f'<rect x="{-50+i*64+(row%2)*32}" y="{344+row*24}" width="60" height="20" rx="2" fill="{R.choice(["#665C7E","#5A5071","#6F6588"])}"/>'
    for y, n in ((440, 5), (506, 4.4), (584, 3.8), (676, 3.2)):
        wall += p(f'M-40 {y}H430', 'none', '#251F3D', 3) + ''.join(p(f'M{x:.0f} {y}L{195+(x-195)*1.14:.0f} {y+(66 if y<500 else 78 if y<580 else 92 if y<670 else 170)}', 'none', '#251F3D', 2.5) for x in [195 + (k - .5) * 390 / n for k in range(-3, 5)])
    wall += p('M112 850L146 440H244L278 850Z', '#7C2F4C') + p('M126 850L154 440M264 850L236 440', 'none', '#D9A546', 4)
    def torch(x): return glow(f'ct{x}', x, 254, 74, '#FFB450', .5) + p(f'M{x-6} 280L{x-3} 330H{x+3}L{x+6} 280Z', '#3A2A33') + r(x - 10, 274, 20, 8, '#80684A') + p(f'M{x} 226C{x+17} 246 {x+13} 274 {x} 275C{x-13} 274 {x-17} 246 {x} 226Z', '#F5953D') + p(f'M{x} 244C{x+8} 256 {x+7} 273 {x} 274C{x-7} 273 {x-8} 256 {x} 244Z', '#FFE39A')
    return [('', sky_), ('pl-twinkle', stars), ('pl-drift', puff(140, 150, .8, '#8A5C94') + puff(10, 196, 1, '#A8688F')), ('', base), ('pl-flicker', lights), ('pl-wave', flags), ('', wall), ('pl-flicker pl-late', torch(24) + torch(152))]

def rome():
    base = sky('rs', (0, '#F6D9A2'), (.6, '#F3B47C'), (1, '#E8906B'), h=320)
    sun = glow('rg', 206, 176, 100, '#FFF1C2', .85) + c(206, 176, 30, '#FFF3CF')
    city = ridge(222, 16, 11, '#D08A6C', base=330)
    # an aqueduct on the far hill, then the Colosseum and a temple
    city += r(-20, 204, 146, 8, '#B9705C') + ''.join(p(f'M{x} 212H{x+20}V246H{x+16}V226Q{x+10} 214 {x+4} 226V246H{x}Z', '#B9705C') for x in range(-20, 124, 20))
    city += p('M106 290V222Q160 204 226 214V228L238 234V290Z', '#C98465') + p('M106 222Q160 204 226 214L220 220Q160 212 106 228Z', '#E5AE82')
    for row, y in enumerate((236, 256, 276)):
        for i in range(9 if row else 8): city += p(f'M{111+i*13.5:.0f} {y+8}v-8q4 -7 8 0v8Z', '#8D4B45')
    T, TD, TL = '#F0DDB8', '#D3B78C', '#FCF1D8'
    city += p('M246 226L302 196L358 226Z', TL) + p('M260 223L302 201L344 223Z', TD) + r(246, 226, 112, 9, T) + r(252, 235, 100, 56, '#A5665A') + ''.join(r(252 + i * 18.4, 235, 8, 56, T) + r(258 + i * 18.4, 235, 2.4, 56, TD) for i in range(6)) + r(242, 288, 120, 6, TL) + r(236, 294, 132, 8, T)
    city += ridge(296, 8, 5, '#7C8A55', base=344, step=20)
    city += ''.join(cypress(x, y, h, '#3F5E44', '#567A54') for x, y, h in ((88, 312, 74), (104, 316, 54), (240, 312, 62), (366, 318, 60)))
    def big(x): return r(x, -20, 44, 420, '#F2E6CE') + ''.join(r(x + 7 + i * 9, 34, 4, 366, '#D6C3A0') for i in range(4)) + r(x, 34, 5, 366, '#FFFAEC') + r(x - 7, 8, 58, 14, '#FFFAEC') + r(x - 3, 22, 50, 12, '#E2D2B2') + r(x - 4, 372, 52, 16, '#E2D2B2') + r(x - 10, 388, 64, 16, '#FFFAEC')
    porch = r(-40, 340, 470, 60, '#5F6E45') + r(-40, 330, 470, 12, '#FFF7E4') + r(-40, 342, 470, 6, '#D9C6A2') + ''.join(p(f'M{x-5} 348H{x+5}C{x+3} 358 {x+11} 366 {x+9} 376C{x+8} 384 {x+4} 384 {x+5} 392H{x-5}C{x-4} 384 {x-8} 384 {x-9} 376C{x-11} 366 {x-3} 358 {x-5} 348Z', '#F2E6CE') for x in range(60, 344, 27)) + r(-40, 392, 470, 12, '#F2E6CE')
    porch += sky('rf', (0, '#C98F6C'), (1, '#A8694F'), y=404, h=450)
    # a mosaic floor: a Greek key, then lozenges
    porch += r(-40, 412, 470, 34, '#F2E1BE') + ''.join(p(f'M{x} 440V418H{x+24}V434H{x+11}V427', 'none', '#7E2F2A', 4) + p(f'M{x} 440H{x+34}', 'none', '#7E2F2A', 4) for x in range(-32, 420, 34))
    for j, y in enumerate(range(488, 850, 62)):
        for x in range(-20 + (j % 2) * 39, 430, 78): porch += p(f'M{x} {y-26}L{x+32} {y}L{x} {y+26}L{x-32} {y}Z', '#DDB48A' if j % 2 else '#8E4A3E', ex=' opacity=".75"') + p(f'M{x} {y-10}L{x+12} {y}L{x} {y+10}L{x-12} {y}Z', '#F2E1BE', ex=' opacity=".8"')
    porch += big(-10) + big(356)
    vine = ''.join(g(p(f'M0 0Q{b} 40 0 {n*14}', 'none', '#4E6B3E', 2.4) + ''.join(el(b * .5 * math.sin(math.pi * k / n) + (7 if k % 2 else -7), 8 + k * 14, 8, 5, '#6F9150' if k % 3 else '#8CAB62', f' transform="rotate({34 if k%2 else -34} {b*.5*math.sin(math.pi*k/n)+(7 if k%2 else -7):.0f} {8+k*14})"') for k in range(n)), f'translate({x} -6)') for x, b, n in ((50, 8, 11), (66, -6, 7), (344, -8, 9), (328, 6, 13)))
    marcus = g(walker(mood='calm'), 'translate(296 226) scale(.47)')
    birds = ''.join(bird(x, y, s, '#9A5A4A') for x, y, s in ((130, 122, .8), (156, 108, .6), (170, 130, .5)))
    return [('', base), ('pl-breathe', sun), ('pl-drift', puff(70, 104, 1, '#FCE6BE') + puff(236, 122, .8, '#FBDDB0')), ('', city), ('pl-glide', birds), ('', marcus + porch), ('pl-sway', vine), ('pl-flicker', g(lamp(0, 0), 'translate(96 322) scale(.8)'))]

def cabin():
    night = sky('ns', (0, '#18254A'), (.7, '#3C5A86'), (1, '#7F9CBC'), x=70, w=250, y=84, h=240)
    night += glow('nm', 246, 134, 48, '#F4F0DC', .5) + c(246, 134, 14, '#F8F3DF')
    night += p('M60 262L122 176L158 220L206 158L262 224L296 190L340 250V330H60Z', '#5D7BA2') + p('M122 176L142 201L128 198L118 206L108 196Z', '#E8F0F6') + p('M206 158L232 189L216 184L204 194L190 180Z', '#E8F0F6') + p('M296 190L312 211L298 208L286 202Z', '#E8F0F6')
    night += p('M60 262C120 244 180 270 240 254C290 244 320 256 340 262V330H60Z', '#C9D9E6')
    night += ''.join(pine(*a) for a in ((92, 286, .82, '#2B4A5E', '#E8F0F6'), (124, 276, .56, '#38596E', '#E8F0F6'), (262, 276, .6, '#38596E', '#E8F0F6'), (300, 290, .9, '#2B4A5E', '#E8F0F6'))) + p('M60 292C130 276 250 280 340 294V330H60Z', '#EDF3F8')
    R = random.Random(3); snow = ''
    for i in range(60):
        x, y, q = R.randint(70, 320), R.randint(0, 240), R.choice([1.2, 1.7, 2.3])
        for k in (0, 1, 2): snow += c(x, y - 240 + k * 240 + 84, q, '#FFFFFF', ' opacity=".9"')
    wall = '<path fill-rule="evenodd" fill="#5A3728" d="M-40 -20H430V860H-40ZM80 92V308H310V92Z"/>'
    for i, y in enumerate(range(-6, 440, 38)):
        for x, w in (((-40, 110), (320, 110)) if 60 < y < 330 else ((-40, 470),)): wall += r(x, y, w, 4, '#3E241C') + r(x, y + 5, w, 4, '#754A34')
    for x, y in ((34, 60), (352, 26), (28, 214), (360, 178), (200, 48), (350, 290)): wall += el(x, y, 7, 4, '#3E241C') + el(x, y, 3, 1.6, '#754A34')
    F, FL, FD = '#8A5638', '#A96F49', '#643B28'
    wall += r(66, 78, 258, 16, FL) + r(66, 92, 16, 220, F) + r(308, 92, 16, 220, FD) + r(190, 92, 10, 216, F) + r(80, 192, 230, 9, F) + r(80, 201, 230, 3, FD)
    wall += p('M82 201H190V193C160 186 140 197 82 188Z', '#EDF3F8') + p('M200 201H308V189C270 196 240 185 200 194Z', '#EDF3F8') + p('M82 308V292C120 286 150 300 190 294V308ZM200 308V296C240 290 270 300 308 290V308Z', '#EDF3F8')
    wall += r(54, 306, 282, 15, FL) + r(54, 321, 282, 6, FD)
    # curtains tied to each side
    cur = 'M60 74H124C120 130 108 176 78 204C74 240 76 280 74 306H52C54 230 54 150 60 74Z'
    wall += p(cur, '#A93F38') + p('M76 76C76 120 72 170 66 202M94 76C92 120 86 160 72 196M110 76C106 120 96 160 76 198M62 210C64 250 62 280 62 304', 'none', '#7F2B2B', 3) + r(58, 198, 24, 8, '#E9B64A')
    wall += g(p(cur, '#A93F38') + p('M76 76C76 120 72 170 66 202M94 76C92 120 86 160 72 196M110 76C106 120 96 160 76 198M62 210C64 250 62 280 62 304', 'none', '#7F2B2B', 3) + r(58, 198, 24, 8, '#E9B64A'), 'translate(390 0) scale(-1 1)') + r(44, 68, 302, 7, '#2E1C18') + c(44, 71, 6, '#2E1C18') + c(346, 71, 6, '#2E1C18')
    # the table, and a mug on the sill
    wall += sky('nt', (0, '#9A6240'), (1, '#6E412C'), y=404, h=450) + r(-40, 404, 470, 7, '#BD8258') + ''.join(p(f'M-40 {y}H430', 'none', '#5C3525', 3) for y in (486, 584, 700))
    wall += ''.join(p(f'M{x} {y}q{w/2} {-8} {w} 0', 'none', '#7D4C33', 2.5) for x, y, w in ((20, 450, 130), (230, 440, 120), (60, 540, 170), (270, 548, 90), (10, 640, 120), (200, 650, 150), (90, 770, 180)))
    wall += p('M118 280H146V300Q146 308 138 308H126Q118 308 118 300Z', '#EFE4D0') + p('M146 285Q157 285 156 293Q155 300 145 299', 'none', '#EFE4D0', 4) + r(118, 288, 28, 5, '#A93F38')
    steam = p('M126 274q-6 -8 0 -15t0 -15M137 274q-6 -8 0 -15t0 -15', 'none', '#FFFFFF', 2.8, ' opacity=".6"')
    candle = glow('nc', 256, 262, 84, '#FFC565', .55) + r(249, 278, 14, 26, '#F6EBCF') + r(242, 302, 28, 6, '#D0A24A') + p('M256 252C264 262 262 275 256 276C250 275 248 262 256 252Z', '#FFB03F') + p('M256 262C260 268 259 275 256 275C253 275 252 268 256 262Z', '#FFF0B8')
    fire = glow('nf', 10, 430, 260, '#FF9A3D', .34) + glow('nh', 390, 420, 230, '#FF9A3D', .22)
    return [('', night), ('pl-snow', snow, (76, 88, 238, 220)), ('', wall), ('pl-steam', steam), ('pl-flicker', candle), ('pl-flicker pl-late', fire)]

def garden():
    base = sky('gs', (0, '#CBD8D6'), (1, '#E4E9DF'), h=330)
    base += p('M70 330L196 116Q206 104 218 116L352 330Z', '#A9BDC2') + p('M196 116Q206 104 218 116L240 151L224 144L212 156L198 143L176 150Z', '#F1F4F0') + ridge(210, 18, 2, '#B4C6BE', base=330) + ridge(236, 14, 9, '#8FAA9D', base=330)
    # the pagoda
    R1, R2, RD = '#A9483C', '#7F312D', '#39454B'
    y, w = 286, 74
    for i in range(4):
        base += r(112 - w * .3, y - 24, w * .6, 26, R1) + r(112 + w * .14, y - 24, w * .16, 26, R2) + ''.join(r(112 + k, y - 18, 5, 14, '#F6DFA6') for k in (-14, -3)) + r(112 - w * .36, y - 1, w * .72, 3, R2)
        base += p(f'M{112-w*.62:.0f} {y-22}Q{112-w*.34:.0f} {y-26} {112-w*.2:.0f} {y-37}H{112+w*.2:.0f}Q{112+w*.34:.0f} {y-26} {112+w*.62:.0f} {y-22}Q112 {y-17} {112-w*.62:.0f} {y-22}Z', RD)
        y -= 35; w *= .87
    base += p(f'M112 {y+2}V{y-26}', 'none', RD, 3) + ''.join(p(f'M107 {y-6-k*6}h10', 'none', '#C99B4A', 2.4) for k in range(3))
    base += ''.join(el(x, yy, a, b, f) for x, yy, a, b, f in ((40, 284, 46, 24, '#5F8468'), (170, 290, 38, 17, '#6F9472'), (86, 296, 34, 14, '#4E7359'), (250, 290, 48, 18, '#5F8468'), (330, 284, 60, 26, '#4E7359'), (372, 270, 40, 30, '#5F8468')))
    pond = sky('gp', (0, '#A9C2BE'), (1, '#7FA3A3'), y=296, h=100)
    # a red bridge over the pond, and its reflection
    bridge = p('M206 312Q272 252 338 312', 'none', '#A9382F', 8) + p('M212 294Q272 236 332 294', 'none', '#C94C3D', 5) + ''.join(p(f'M{x} {a}V{b}', 'none', '#A9382F', 4) for x, a, b in ((216, 290, 306), (234, 276, 292), (253, 267, 284), (272, 264, 282), (291, 267, 284), (310, 276, 292), (328, 290, 306)))
    pond += p('M206 318Q272 360 338 318', 'none', '#A9382F', 7, ' opacity=".28"') + bridge
    pond += ''.join(el(x, yy, a, a * .32, '#5F8E63') + el(x + 3, yy - 1, a * .6, a * .16, '#7BA876') for x, yy, a in ((58, 330, 17), (92, 344, 13), (188, 346, 15), (350, 344, 17))) + ''.join(p(f'M{x} {yy}q-8 -8 -3 -13q3 3 3 6q0 -8 4 -12q4 5 3 12q3 -4 6 -5q3 7 -5 12Z', '#F1B8C4') for x, yy in ((56, 328), (348, 342)))
    ripples = ''.join(el(x, yy, a, a * .3, 'none', ' stroke="#EAF3EF" stroke-width="1.6"') for x, yy, a in ((132, 330, 17), (132, 330, 9), (250, 352, 19), (250, 352, 10), (30, 356, 14), (312, 330, 12), (370, 322, 10)))
    deck = r(-40, 372, 470, 14, '#B98C62') + r(-40, 386, 470, 8, '#6B4632') + sky('gd', (0, '#A47550'), (1, '#865B3E'), y=394, h=460)
    deck += ''.join(p(f'M{195+(k)*46} 394L{195+k*78} 850', 'none', '#67432F', 3.5) for k in range(-6, 7)) + ''.join(p(f'M{x} {yy}l{(x-195)*.06:.0f} 44', 'none', '#976A48', 2.5) for x, yy in ((60, 440), (120, 520), (240, 470), (320, 560), (30, 640), (170, 680), (290, 720), (350, 450)))
    # the eaves
    deck += r(-40, -20, 470, 58, '#5D4133') + r(-40, 38, 470, 7, '#3E2A24') + ''.join(r(x, 38, 12, 16, '#5D4133') for x in range(6, 390, 44))
    deck += r(-6, 40, 18, 360, '#6F4C38') + r(8, 40, 5, 360, '#4B3228') + r(378, 40, 18, 360, '#6F4C38') + r(378, 40, 4, 360, '#8B634A')
    R = random.Random(21); rain = ''
    for i in range(56):
        x, yy, h = R.randint(-10, 400), R.randint(0, 340), R.randint(12, 26)
        for k in (0, 1, 2): rain += p(f'M{x} {yy-340+k*340}l-2 {h}', 'none', '#FFFFFF', 1.5, ' opacity=".7"')
    branch = p('M400 96C356 104 330 128 288 130M352 108C338 128 336 146 320 160M322 122C304 112 286 108 268 112', 'none', '#4B3228', 5)
    leaf = 'M0 9L-2 3L-9 5L-6 0L-11 -5L-4 -4L0 -12L4 -4L11 -5L6 0L9 5L2 3Z'
    for i in range(54):
        t = R.random(); q = R.choice([0, 1, 2]); x, yy = [(392 - t * 112, 98 + t * 32), (352 - t * 34, 108 + t * 54), (322 - t * 56, 122 - t * 10)][q]
        branch += g(p(leaf, R.choice(['#C8402F', '#DB5B3A', '#A92F2C', '#E58244'])), f'translate({x+R.uniform(-15,15):.0f} {yy+R.uniform(-16,18):.0f}) rotate({R.randint(0,360)}) scale({R.uniform(.7,1.15):.2f})')
    fallen = ''.join(g(p(leaf, f), f'translate({x} {yy}) rotate({a}) scale(1.2)') for x, yy, a, f in ((54, 470, 20, '#C8402F'), (330, 640, 80, '#DB5B3A'), (90, 706, 140, '#A92F2C'), (300, 436, 200, '#DB5B3A')))
    return [('', base + pond), ('pl-ripple', ripples), ('pl-rain', rain, (0, 45, 390, 327)), ('pl-sway', branch), ('', deck + fallen)]

PLACES = {'beach': beach, 'waterfall': waterfall, 'castle': castle, 'rome': rome, 'cabin': cabin, 'garden': garden}

def main():
    out, stills = {}, {}
    for id, draw in PLACES.items():
        layers = []
        for cl, body, *clip in draw():
            layers.append({k: v for k, v in (('move', cl), ('art', body), ('clip', clip[0] if clip else None)) if v})
        out[id] = layers
        stills[id] = ''.join(
            f'<g clip-path="url(#k{i})"><clipPath id="k{i}"><rect x="{l["clip"][0]}" y="{l["clip"][1]}" width="{l["clip"][2]}" height="{l["clip"][3]}"/></clipPath>{l["art"]}</g>' if 'clip' in l else l['art']
            for i, l in enumerate(layers))
    with open(os.path.join(ROOT, 'src/components/book/places/scenery.ts'), 'w') as f:
        f.write('// Generated by scripts/places/build.py. Edit the drawings there, not here.\n'
                '/** `move` names how a layer moves; `clip` is the window it is seen through: x, y, width, height. */\n'
                'export type Layer = { art: string; move?: string; clip?: number[] };\n\n'
                '/** Back to front, 390 by 844. */\nexport const SCENERY: Record<string, Layer[]> = {\n')
        for id, layers in out.items():
            f.write(f'  {id}: [\n' + ''.join(f'    {json.dumps(l)},\n' for l in layers) + '  ],\n')
        f.write('};\n')
    chrome = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
    with tempfile.TemporaryDirectory() as tmp:
        for id, body in stills.items():
            page, png = os.path.join(tmp, f'{id}.html'), os.path.join(tmp, f'{id}.png')
            with open(page, 'w') as f: f.write(f'<body style="margin:0;overflow:hidden"><svg width="{W}" height="{H}" viewBox="0 0 {W} {H}" style="display:block" xmlns="http://www.w3.org/2000/svg">{body}</svg>')
            # Chrome's shortest window is wider than a phone, so the picture is cropped afterwards.
            subprocess.run([chrome, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', '--window-size=800,1000', f'--user-data-dir={tmp}/profile', f'--screenshot={png}', f'file://{page}'], check=True, capture_output=True, timeout=60)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', png, '-vf', f'crop={W*2}:{H*2}:0:0', '-q:v', '4', os.path.join(ROOT, f'assets/places/{id}.jpg')], check=True)

if __name__ == '__main__': main()
