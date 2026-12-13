"""Synthesize the original guardian and horde cues as 24 kHz mono PCM."""
from array import array
from math import cos, exp, pi, sin, tanh
from pathlib import Path
from random import Random
import sys

RATE = 24000
OUT = Path(__file__).resolve().parents[1] / "Content" / "Data"
RNG = Random(21037)
TAU = 2 * pi


def smooth(value):
    t = min(1, max(0, value))
    return t*t*(3-2*t)


def track(seconds):
    return [0.] * round(seconds*RATE)


def add(dst, source, start, gain=1):
    at = round(start*RATE)
    for i in range(min(len(source), len(dst)-at)):
        dst[at+i] += gain*source[i]


class Band:
    """A damped resonant band excited by glottal pulses or turbulent airflow."""
    def __init__(self, hz, bandwidth):
        r = exp(-pi*bandwidth/RATE)
        angle = TAU*hz/RATE
        self.a = 2*r*cos(angle)
        self.b = -r*r
        self.feed = 2*(1-r)*sin(angle)
        self.prev = self.prevprev = 0.

    def __call__(self, value):
        sample = self.feed*value + self.a*self.prev + self.b*self.prevprev
        self.prev, self.prevprev = sample, self.prev
        return sample


def wail(seconds, pitch, voice):
    result = track(seconds)
    throat = Band(580 + 50*voice, 105)
    mouth = Band(1140 + 83*voice, 142)
    rasp = Band(2370 - 81*voice, 245)
    phase = jitter = previous = 0.
    for i in range(len(result)):
        t = i/RATE
        q = t/seconds
        air = RNG.uniform(-1, 1)
        jitter += .009*(air-jitter)
        hz = pitch*(.80+.54*sin(pi*q**.54)+.039*sin(26*t+voice)+.017*sin(71*t+voice)+.28*jitter)
        phase += hz/RATE
        phase -= int(phase)
        pulse = exp(-18*phase)*(1-exp(-120*phase))
        voiced = (pulse-.85*previous)*(.86+.14*sin(2*pi*t*pitch*.48))
        previous = pulse
        vowel = 7*throat(voiced) + 5*mouth(voiced+.018*air) + 2.8*rasp(voiced+.12*air)
        env = smooth(t/.09)*smooth((seconds-t)/(.26+.06*voice))
        result[i] = tanh(vowel)*env*(.84+.16*sin(19*t+voice))
    return result


def impact(seconds, freq, decay):
    result = track(seconds)
    rubble = Band(495, 330)
    grit = Band(1260, 730)
    phase = 0.
    for i in range(len(result)):
        t = i/RATE
        phase += TAU*freq*(.87+1.65*exp(-15*t))/RATE
        noise = RNG.uniform(-1,1)
        transient = (.57*rubble(noise)+.74*grit(noise))*exp(-11*t)
        result[i] = smooth(t/.008)*(sin(phase)*exp(-t*decay)+.28*sin(phase*2.01)*exp(-t*decay*2)+transient)
    return result


def wing(seconds):
    result = track(seconds)
    low, air, membrane = Band(165,115), Band(670,600), Band(2250,1250)
    for i in range(len(result)):
        t = i/RATE
        q = t/seconds
        source = RNG.uniform(-1,1)
        down = smooth(q/.33)*smooth((1-q)/.67)
        flap = exp(-abs(q-.37)*27)
        result[i] = down*(3.9*low(source)+1.32*air(source)+.18*sin(TAU*(67*t+.35*(1-exp(-13*t)))))
        result[i] += membrane(source)*flap*(.8+.45*sin(97*t))
    return result


def render(name, source, drive=1.0):
    # Edge fades and damped early reflections prevent clicks and give the
    # short transients space without masking the next animation beat.
    wet = source[:]
    for delay,gain in ((.064,.13),(.119,.08),(.173,.035)):
        add(wet,source,delay,gain)
    wet = [tanh(x*drive)*smooth(i/(.004*RATE))*smooth((len(wet)-1-i)/(.045*RATE))
           for i,x in enumerate(wet)]
    scale = .87*32767/max(map(abs,wet))
    out = array('h',(round(x*scale) for x in wet))
    if sys.byteorder != 'little':
        out.byteswap()
    (OUT/(name+".pcm")).write_bytes(out.tobytes())


chorus = track(2.55)
# Different vowels, entrances and falling pitches make the crowd answer as a group.
for i,(start,pitch,level) in enumerate(((0,188,1),(.08,227,.79),(.19,150,.73),(.29,296,.60),
                                        (.40,244,.55),(.49,123,.70),(.58,322,.44))):
    add(chorus,wail(1.20 + .12*(i%4),pitch,i),start,level*.53)
rattle = Band(91,72)
stone = Band(285,170)
for i in range(len(chorus)):
    t = i/RATE
    r = RNG.uniform(-1,1)
    envelope = smooth(t/.34)*smooth((2.55-t)/.83)
    chorus[i] += envelope*(.34*sin(TAU*43*t+.5*sin(8*t)) + .14*sin(TAU*87*t)
                            + 2.3*rattle(r) + .86*stone(r))*(.77+.23*sin(13*t))
for at,level in ((.2,.15),(.54,.22),(.82,.21),(1.21,.28),(1.53,.16),(1.95,.12)):
    add(chorus,impact(.5,64,11),at,level)
render("horde-scream",chorus,1.0)

retreat = track(2.75)
for at,span,level in ((0,.67,.97),(.65,.62,.65),(1.28,.58,.39),(1.90,.53,.17)):
    add(retreat,wing(span),at,level)
add(retreat,impact(.52,67,9),0,.26)
render("dragon-ascent",retreat)

approach = track(3.)
for at,span,level in ((0,.55,.20),(.53,.63,.31),(1.10,.72,.53),(1.79,.82,.91),(2.40,.59,1.15)):
    add(approach,wing(span),at,level)
render("mother-descent",approach)

landing = track(1.65)
add(landing,impact(1.55,47,3.65),0,.93)
add(landing,impact(.95,58,5.3),.12,.62)
for at in (.17,.24,.36,.44,.63,.75):
    add(landing,impact(.31,RNG.uniform(96,150),18),at,.11)
render("mother-landing",landing,1.25)

claw = track(1.15)
# Windup precedes three short slashes. Peak contact aligns with the claw hit.
add(claw,wing(.46),.045,.28)
for index, at in enumerate((.48,.54,.60)):
    scrape = track(.26)
    edge = Band(1650+index*290,880)
    phase = 0.
    for i in range(len(scrape)):
        t = i/RATE
        env = smooth(t/.034)*exp(-13*t)
        phase += TAU*(2260*exp(-9*t)+470)/RATE
        scrape[i] = env*(1.1*edge(RNG.uniform(-1,1))+.14*sin(phase))
    add(claw,scrape,at,1-index*.10)
add(claw,impact(.47,107,12),.628,.59)
render("mother-claw",claw)
