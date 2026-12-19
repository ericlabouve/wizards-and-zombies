"""Capture every roster size on the Adventure picker, without a network connection."""
import argparse
from pathlib import Path
import subprocess
import struct
import time

parser = argparse.ArgumentParser()
parser.add_argument('build', type=Path)
parser.add_argument('dimensions', nargs='*', default=['1179x693','1024x768','1920x1080'])
opts = parser.parse_args()
root = opts.build.resolve()
for size in opts.dimensions:
    w,h = map(int, size.split('x'))
    out = root / f'roster-{w}x{h}'
    out.mkdir(exist_ok=True)
    since = time.time()
    with (out / 'test.log').open('wb') as stream:
        subprocess.run([root/'Astral.app/Contents/MacOS/Astral','-windowed','-ForceRes',
                        f'-ResX={w}',f'-ResY={h}','-nosplash','-unattended','-stdout',
                        '-FullStdOutLogOutput','-NoSound','-Plates='+str(out),
                        '-MenuTrial=portraits','-ExecCmds=r.VSync 0,t.MaxFPS 60,'+'DEFER '*166+'Quit'],
                       stdout=stream,stderr=subprocess.STDOUT,check=True,timeout=180)
    for mask in range(1,16):
        img = out / f'partyArt{mask:02}.png'
        with img.open('rb') as file:
            assert img.stat().st_mtime >= since
            assert struct.unpack('>II',file.read(24)[16:24]) == (w,h), img
    print(size, '15 rosters captured', flush=True)
