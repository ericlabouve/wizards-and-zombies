"""Render the original Nightward awakening call as 24 kHz mono signed PCM."""
from array import array
from math import cos, exp, pi, sin, tanh
from pathlib import Path
from random import Random
import sys

RATE = 24000
DURATION = 2.85
random = Random(170871)


def curve(t, knots):
    for (start, a), (end, b) in zip(knots, knots[1:]):
        if t <= end:
            x = (t - start) / (end - start)
            return a + (b - a) * x * x * (3 - 2 * x)
    return knots[-1][1]


class Resonance:
    def __init__(self):
        self.y1 = self.y2 = 0.

    def sample(self, source, hz, bandwidth):
        radius = exp(-pi * bandwidth / RATE)
        theta = 2 * pi * hz / RATE
        value = (2 * (1 - radius) * sin(theta) * source
                 + 2 * radius * cos(theta) * self.y1 - radius**2 * self.y2)
        self.y1, self.y2 = value, self.y1
        return value


pitch = [(0, 82), (.075, 119), (.29, 130), (.68, 105), (1.16, 83),
         (1.44, 76), (1.66, 92), (2.31, 47), (DURATION, 38)]
voice = [(0, 0), (.024, .65), (.115, 1), (.48, .92), (1.14, .78),
         (1.46, .46), (1.63, .62), (2.10, .27), (2.43, 0), (DURATION, 0)]
breath = [(0, 0), (.032, .92), (.16, .65), (.57, .25), (1.1, .14),
          (1.63, .24), (2.23, .40), (2.52, .13), (2.78, 0), (DURATION, 0)]
mouth = [(0, .22), (.19, 1), (.7, .84), (1.45, .43), (1.66, .63),
         (2.4, 0), (DURATION, 0)]
throat, jaw, snarl, air, rasp = [Resonance() for _ in range(5)]
phase = chest_phase = jitter = wind = last_pulse = 0.
dry = []
for i in range(round(RATE * DURATION)):
    t = i / RATE
    white = random.uniform(-1, 1)
    jitter += .006 * (white - jitter)
    wind += .075 * (white - wind)
    f0 = curve(t, pitch) * (1 + .019*sin(t*33) + .012*sin(t*57) + .38*jitter)
    phase += f0 / RATE
    if phase >= 1:
        phase -= 1
    chest_phase += .504 * f0 / RATE
    # A short glottal closure excites the formants. Uneven alternating pulses
    # and a separate chest register keep the call irregular and throaty.
    pulse = exp(-phase*16) * (1 - exp(-phase*105))
    excitation = (pulse - last_pulse*.82) * (1+.36*sin(2*pi*chest_phase))
    last_pulse = pulse
    opening = curve(t, mouth)
    throat_tone = throat.sample(excitation, 235+230*opening, 115)
    jaw_tone = jaw.sample(excitation+wind*.14, 685+310*opening, 195)
    snarl_tone = snarl.sample(excitation+white*.085, 1340+670*opening, 310)
    voiced = (7*throat_tone + 5*jaw_tone + 2.4*snarl_tone
              + .23*sin(2*pi*chest_phase) + .17*sin(2*pi*phase))
    exhale = (4.3*air.sample(white, 1070+620*opening, 600)
              + 1.6*rasp.sample(white, 2550+570*opening, 670))
    dry.append(tanh(1.35*voiced)*curve(t, voice) + .52*tanh(exhale)*curve(t, breath))

# Short cave reflections preserve the consonant-like attack and soften the tail.
reflections = [(round(RATE*delay), gain) for delay, gain in [(.073,.18),(.119,.12),(.183,.065)]]
wet = [v + sum(dry[i-n]*g for n,g in reflections if i>=n) for i,v in enumerate(dry)]
scale = .89 * 32767 / max(map(abs,wet))
pcm = array('h',(round(scale*x) for x in wet))
if sys.byteorder != 'little':
    pcm.byteswap()
(Path(__file__).resolve().parents[1] / 'Content/Data/dragon-wake.pcm').write_bytes(pcm.tobytes())
