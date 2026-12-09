"""Yol-arazi birleşik mesh üretici (OBJ). Yol ile arazi aynı yükseklik fonksiyonunu kullanır;
böylece yol havada kalmaz, otobüs çimin içine gömülmez."""
import math

def road_x(z):  return 60*math.sin(z*.004) + 25*math.sin(z*.011)
def road_y(z):  return 6*math.sin(z*.003) + 3*math.sin(z*.009)
def smooth(a, b, x):
    t = min(1, max(0, (x-a)/(b-a))); return t*t*(3-2*t)
def noise(x, z):
    return math.sin(x*.013+1.3)*math.cos(z*.011) + .5*math.sin(x*.031+z*.027)
def height(x, z):
    d = abs(x - road_x(z)); t = smooth(14, 55, d)
    return road_y(z) - .3 + t*(abs(noise(x, z))*22 + d*.22)   # şev: yola yakın düz, uzakta yükselir

def write_obj(path, length=3000, step=6, half_w=450):
    xs = range(-half_w, half_w+1, step)
    zs = range(0, length+1, step)
    verts, faces = [], []
    for z in zs:
        cx = road_x(z)
        for x in xs:
            verts.append((cx+x, height(cx+x, z), z))
    n = len(xs)
    for j in range(len(zs)-1):
        for i in range(n-1):
            a = j*n+i+1; faces.append((a, a+n, a+1)); faces.append((a+1, a+n, a+n+1))
    with open(path, "w") as f:
        for v in verts: f.write("v %.3f %.3f %.3f\n" % v)
        for t in faces: f.write("f %d %d %d\n" % t)

if __name__ == "__main__":
    write_obj("terrain.obj")
    print("terrain.obj yazıldı")
