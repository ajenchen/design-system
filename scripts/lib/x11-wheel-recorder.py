#!/usr/bin/env python3
"""視窗系統的真滑鼠滾輪(XTest)+ 直接讀螢幕(XGetImage),兩件事同一個時鐘。只用標準庫。

呼叫的閘:scripts/gates/browser/data-table-real-wheel.mjs。標準輸入一行一個指令,做完印 ok:
  m <x> <y>                                          指標移過去
  r <次數> <每次幾格> <間隔 ms> <尾巴 ms> <x> <y> <寬> <高>   送滾輪、同時錄那一塊螢幕,印一行 JSON
JSON:sent = 每次滾輪的時間;t = 每一張不同畫面的時間;bare = 那一張有幾個 40px 橫帶什麼都沒畫;ink = 深色(字)的取樣點數。
螢幕限 24 / 32 位元色深(Xvfb -screen 0 …x24)。取樣:每 2 個像素取綠色一格。
"""
import ctypes as C
import json
import sys
import time
import zlib

BAND, SAME, BAND_INK, DARK = 40, 3, 60, 100
X, T = C.CDLL('libX11.so.6'), C.CDLL('libXtst.so.6')


class Image(C.Structure):
    _fields_ = [(n, C.c_int) for n in ('width', 'height', 'xoffset', 'format')] + [('data', C.c_void_p)] + [
        (n, C.c_int) for n in ('byte_order', 'unit', 'bit_order', 'pad', 'depth', 'bytes_per_line', 'bpp')]


X.XOpenDisplay.restype = C.c_void_p
X.XDefaultRootWindow.restype, X.XDefaultRootWindow.argtypes = C.c_ulong, [C.c_void_p]
X.XGetImage.restype = C.POINTER(Image)
X.XGetImage.argtypes = [C.c_void_p, C.c_ulong, C.c_int, C.c_int, C.c_uint, C.c_uint, C.c_ulong, C.c_int]
X.XDestroyImage.argtypes = [C.POINTER(Image)]
X.XFlush.argtypes = [C.c_void_p]
T.XTestFakeButtonEvent.argtypes = [C.c_void_p, C.c_uint, C.c_int, C.c_ulong]
T.XTestFakeMotionEvent.argtypes = [C.c_void_p, C.c_int, C.c_int, C.c_int, C.c_ulong]


def grab(display, root, x, y, w, h):
    image = X.XGetImage(display, root, x, y, w, h, 0xFFFFFFFF, 2)
    s = image.contents
    if s.bpp != 32:
        raise SystemExit(f'螢幕每像素 {s.bpp} 位元,這支只讀 32')
    data = C.string_at(s.data, s.bytes_per_line * h)[1::8]
    row = s.bytes_per_line // 8
    X.XDestroyImage(image)
    return data, row


def measure(data, row, h):
    ground = max(range(256), key=data.count)
    marks = data.translate(bytes(int(abs(v - ground) > SAME) for v in range(256)))
    bare = sum(marks[i * row:(i + BAND) * row].count(1) < BAND_INK for i in range(0, h - BAND + 1, BAND))
    return bare, sum(data.count(v) for v in range(DARK))


def record(display, root, n, notch, tick, tail, x, y, w, h):
    sent, frames, last, start = [], [], None, time.perf_counter()
    now = lambda: (time.perf_counter() - start) * 1000
    end = 60 + n * tick + tail
    while now() < end:
        began = now()
        if len(sent) < n and began >= 60 + len(sent) * tick:
            sent.append(began)
            for _ in range(notch):
                T.XTestFakeButtonEvent(display, 5, 1, 0)
                T.XTestFakeButtonEvent(display, 5, 0, 0)
            X.XFlush(display)
        data, row = grab(display, root, x, y, w, h)
        key = zlib.crc32(data)
        if key != last:
            frames.append((now(), data))
            last = key
        time.sleep(max(0, 4 - (now() - began)) / 1000)
    out = [measure(data, row, h) for _, data in frames]
    return dict(sent=sent, t=[t for t, _ in frames], bare=[b for b, _ in out], ink=[i for _, i in out], end=end)


def main():
    display = X.XOpenDisplay(None)
    if not display:
        raise SystemExit('連不上 DISPLAY')
    root = X.XDefaultRootWindow(display)
    print('ok', flush=True)
    for line in sys.stdin:
        name, *rest = line.split()
        v = [int(p) for p in rest]
        if name == 'm':
            T.XTestFakeMotionEvent(display, -1, v[0] - 3, v[1], 0)
            T.XTestFakeMotionEvent(display, -1, v[0], v[1], 0)
            X.XFlush(display)
            print('ok', flush=True)
        else:
            print(json.dumps(record(display, root, *v)), flush=True)


main()
