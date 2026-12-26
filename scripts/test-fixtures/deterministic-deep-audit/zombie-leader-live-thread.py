"""主執行緒先結束、另一條還在跑:行程狀態寫成殭屍,其實還活著。argv:準備好的記號檔、還活著才寫得出來的記號檔。"""
import ctypes
import sys
import threading
import time

ready, survived = sys.argv[1:3]


def work():
    while open("/proc/self/stat").read().rsplit(")", 1)[1].split()[0] != "Z":
        time.sleep(0.01)
    open(ready, "w").close()
    time.sleep(1)
    open(survived, "w").close()


threading.Thread(target=work).start()
ctypes.CDLL(None).pthread_exit(None)
