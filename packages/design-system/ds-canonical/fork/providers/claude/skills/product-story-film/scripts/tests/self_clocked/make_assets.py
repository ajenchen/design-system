"""Media for the self_clocked test pages, written next to them:
  anim.gif    200 x 200, black 0.5 s / white 0.5 s, looping (limits.html: an animation the capture cannot lock)
  blink.webm  320 x 180 VP8, dark 0.5 s / light 0.5 s, 4 s, looping in the page (index.html: a video to lock);
              needs ffmpeg with libvpx, otherwise it is left out and the video checks report NOT RUN

usage: python3 -I make_assets.py <page dir>
"""
import os
import shutil
import subprocess
import sys

from PIL import Image


def main():
    d = sys.argv[1]
    black, white = Image.new('RGB', (200, 200), (10, 10, 10)), Image.new('RGB', (200, 200), (245, 245, 245))
    black.save(os.path.join(d, 'anim.gif'), save_all=True, append_images=[white], duration=500, loop=0)
    print('anim.gif')
    webm = os.path.join(d, 'blink.webm')
    if not shutil.which('ffmpeg'):
        print('blink.webm: NOT MADE (no ffmpeg)')
        return
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=320x180:r=30:d=4',
                        '-vf', "format=yuv420p,geq=lum='if(lt(mod(T\\,1)\\,0.5)\\,30\\,225)':cb=128:cr=128",
                        '-c:v', 'libvpx', '-b:v', '1M', '-auto-alt-ref', '0', webm], capture_output=True, text=True)
    print('blink.webm' if r.returncode == 0 else f'blink.webm: NOT MADE (ffmpeg: {r.stderr.strip()[-200:]})')


if __name__ == '__main__':
    main()
