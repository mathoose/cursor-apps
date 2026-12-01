import numpy as np
from PIL import Image, ImageDraw, ImageFont

def rot(az, el):
    az, el = np.radians(az), np.radians(el)
    cam = np.array([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el)])
    right = np.cross([0, 0, 1.0], cam)
    if np.linalg.norm(right) < 1e-6:
        right = np.array([1.0, 0, 0])
    right /= np.linalg.norm(right)
    up = np.cross(cam, right)
    return right, up, cam

def _font(size):
    for p in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ):
        try:
            return ImageFont.truetype(p, size)
        except Exception:
            pass
    return ImageFont.load_default()

def render(meshes, fn, az=-38, el=28, size=1400, ss=2, center=None, scale=None,
           bg=(236, 232, 225), aspect=None):
    """meshes: list of (trimesh, rgb) or (trimesh, callable(mesh)->Nx3)."""
    right, up, cam = rot(az, el)
    V, F, C = [], [], []
    off = 0
    for item in meshes:
        m, cf = item[0], item[1]
        V.append(m.vertices)
        F.append(m.faces + off)
        off += len(m.vertices)
        if callable(cf):
            C.append(cf(m))
        else:
            C.append(np.tile(np.asarray(cf, float).reshape(1, 3), (len(m.faces), 1)))
    V = np.vstack(V)
    F = np.vstack(F)
    C = np.vstack(C).astype(float)
    tri = V[F]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    if center is None:
        center = (V.min(0) + V.max(0)) / 2
    P = np.stack([(V - center) @ right, (V - center) @ up, (V - center) @ cam], 1)
    w, h = (size, size) if not aspect else (size, int(size / aspect))
    if scale is None:
        # Fit both axes independently so wide canvases don't shrink a square model.
        margin = 0.88
        ptx, pty = max(float(np.ptp(P[:, 0])), 1e-6), max(float(np.ptp(P[:, 1])), 1e-6)
        scale = margin * min((w * ss) / ptx, (h * ss) / pty)
    W, H = w * ss, h * ss
    X = P[:, 0] * scale + W / 2
    Y = H / 2 - P[:, 1] * scale
    Z = P[:, 2]
    key = cam * 0.55 + right * -0.45 + up * 0.7
    key /= np.linalg.norm(key)
    fill = cam * 0.45 + right * 0.7 + up * 0.15
    fill /= np.linalg.norm(fill)
    rim = -cam * 0.2 + up * 0.3
    lam = 0.28 + 0.62 * np.clip(n @ key, 0, 1) + 0.22 * np.clip(n @ fill, 0, 1)
    lam = np.clip(lam, 0, 1.2)
    col = np.clip(C * lam[:, None], 0, 255)
    img = np.zeros((H, W, 3))
    img[:] = bg
    zb = np.full((H, W), -1e9)
    for i in range(len(F)):
        f = F[i]
        xs, ys, zs = X[f], Y[f], Z[f]
        x0 = max(int(np.floor(xs.min())), 0)
        x1 = min(int(np.ceil(xs.max())), W - 1)
        y0 = max(int(np.floor(ys.min())), 0)
        y1 = min(int(np.ceil(ys.max())), H - 1)
        if x1 < x0 or y1 < y0:
            continue
        d = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
        if abs(d) < 1e-12:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        a = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / d
        b = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / d
        c = 1 - a - b
        msk = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6)
        if not msk.any():
            continue
        z = a * zs[0] + b * zs[1] + c * zs[2]
        sub = zb[y0:y1 + 1, x0:x1 + 1]
        upd = msk & (z > sub)
        sub[upd] = z[upd]
        cc = col[i]
        if n[i] @ cam < 0:
            cc = cc * 0.55
        img[y0:y1 + 1, x0:x1 + 1][upd] = cc
    im = Image.fromarray(img.astype(np.uint8)).resize((w, h), Image.LANCZOS)
    im.save(fn)
    return im

def caption(im, text, pad=18):
    """Add a bottom caption bar. Returns a new image."""
    w, h = im.size
    bar_h = 48
    out = Image.new("RGB", (w, h + bar_h), (236, 232, 225))
    out.paste(im, (0, 0))
    d = ImageDraw.Draw(out)
    font = _font(18)
    d.text((pad, h + 14), text, fill=(70, 64, 58), font=font)
    return out

def save_captioned(im, fn, text):
    caption(im, text).save(fn)
