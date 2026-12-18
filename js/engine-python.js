/* Python app for the color TI-84-style exhibits.
   Real CPython (Pyodide, loaded on first use from jsDelivr) runs the scripts.
   TI's modules are re-created from their documented behavior:
     ti_system, ti_plotlib, ti_draw, ce_turtl, time (plus math, random)
   A script runs to completion (or to its next input()/wait_key()) in one go and
   records what it would show; the screen then plays that back in real time, so
   time.sleep animations, show_plot() pauses and input() prompts behave as on the
   calculator. input() and wait_key() re-run the script deterministically with the
   answers so far (same random seed), skipping what is already on screen. */
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Ti84 = isNode ? require('./engine-graph.js').Ti84 : root.Ti84;
  const P = Ti84.prototype;

  const BOOT = String.raw`
import sys, math, random, types, builtins, traceback
import time as _T
_ev = []; _ans = []; _ai = [0]; _simt = [0.0]; _esc = [0]; _lists = {}; _regeq = ['']; _t0 = [0.0]; _cur = ['']
_G = {'ns': {}, 'mods': {}}
class _NeedInput(BaseException):
    def __init__(self, kind, prompt=''):
        self.kind = kind; self.prompt = prompt
class _Stop(BaseException): pass
def _emit(*a):
    _ev.append(a)
    if len(_ev) > 90000: raise _Stop('stopped: too much output')
def _answer(kind, prompt=''):
    if _ai[0] < len(_ans):
        v = _ans[_ai[0]]; _ai[0] += 1; return v
    raise _NeedInput(kind, prompt)
def _print(*args, sep=' ', end='\n', file=None, flush=False):
    _emit('out', (' ' if sep is None else sep).join(str(a) for a in args) + ('\n' if end is None else end))
def _input(prompt=''):
    _emit('out', str(prompt)); return str(_answer('input', str(prompt)))
def _mod(name, d):
    m = types.ModuleType(name)
    for k, v in d.items():
        if not k.startswith('_'): setattr(m, k, v)
    return m
def _col(r, g=None, b=None):
    if g is None: r, g, b = r
    return (max(0, min(255, int(r))), max(0, min(255, int(g))), max(0, min(255, int(b))))
_W, _H = 320, 210
_PEN = {'thin': 1, 'medium': 2, 'thick': 3}

def _sleep(s):
    s = float(s)
    if s < 0: raise ValueError('sleep length must be non-negative')
    _simt[0] += s; _emit('sleep', s)
def _mk_time():
    def sleep(s): _sleep(s)
    def monotonic(): return _T.monotonic() - _t0[0] + _simt[0]
    def time(): return _T.time() + _simt[0]
    localtime = _T.localtime
    return _mod('time', locals())

def _mk_system():
    def disp_clr(): _emit('clr')
    def disp_at(row, text, align='left', *rest): _emit('at', int(row), str(text), str(align))
    def disp_wait(): _emit('wait')
    def disp_cursor(n): pass
    def wait_key(): return int(_answer('key'))
    def escape():
        _esc[0] += 1
        return _esc[0] > 3000 or _simt[0] > 45
    def get_key():
        _esc[0] += 1
        return 9 if (_esc[0] > 3000 or _simt[0] > 45) else 0
    def store_list(name, lst): _emit('store', str(name), [float(v) for v in lst])
    def recall_list(name): return list(_lists.get(str(name), []))
    def recall_RegEQ(): return _regeq[0]
    def sleep(s): _sleep(s)
    return _mod('ti_system', locals())

def _mk_draw():
    _st = {'c': (0, 0, 0), 'th': 1, 'sty': 'solid', 'win': None}
    def _x(x):
        w = _st['win']; return float(x) if w is None else (x - w[0]) / (w[1] - w[0]) * (_W - 1)
    def _y(y):
        w = _st['win']; return float(y) if w is None else (w[3] - y) / (w[3] - w[2]) * (_H - 1)
    def _sx(d):
        w = _st['win']; return float(d) if w is None else abs(d) * (_W - 1) / (w[1] - w[0])
    def _sy(d):
        w = _st['win']; return float(d) if w is None else abs(d) * (_H - 1) / (w[3] - w[2])
    def clear(): _emit('clr_g', 255, 255, 255)
    def clear_rect(x, y, w, h): _emit('rect', _x(x), _y(y), _sx(w), _sy(h), 255, 255, 255, 1, 1)
    def set_color(r, g=None, b=None): _st['c'] = _col(r, g, b)
    def set_pen(size='thin', style='solid'): _st['th'] = _PEN.get(str(size), 1); _st['sty'] = str(style)
    def draw_line(x1, y1, x2, y2): _emit('line', _x(x1), _y(y1), _x(x2), _y(y2), *_st['c'], _st['th'], _st['sty'])
    def draw_rect(x, y, w, h): _emit('rect', _x(x), _y(y), _sx(w), _sy(h), *_st['c'], 0, _st['th'])
    def fill_rect(x, y, w, h): _emit('rect', _x(x), _y(y), _sx(w), _sy(h), *_st['c'], 1, 1)
    def draw_circle(x, y, r): _emit('circ', _x(x), _y(y), _sx(r), *_st['c'], 0, _st['th'])
    def fill_circle(x, y, r): _emit('circ', _x(x), _y(y), _sx(r), *_st['c'], 1, 1)
    def draw_text(x, y, *text): _emit('text', _x(x), _y(y), ' '.join(str(t) for t in text), *_st['c'], 2)
    def draw_arc(x, y, w, h, start, arc): _emit('arc', _x(x), _y(y), _sx(w), _sy(h), float(start), float(arc), *_st['c'], 0)
    def fill_arc(x, y, w, h, start, arc): _emit('arc', _x(x), _y(y), _sx(w), _sy(h), float(start), float(arc), *_st['c'], 1)
    def draw_poly(xl, yl): _emit('poly', [_x(v) for v in xl], [_y(v) for v in yl], *_st['c'], 0, _st['th'])
    def fill_poly(xl, yl): _emit('poly', [_x(v) for v in xl], [_y(v) for v in yl], *_st['c'], 1, 1)
    def plot_xy(x, y, shape=1): _emit('mark', _x(x), _y(y), {1: '.', 2: '+', 3: 'x', 4: 'o'}.get(int(shape), 'o'), *_st['c'])
    def set_window(xmin, xmax, ymin, ymax):
        if xmin >= xmax or ymin >= ymax: raise ValueError('set_window: min must be less than max')
        _st['win'] = (float(xmin), float(xmax), float(ymin), float(ymax))
    def get_screen_dim(): return (_W, _H)
    def use_buffer(): pass
    def paint_buffer(): pass
    def show_draw(): _emit('show')
    def draw_image(*a): raise NotImplementedError('draw_image needs image files, not available in this simulator')
    return _mod('ti_draw', locals())

def _mk_plot():
    _st = {'w': [-10.0, 10.0, -6.56, 6.56], 'c': (0, 0, 0), 'th': 1, 'sty': 'solid', 'gs': (1.0, 1.0)}
    def _x(x): w = _st['w']; return (x - w[0]) / (w[1] - w[0]) * (_W - 1)
    def _y(y): w = _st['w']; return (w[3] - y) / (w[3] - w[2]) * (_H - 1)
    def _txt(x, y, s, c): _emit('text', x, y, str(s), *c, 1)
    def cls(): _emit('clr_g', 255, 255, 255)
    def window(xmin, xmax, ymin, ymax):
        if xmin >= xmax or ymin >= ymax: raise ValueError('window: min must be less than max')
        _st['w'] = [float(xmin), float(xmax), float(ymin), float(ymax)]
    def auto_window(xl, yl):
        a, b, c, d = min(xl), max(xl), min(yl), max(yl)
        dx = (b - a) or 1.0; dy = (d - c) or 1.0
        window(a - dx * .1, b + dx * .1, c - dy * .1, d + dy * .1)
    def color(r, g=None, b=None): _st['c'] = _col(r, g, b)
    def pen(size='thin', style='solid'): _st['th'] = _PEN.get(str(size), 1); _st['sty'] = str(style)
    def grid(xscl=1, yscl=1, style='dot', color=(192, 192, 192)):
        c = _col(color); w = _st['w']; _st['gs'] = (float(xscl), float(yscl)); style = str(style)
        xs = []; ys = []
        if xscl > 0:
            k = math.ceil(w[0] / xscl)
            while k * xscl <= w[1] and len(xs) < 200: xs.append(k * xscl); k += 1
        if yscl > 0:
            k = math.ceil(w[2] / yscl)
            while k * yscl <= w[3] and len(ys) < 200: ys.append(k * yscl); k += 1
        if style == 'dot':
            for X in xs:
                for Y in ys: _emit('px', _x(X), _y(Y), *c)
        else:
            sty = 'dashed' if style == 'dash' else 'solid'
            for X in xs: _emit('line', _x(X), 0, _x(X), _H - 1, *c, 1, sty)
            for Y in ys: _emit('line', 0, _y(Y), _W - 1, _y(Y), *c, 1, sty)
    def axes(mode='axes', color=(0, 0, 0)):
        mode = str(mode); c = _col(color); w = _st['w']
        if mode == 'off': return
        if mode == 'window':
            _txt(2, 9, '%g' % w[3], c); _txt(2, _H - 2, '%g' % w[2], c)
            _txt(_W - 6 * len('%g' % w[1]) - 2, _H - 2, '%g' % w[1], c); _txt(2, _H / 2, '%g' % w[0], c)
        if w[2] <= 0 <= w[3]: _emit('line', 0, _y(0), _W - 1, _y(0), *c, 1, 'solid')
        if w[0] <= 0 <= w[1]: _emit('line', _x(0), 0, _x(0), _H - 1, *c, 1, 'solid')
        if mode == 'on':
            gx, gy = _st['gs']
            if gx > 0 and w[2] <= 0 <= w[3] and (w[1] - w[0]) / gx < 120:
                k = math.ceil(w[0] / gx)
                while k * gx <= w[1]: _emit('line', _x(k * gx), _y(0) - 2, _x(k * gx), _y(0) + 2, *c, 1, 'solid'); k += 1
            if gy > 0 and w[0] <= 0 <= w[1] and (w[3] - w[2]) / gy < 120:
                k = math.ceil(w[2] / gy)
                while k * gy <= w[3]: _emit('line', _x(0) - 2, _y(k * gy), _x(0) + 2, _y(k * gy), *c, 1, 'solid'); k += 1
    def labels(xlabel='x', ylabel='y', x=12, y=2):
        xl = str(xlabel); _txt(_W - 6 * len(xl) - 2, _H * x / 12.0 - 4, xl, _st['c']); _txt(_x(0) + 4 if _st['w'][0] <= 0 <= _st['w'][1] else 2, _H * y / 12.0 - 4, str(ylabel), _st['c'])
    def title(t='', *rest): t = str(t); _txt((_W - 6 * len(t)) / 2, 9, t, _st['c'])
    def text_at(row, text, align='left', *rest):
        s = str(text); yy = _H * int(row) / 12.0 - 4
        xx = 2 if align == 'left' else (_W - 6 * len(s)) / 2 if align == 'center' else _W - 6 * len(s) - 2
        _emit('rect', 0, yy - 12, _W, 15, 255, 255, 255, 1, 1); _txt(xx, yy, s, _st['c'])
    def _seg(x1, y1, x2, y2): _emit('line', _x(x1), _y(y1), _x(x2), _y(y2), *_st['c'], _st['th'], _st['sty'])
    def plot(x, y=None, mark='o'):
        if isinstance(x, (list, tuple)):
            xs, ys = list(x), list(y)
            if len(xs) != len(ys): raise ValueError('plot: lists must be the same length')
            for i in range(1, len(xs)): _seg(xs[i - 1], ys[i - 1], xs[i], ys[i])
            for i in range(len(xs)): _emit('mark', _x(xs[i]), _y(ys[i]), str(mark), *_st['c'])
        else: _emit('mark', _x(x), _y(y), str(mark), *_st['c'])
    def scatter(xl, yl, mark='o'):
        if len(xl) != len(yl): raise ValueError('scatter: lists must be the same length')
        for a, b in zip(xl, yl): _emit('mark', _x(a), _y(b), str(mark), *_st['c'])
    def line(x1, y1, x2, y2, mode=''):
        _seg(x1, y1, x2, y2)
        if str(mode) == 'v':
            X1, Y1, X2, Y2 = _x(x1), _y(y1), _x(x2), _y(y2); ang = math.atan2(Y2 - Y1, X2 - X1)
            for d in (2.6, -2.6): _emit('line', X2, Y2, X2 - 8 * math.cos(ang + d / 6), Y2 - 8 * math.sin(ang + d / 6), *_st['c'], _st['th'], 'solid')
    def lin_reg(xl, yl, disp='center', row=11):
        n = len(xl)
        if n < 2 or n != len(yl): raise ValueError('lin_reg: need two lists of the same length')
        mx = sum(xl) / n; my = sum(yl) / n; sxx = sum((a - mx) ** 2 for a in xl)
        if sxx == 0: raise ValueError('lin_reg: x values are all equal')
        a = sum((p - mx) * (q - my) for p, q in zip(xl, yl)) / sxx; b = my - a * mx
        w = _st['w']; _seg(w[0], a * w[0] + b, w[1], a * w[1] + b)
        eq = 'y=%.4gx%+.4g' % (a, b); _regeq[0] = eq; text_at(row, eq, disp)
        return (a, b)
    def show_plot(): _emit('show')
    return _mod('ti_plotlib', locals())

def _mk_turtle():
    class Turtle:
        def __init__(s): s._reset(); _emit('clr_g', 255, 255, 255)
        def _reset(s):
            s.x = 0.0; s.y = 0.0; s.h = 0.0; s._down = True; s.c = (0, 0, 0); s.w = 1; s.spd = 6; s.vis = True; s.fl = None; s.fc = (0, 0, 0)
        def __call__(s, *a): return s
        def _px(s, x, y): return (_W / 2 + x, _H / 2 - y)
        def _move(s, nx, ny):
            if s._down:
                a = s._px(s.x, s.y); b = s._px(nx, ny); _emit('line', a[0], a[1], b[0], b[1], *s.c, s.w, 'solid')
            if s.fl is not None: s.fl.append((nx, ny))
            d = math.hypot(nx - s.x, ny - s.y); s.x, s.y = float(nx), float(ny)
            if s.spd: _sleep(min(0.25, d / (60.0 * s.spd)))
        def forward(s, d): r = math.radians(s.h); s._move(s.x + d * math.cos(r), s.y + d * math.sin(r))
        fd = forward
        def backward(s, d): s.forward(-d)
        bk = back = backward
        def left(s, a): s.h = (s.h + a) % 360
        lt = left
        def right(s, a): s.h = (s.h - a) % 360
        rt = right
        def goto(s, x, y=None):
            if y is None: x, y = x
            s._move(float(x), float(y))
        setposition = setpos = goto
        def setheading(s, a): s.h = a % 360
        seth = setheading
        def home(s): s.goto(0, 0); s.h = 0.0
        def penup(s): s._down = False
        pu = up = penup
        def pendown(s): s._down = True
        pd = down = pendown
        def pencolor(s, r, g=None, b=None): s.c = _col(r, g, b)
        color = pencolor
        def fillcolor(s, r, g=None, b=None): s.fc = _col(r, g, b)
        def pensize(s, w): s.w = max(1, int(w))
        width = pensize
        def speed(s, n=None):
            if n is None: return s.spd
            s.spd = max(0, min(10, int(n)))
        def circle(s, r, extent=360):
            steps = max(12, int(abs(extent) / 8)); ang = extent / steps
            seg = 2 * math.sin(math.radians(abs(ang)) / 2) * abs(r)
            turn = s.left if r > 0 else s.right
            for i in range(steps): turn(ang / 2); s.forward(seg); turn(ang / 2)
        def dot(s, size=5, *c):
            col = _col(*c) if c else s.c; p = s._px(s.x, s.y); _emit('circ', p[0], p[1], size / 2.0, *col, 1, 1)
        def write(s, text, *a): p = s._px(s.x, s.y); _emit('text', p[0], p[1], str(text), *s.c, 1)
        def begin_fill(s): s.fl = [(s.x, s.y)]
        def end_fill(s):
            if s.fl and len(s.fl) > 2:
                pts = [s._px(*q) for q in s.fl]; _emit('poly', [q[0] for q in pts], [q[1] for q in pts], *s.fc, 1, 1)
            s.fl = None
        def clear(s): _emit('clr_g', 255, 255, 255)
        def reset(s): s.clear(); s._reset()
        def hideturtle(s): s.vis = False
        ht = hideturtle
        def showturtle(s): s.vis = True
        st = showturtle
        def isdown(s): return s._down
        def position(s): return (s.x, s.y)
        pos = position
        def xcor(s): return s.x
        def ycor(s): return s.y
        def heading(s): return s.h
        def distance(s, x, y=None):
            if y is None: x, y = x
            return math.hypot(x - s.x, y - s.y)
        def done(s): _emit('show')
    return _mod('ce_turtl', {'turtle': Turtle(), 'Turtle': Turtle})

def _mk_hub(name):
    def f():
        m = types.ModuleType(name)
        def ga(attr): raise RuntimeError('%s: no TI-Innovator connected' % name)
        m.__getattr__ = ga
        return m
    return f
def _mk_casioplot():
    def set_pixel(x, y, color=(0, 0, 0)): _emit('px', float(x), float(y), *_col(color))
    def get_pixel(x, y): return (255, 255, 255)
    def draw_string(x, y, text, color=(0, 0, 0), size='medium'): _emit('text', float(x), float(y) + {'small': 7, 'medium': 9, 'large': 14}.get(str(size), 9), str(text), *_col(color), 2 if str(size) == 'large' else 1)
    def clear_screen(): _emit('clr_g', 255, 255, 255)
    def show_screen(): _emit('show')
    return _mod('casioplot', locals())
def _mk_turtle_std():
    T = _mk_turtle().Turtle(); m = types.ModuleType('turtle')
    for name in dir(T):
        if not name.startswith('_'): setattr(m, name, getattr(T, name))
    m.Turtle = type(T)
    return m
def _mk_mpl():
    p = _mk_plot(); st = {'auto': True, 'xs': [], 'ys': []}
    pp = types.ModuleType('matplotlib.pyplot')
    def axis(lim=None):
        if lim in ('off', 'on'): return
        if lim: p.window(*lim); st['auto'] = False
    def _prep(xs, ys):
        if st['auto'] and xs: p.auto_window(list(xs), list(ys))
    def plot(x, y=None, color='b'):
        if y is None: y = x; x = list(range(len(y)))
        if isinstance(x, (int, float)): x, y = [x], [y]
        _prep(x, y); p.color(*{'b': (0, 0, 255), 'r': (255, 0, 0), 'g': (0, 150, 0), 'k': (0, 0, 0), 'm': (255, 0, 255), 'c': (0, 160, 220), 'y': (200, 180, 0)}.get(str(color)[:1], (0, 0, 255)))
        if len(x) == 1: p.plot(x[0], y[0], 'o')
        else: p.plot(list(x), list(y), '.')
    def scatter(x, y): _prep(x, y); p.scatter(list(x), list(y), 'o')
    def text(x, y, s): p._emit_text(x, y, s) if hasattr(p, '_emit_text') else None
    def grid(on=True):
        if on: p.grid(1, 1, 'dot')
    def show(): p.axes('on'); p.show_plot()
    def bar(x, h, width=0.8):
        _prep(list(x) + [max(x) + width], [0] + list(h))
        for a, b in zip(x, h): p.line(a - width / 2, 0, a - width / 2, b); p.line(a - width / 2, b, a + width / 2, b); p.line(a + width / 2, b, a + width / 2, 0)
    def clf(): p.cls()
    p.cls()
    for k, v in dict(axis=axis, plot=plot, scatter=scatter, text=text, grid=grid, show=show, bar=bar, clf=clf, cla=clf).items(): setattr(pp, k, v)
    pkg = types.ModuleType('matplotlib'); pkg.pyplot = pp
    return pkg
_FACT = {'casioplot': _mk_casioplot, 'turtle': _mk_turtle_std, 'matplotlib': _mk_mpl, 'time': _mk_time, 'ti_system': _mk_system, 'ti_draw': _mk_draw, 'ti_plotlib': _mk_plot, 'ce_turtl': _mk_turtle, 'ti_hub': _mk_hub('ti_hub'), 'ti_rover': _mk_hub('ti_rover')}
_orig_import = builtins.__import__
def _imp(name, globals=None, locals=None, fromlist=(), level=0):
    mods = _G['mods']
    if name in mods: return mods[name]
    if name == 'matplotlib.pyplot':
        pkg = mods.get('matplotlib') or _FACT['matplotlib'](); mods['matplotlib'] = pkg
        return pkg.pyplot if fromlist else pkg
    if name in _FACT:
        m = _FACT[name](); mods[name] = m; return m
    if name in ('math', 'random', 'builtins', 'cmath'): return _orig_import(name, globals, locals, fromlist, level)
    raise ImportError("no module named '%s'" % name)
_B = dict(builtins.__dict__); _B['print'] = _print; _B['input'] = _input; _B['__import__'] = _imp
def _fmt(e):
    tb = [f for f in traceback.extract_tb(e.__traceback__) if f.filename in (_cur[0], '<shell>')]
    out = ['Traceback (most recent call last):'] + ['  File "%s", line %s, in %s' % (f.filename, f.lineno, f.name) for f in tb[-3:]]
    out.append('%s: %s' % (type(e).__name__, e) if str(e) else type(e).__name__)
    return '\n'.join(out)
def _run(code, answers, seed, lists, regeq, shell, fname):
    _ev.clear(); _ans[:] = list(answers); _ai[0] = 0; _simt[0] = 0.0; _esc[0] = 0; _cur[0] = fname
    _lists.clear(); _lists.update({str(k): list(v) for k, v in dict(lists).items()}); _regeq[0] = str(regeq)
    _t0[0] = _T.monotonic()
    if not shell or not _G['ns']:
        _G['mods'] = {}; _G['ns'] = {'__name__': '__main__', '__builtins__': _B}
    ns = _G['ns']
    random.seed(seed)
    start = _T.monotonic()
    def tr(frame, event, arg):
        if _T.monotonic() - start > 5: raise _Stop('stopped: ran over 5 seconds')
        return tr
    status, info = 'done', ''
    sys.settrace(tr)
    try:
        if shell:
            try: c = compile(code, '<shell>', 'eval')
            except SyntaxError: c = None
            if c is not None:
                r = eval(c, ns)
                if r is not None: _emit('out', repr(r) + '\n')
            else: exec(compile(code, '<shell>', 'exec'), ns)
        else: exec(compile(code, fname, 'exec'), ns)
    except _NeedInput as e: status, info = e.kind, e.prompt
    except _Stop as e: status, info = 'stop', str(e)
    except SyntaxError as e: status, info = 'error', 'Traceback (most recent call last):\n  File "%s", line %s\nSyntaxError: %s' % (fname if not shell else '<shell>', e.lineno, e.msg)
    except BaseException as e: status, info = 'error', _fmt(e)
    finally: sys.settrace(None)
    return [status, info, list(_ev)]
`;

  /* ---------- loading ---------- */
  let pyPromise = null, pyReady = null, pyErr = null;
  Ti84.pyBase = 'https://cdn.jsdelivr.net/npm/pyodide@314.0.8/';
  Ti84.pyLoad = function () {
    if (pyPromise) return pyPromise;
    pyErr = null;
    pyPromise = (async () => {
      let py = null, last = null;
      if (Ti84.pyLoader) py = await Ti84.pyLoader({ indexURL: Ti84.pyBase });
      else {
        const bases = [new URL('vendor/pyodide/', root.document.baseURI).href, Ti84.pyBase];   // the copy inside the museum first, then the CDN
        for (const base of bases) {
          try {
            if (!root.loadPyodide) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = base + 'pyodide.js'; s.onload = res; s.onerror = () => rej(new Error('could not download Python')); document.head.appendChild(s); });
            py = await root.loadPyodide({ indexURL: base }); break;
          } catch (e) { last = e; }
        }
        if (!py) throw last || new Error('could not start Python');
      }
      py.runPython(BOOT);
      pyReady = py; return py;
    })();
    pyPromise.catch((e) => { pyErr = (e && e.message) || 'could not start Python'; pyPromise = null; });
    return pyPromise;
  };
  Ti84.pyIsReady = () => !!pyReady;

  /* ---------- storage (scripts and TI-BASIC programs survive reloads) ---------- */
  const store = {
    get(k) { try { const v = root.localStorage && root.localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { if (root.localStorage) root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };
  const SAMPLES = {
    HELLO: ['print("Hello from Python!")', 'for i in range(1, 6):', '  print(i, i**2, i**3)', 'name = input("Your name? ")', 'print("Hi,", name)'],
    GUESS: ['from random import randint', 'n = randint(1, 20)', 'tries = 0', 'while True:', '  g = int(input("Guess 1-20: "))', '  tries += 1', '  if g < n:', '    print("Higher")', '  elif g > n:', '    print("Lower")', '  else:', '    print("Got it in", tries)', '    break'],
    SINE: ['import ti_plotlib as plt', 'from math import *', 'plt.cls()', 'plt.window(-6.28, 6.28, -1.5, 1.5)', 'plt.grid(1, 0.5, "dot")', 'plt.axes("on")', 'plt.color(0, 90, 220)', 'xs = [i / 10 for i in range(-62, 63)]', 'plt.plot(xs, [sin(x) for x in xs], ".")', 'plt.color(220, 40, 40)', 'plt.plot(xs, [cos(x) for x in xs], ".")', 'plt.color(0, 0, 0)', 'plt.title("sin and cos")', 'plt.show_plot()'],
    REGRESS: ['import ti_plotlib as plt', 'x = [1, 2, 3, 4, 5, 6]', 'y = [2.1, 3.9, 6.2, 7.8, 10.1, 12.2]', 'plt.cls()', 'plt.auto_window(x, y)', 'plt.axes("on")', 'plt.color(200, 0, 120)', 'plt.scatter(x, y, "o")', 'plt.color(0, 0, 0)', 'plt.lin_reg(x, y, "center", 11)', 'plt.show_plot()'],
    SHAPES: ['from ti_draw import *', 'clear()', 'set_color(0, 120, 255)', 'fill_rect(20, 20, 120, 60)', 'set_color(255, 90, 0)', 'fill_circle(230, 60, 40)', 'set_color(0, 160, 80)', 'fill_poly([40, 140, 90], [190, 190, 110])', 'set_pen("thick", "solid")', 'set_color(120, 0, 200)', 'draw_arc(180, 110, 100, 80, 0, 270)', 'set_color(0, 0, 0)', 'draw_text(170, 205, "ti_draw")', 'show_draw()'],
    BOUNCE: ['from ti_draw import *', 'from ti_system import *', 'import time', 'x, y, dx, dy = 40, 40, 6, 4', 'while not escape():', '  clear()', '  set_color(220, 0, 80)', '  fill_circle(x, y, 12)', '  x += dx', '  y += dy', '  if x < 12 or x > 308: dx = -dx', '  if y < 12 or y > 198: dy = -dy', '  time.sleep(0.03)'],
    SPIRAL: ['from ce_turtl import *', 't = turtle', 't.speed(9)', 'for i in range(72):', '  t.pencolor(i * 3, 90, 255 - i * 3)', '  t.forward(i * 2.6)', '  t.left(91)', 't.done()'],
    LISTS: ['from ti_system import *', 'data = [3, 1, 4, 1, 5, 9, 2, 6]', 'store_list("1", data)', 'store_list("2", sorted(data))', 'print("L1 and L2 stored")', 'print("mean", sum(data) / len(data))', 'print("Back to TI-OS: STAT EDIT")'],
  };

  /* ---------- keypad → text ---------- */
  const ALPHA_OF = { math: 'A', apps: 'B', prgm: 'C', inv: 'D', sin: 'E', cos: 'F', tan: 'G', '^': 'H', sq: 'I', ',': 'J', '(': 'K', ')': 'L', '/': 'M', log: 'N', 7: 'O', 8: 'P', 9: 'Q', '*': 'R', ln: 'S', 4: 'T', 5: 'U', 6: 'V', '-': 'W', sto: 'X', 1: 'Y', 2: 'Z', '+': '"', 0: ' ', '.': ':' };
  const KEYTEXT = { '+': '+', '-': '-', '*': '*', '/': '/', '^': '**', '(': '(', ')': ')', ',': ',', '.': '.', neg: '-', sq: '**2', sqrt: 'sqrt(', pi: 'pi', sin: 'sin(', cos: 'cos(', tan: 'tan(', asin: 'asin(', acos: 'acos(', atan: 'atan(', log: 'log10(', ln: 'log(', ex: 'exp(', tenx: '10**', inv: '**-1', sto: '=', ee: 'e', '{': '{', '}': '}', '[': '[', ']': ']', xt: 'x', quote: '"', colon: ':', space: ' ', econst: 'e', i: '1j', ans: '_' };
  const PYKEY = { right: 1, left: 2, up: 3, down: 4, enter: 5, clear: 9, del: 10, '+': 128, '-': 129, '*': 130, '/': 131, '^': 132, '(': 133, ')': 134, ',': 139, neg: 140, '.': 141, sto: 138, 'y=': 73, window: 72, zoom: 46, trace: 90, graph: 68, math: 50, sin: 183, cos: 185, tan: 187, sq: 189, ln: 191, log: 193, '2nd': 54, mode: 69, xt: 180, stat: 49, apps: 44, prgm: 45, vars: 53, inv: 182 };
  for (let d = 0; d <= 9; d++) PYKEY[d] = 142 + d;

  const S = (t) => t.split('|');   // snippet with cursor mark
  const FNS = [
    ['Func', ['def |():', 'return |', 'lambda |:']],
    ['Ctl', ['if |:', 'if |:\n  \nelse:\n  ', 'if |:\n  \nelif :\n  \nelse:\n  ', 'elif |:', 'else:', 'for i in range(|):', 'for i in range(|,):', 'for i in range(|,,):', 'for i in |:', 'while |:', 'break', 'continue', 'pass', 'try:\n  |\nexcept:\n  ']],
    ['Ops', ['==', '!=', '>', '>=', '<', '<=', ' and ', ' or ', 'not ', ' in ', '%', '//', 'True', 'False', 'None']],
    ['List', ['[|]', 'len(|)', 'max(|)', 'min(|)', '.append(|)', '.remove(|)', '.insert(|,)', '.index(|)', '.count(|)', '.pop()', '.sort()', '.reverse()', 'sorted(|)', 'sum(|)', 'list(|)', 'range(|)', '[x for x in |]']],
    ['Type', ['int(|)', 'float(|)', 'round(|,)', 'str(|)', 'abs(|)', 'bool(|)', 'type(|)', 'divmod(|,)', 'complex(|,)']],
    ['I/O', ['print(|)', 'input("|")', 'eval(|)', '"|"', '.format(|)', 'chr(|)', 'ord(|)']],
    ['Modul', ['from math import *', 'from random import *', 'import time', 'from ti_system import *', 'import ti_plotlib as plt', 'from ti_draw import *', 'from ce_turtl import *\nt = turtle']],
  ];
  const MODS = [
    ['math', ['sqrt(|)', 'sin(|)', 'cos(|)', 'tan(|)', 'asin(|)', 'acos(|)', 'atan(|)', 'atan2(|,)', 'exp(|)', 'log(|)', 'log10(|)', 'log2(|)', 'pow(|,)', 'floor(|)', 'ceil(|)', 'fabs(|)', 'trunc(|)', 'fmod(|,)', 'degrees(|)', 'radians(|)', 'pi', 'e']],
    ['random', ['random()', 'randint(|,)', 'uniform(|,)', 'choice(|)', 'randrange(|,,)', 'seed(|)']],
    ['time', ['time.sleep(|)', 'time.monotonic()']],
    ['system', ['disp_clr()', 'disp_at(|,"","left")', 'disp_wait()', 'wait_key()', 'escape()', 'store_list("|",)', 'recall_list("|")', 'recall_RegEQ()']],
    ['plotlib', ['plt.cls()', 'plt.window(|,,,)', 'plt.auto_window(|,)', 'plt.grid(1,1,"dot")', 'plt.axes("on")', 'plt.color(|,,)', 'plt.pen("thin","solid")', 'plt.plot(|,,"o")', 'plt.scatter(|,,"o")', 'plt.line(|,,,,"")', 'plt.lin_reg(|,,"center",11)', 'plt.title("|")', 'plt.labels("|","",12,2)', 'plt.text_at(|,"","left")', 'plt.show_plot()']],
    ['draw', ['clear()', 'set_color(|,,)', 'set_pen("|thin","solid")', 'draw_line(|,,,)', 'draw_rect(|,,,)', 'fill_rect(|,,,)', 'draw_circle(|,,)', 'fill_circle(|,,)', 'draw_text(|,,"")', 'draw_arc(|,,,,,)', 'draw_poly(|,)', 'fill_poly(|,)', 'plot_xy(|,,1)', 'set_window(|,,,)', 'get_screen_dim()', 'show_draw()']],
    ['turtle', ['t.forward(|)', 't.backward(|)', 't.left(|)', 't.right(|)', 't.goto(|,)', 't.setheading(|)', 't.circle(|)', 't.penup()', 't.pendown()', 't.pencolor(|,,)', 't.pensize(|)', 't.speed(|)', 't.dot(|)', 't.write("|")', 't.begin_fill()', 't.end_fill()', 't.home()', 't.done()']],
  ];

  /* ---------- state ---------- */
  P.hasPython = function () { return !!this.color; };
  P.pyState = function () {
    if (!this.py) {
      const saved = store.get('museum.py.files');
      this.py = { scr: 'files', sel: 0, files: saved || JSON.parse(JSON.stringify(SAMPLES)), ed: null, out: [''], buf: '', hist: [], hi: -1, km: '#', clip: null, view: 'text', gfx: null, play: null, menu: null, loading: false, pending: null, note: '', nbuf: '' };
    }
    return this.py;
  };
  P.persist = function () {
    if (this.py) store.set('museum.py.files', this.py.files);
    if (Object.prototype.hasOwnProperty.call(this, '_progs')) store.set('museum.ti84.progs', this._progs);
  };
  const progsDesc = Object.getOwnPropertyDescriptor(P, 'progs');
  Object.defineProperty(P, 'progs', {
    get() { if (!Object.prototype.hasOwnProperty.call(this, '_progs')) this._progs = store.get('museum.ti84.progs') || {}; return this._progs; },
    set(v) { this._progs = v; }, configurable: true,
  });
  void progsDesc;
  P.pyNames = function () { return Object.keys(this.py.files).sort(); };
  P.pyOpen = function () { this.pyState(); this.screen = 'py'; this.menu = null; if (this.py.scr === 'newname') this.py.scr = 'files'; };

  /* ---------- APPS menu and Evo icon ---------- */
  const menusBase = P.menus;
  P.menus = function () {
    const m = menusBase.call(this);
    if (m.APPS) {
      m.APPS[0].items = m.APPS[0].items.filter((it) => it.label !== 'Python' || this.hasPython()).map((it) => (it.label === 'Python' ? { label: 'Python App', act: () => this.pyOpen() } : it.label === 'Finance…' ? it : { label: it.label, act: () => { this.notice = it.label + ' arrives in the next round'; this.screen = 'home'; } }));
    }
    return m;
  };

  /* ---------- key routing ---------- */
  const keyBase = P.key, pressBase = P.press, renderBase = P.render, tickBase = P.tick;
  P.key = function (k) {
    if (k === 'python' && this.hasPython()) return this.pyOpen();
    if (this.screen === 'py' && !this.menu) return this.pyKey(k);
    return keyBase.call(this, k);
  };
  P.press = function (k) {
    if (this.screen === 'py' && this.power && k === 'on' && this.py && (this.py.play || this.py.loading)) { this.pyFinish('KeyboardInterrupt'); this.render(); return; }
    return pressBase.call(this, k);
  };
  P.render = function () {
    if (this.screen === 'py' && this.power && !this.err && !this.menu) return this.pyRender();
    return renderBase.call(this);
  };
  P.tick = function () {
    if (this.py && this.screen === 'py' && (this.py.loading || this.py.play)) { const r = this.pyTick(); this.render(); return r; }
    return tickBase.call(this);
  };
  P.textMode = function () {
    const py = this.py;
    if (this.screen !== 'py' || !py || py.menu) return false;
    if (py.play) return py.play.wait === 'input';
    return ['edit', 'shell', 'newname'].includes(py.scr);
  };
  P.pyChar = function (k) {   // text produced by a keypad key, or null
    const py = this.py;
    if (k.startsWith('T:')) return k.slice(2);
    if (k.startsWith('L:')) { const c = k.slice(2); return c === 'θ' ? null : py.km === 'A' ? c : c.toLowerCase(); }
    if (py.km !== '#' && ALPHA_OF[k] !== undefined) { const c = ALPHA_OF[k]; return py.km === 'A' ? c : c.toLowerCase(); }
    if (/^[0-9]$/.test(k)) return k;
    return KEYTEXT[k] !== undefined ? KEYTEXT[k] : null;
  };
  const SOFT = ['y=', 'window', 'zoom', 'trace', 'graph'];
  P.pyKey = function (k) {
    const py = this.py;
    py.note = '';
    if (py.menu) return this.pyMenuKey(k);
    if (py.play || py.loading) return this.pyPlayKey(k);
    if (k === 'quit') { this.persist(); this.screen = 'home'; return; }
    if (k === 'home' && this.model === 'evo') { this.persist(); this.screen = 'evohome'; return; }
    const f = SOFT.indexOf(k);
    if (py.scr === 'files') return this.pyFilesKey(k, f);
    if (py.scr === 'newname') return this.pyNameKey(k);
    if (py.scr === 'edit') return this.pyEditKey(k, f);
    if (py.scr === 'shell') return this.pyShellKey(k, f);
  };
  P.pyFilesKey = function (k, f) {
    const py = this.py, names = this.pyNames();
    if (k === 'down') py.sel = Math.min(names.length - 1, py.sel + 1);
    else if (k === 'up') py.sel = Math.max(0, py.sel - 1);
    else if (f === 0 || (k === 'enter' && names.length)) { if (names[py.sel]) this.pyRunFile(names[py.sel]); }
    else if (f === 1) { if (names[py.sel]) this.pyEdit(names[py.sel]); }
    else if (f === 2) { py.scr = 'newname'; py.nbuf = ''; }
    else if (f === 3) { py.scr = 'shell'; }
    else if (f === 4) {
      const n = names[py.sel];
      py.menu = { tabs: [['Manage', [
        { label: 'Delete ' + (n || ''), act: () => { if (n) { delete py.files[n]; py.sel = Math.max(0, py.sel - 1); this.persist(); } } },
        { label: 'Duplicate ' + (n || ''), act: () => { if (n) { let c = n.slice(0, 6) + '2', j = 2; while (py.files[c]) c = n.slice(0, 6) + (++j); py.files[c] = py.files[n].slice(); this.persist(); } } },
        { label: 'Restore sample scripts', act: () => { Object.assign(py.files, JSON.parse(JSON.stringify(SAMPLES))); this.persist(); } },
        { label: 'Python version', act: () => { py.note = pyReady ? 'CPython ' + pyReady.runPython('import sys; sys.version.split()[0]') : 'Python loads on first Run'; } },
      ]]], tab: 0, sel: 0, top: 0 };
    }
  };
  P.pyNameKey = function (k) {
    const py = this.py;
    let c = this.pyChar(k);
    if (c && k.startsWith('L:') === false && !k.startsWith('T:') && !/^[0-9]$/.test(k) && !(py.km !== '#' && ALPHA_OF[k])) c = null;
    if (c) {
      c = c.toUpperCase().replace(/[^A-Z0-9_]/g, '');
      for (const ch of c) if (py.nbuf.length < 8 && (py.nbuf.length || /[A-Z_]/.test(ch))) py.nbuf += ch;
      return;
    }
    if (k === 'del' || k === 'bksp') py.nbuf = py.nbuf.slice(0, -1);
    else if (k === 'enter' && py.nbuf) {
      if (py.files[py.nbuf]) { py.note = py.nbuf + ' already exists'; return; }
      py.files[py.nbuf] = ['']; this.persist(); this.pyEdit(py.nbuf);
    } else if (k === 'clear' || k === 'graph') py.scr = 'files';
  };
  P.pyEdit = function (name) { const py = this.py; py.scr = 'edit'; py.ed = { name, line: 0, pos: 0, top: 0, left: 0 }; if (!py.files[name].length) py.files[name].push(''); };
  P.pyInsert = function (text, raw) {   // into the editor (may contain \n and, unless raw, a | cursor mark)
    const py = this.py, e = py.ed, L = py.files[e.name];
    let cur = raw ? -1 : text.indexOf('|'); if (cur < 0) cur = text.length; else text = text.slice(0, cur) + text.slice(cur + 1);
    const base = L[e.line].match(/^ */)[0];
    const parts = text.split('\n');
    const head = L[e.line].slice(0, e.pos), tail = L[e.line].slice(e.pos);
    let cl = e.line, cp = e.pos, off = 0;
    const lines = parts.map((p, j) => (j === 0 ? head + p : base + p));
    lines[lines.length - 1] += tail;
    L.splice(e.line, 1, ...lines);
    // cursor
    for (let j = 0; j < parts.length; j++) { const len = parts[j].length + 1; if (cur < off + len) { cl = e.line + j; cp = (j === 0 ? head.length : base.length) + (cur - off); break; } off += len; }
    e.line = cl; e.pos = cp;
  };
  P.pyEditKey = function (k, f) {
    const py = this.py, e = py.ed, L = py.files[e.name];
    if (f === 0) return this.pyOpenMenu(FNS, (t) => this.pyInsert(t));
    if (f === 1) { py.km = py.km === '#' ? 'a' : py.km === 'a' ? 'A' : '#'; return; }
    if (f === 2) {
      return void (py.menu = { tabs: [['Tools', [
        { label: 'Indent ▶', act: () => { L[e.line] = '  ' + L[e.line]; e.pos += 2; } },
        { label: 'Indent ◀', act: () => { const n = Math.min(2, L[e.line].match(/^ */)[0].length); L[e.line] = L[e.line].slice(n); e.pos = Math.max(0, e.pos - n); } },
        { label: 'Insert line above', act: () => { L.splice(e.line, 0, ''); e.pos = 0; } },
        { label: 'Cut line', act: () => { py.clip = L[e.line]; if (L.length > 1) L.splice(e.line, 1); else L[0] = ''; e.line = Math.min(e.line, L.length - 1); e.pos = 0; } },
        { label: 'Copy line', act: () => { py.clip = L[e.line]; } },
        { label: 'Paste line below', act: () => { if (py.clip !== null) { L.splice(e.line + 1, 0, py.clip); e.line++; e.pos = 0; } } },
        { label: 'Go to first line', act: () => { e.line = 0; e.pos = 0; } },
        { label: 'Go to last line', act: () => { e.line = L.length - 1; e.pos = L[e.line].length; } },
      ]]], tab: 0, sel: 0, top: 0 });
    }
    if (f === 3) { this.persist(); return this.pyRunFile(e.name); }
    if (f === 4) { this.persist(); py.scr = 'files'; return; }
    if (k === 'math' && py.km === '#') return this.pyOpenMenu(MODS, (t) => this.pyInsert(t));
    if (k === 'test' || k === 'angle') return this.pyOpenMenu([FNS[2]], (t) => this.pyInsert(t));
    const line = L[e.line];
    switch (k) {
      case 'enter': { const head = line.slice(0, e.pos), tail = line.slice(e.pos); let ind = head.match(/^ */)[0]; if (/:\s*$/.test(head)) ind += '  '; L[e.line] = head; L.splice(e.line + 1, 0, ind + tail.replace(/^ +/, '')); e.line++; e.pos = ind.length; return; }
      case 'up': e.line = Math.max(0, e.line - 1); e.pos = Math.min(e.pos, L[e.line].length); return;
      case 'down': e.line = Math.min(L.length - 1, e.line + 1); e.pos = Math.min(e.pos, L[e.line].length); return;
      case 'left': if (e.pos > 0) e.pos--; else if (e.line > 0) { e.line--; e.pos = L[e.line].length; } return;
      case 'right': if (e.pos < line.length) e.pos++; else if (e.line < L.length - 1) { e.line++; e.pos = 0; } return;
      case 'bol': e.pos = 0; return;
      case 'eol': e.pos = line.length; return;
      case 'clear': L[e.line] = line.match(/^ */)[0]; e.pos = L[e.line].length; return;
      case 'del':
        if (e.pos < line.length) L[e.line] = line.slice(0, e.pos) + line.slice(e.pos + 1);
        else if (e.line + 1 < L.length) { L[e.line] = line + L[e.line + 1]; L.splice(e.line + 1, 1); }
        return;
      case 'bksp':
        if (e.pos > 0) { const sp = /^ +$/.test(line.slice(0, e.pos)) ? Math.min(2, e.pos - (Math.ceil(e.pos / 2) - 1) * 2) : 1; L[e.line] = line.slice(0, e.pos - sp) + line.slice(e.pos); e.pos -= sp; }
        else if (e.line > 0) { e.pos = L[e.line - 1].length; L[e.line - 1] += line; L.splice(e.line, 1); e.line--; }
        return;
    }
    const c = this.pyChar(k);
    if (c !== null) { if (c === '\n') return this.pyEditKey('enter', -1); this.pyInsert(c, true); }
  };
  P.pyShellKey = function (k, f) {
    const py = this.py;
    if (f === 0) return this.pyOpenMenu(FNS, (t) => { py.buf += t.split('\n')[0].replace('|', ''); });
    if (f === 1) { py.km = py.km === '#' ? 'a' : py.km === 'a' ? 'A' : '#'; return; }
    if (f === 2) {
      return void (py.menu = { tabs: [['Tools', [
        { label: 'Clear screen', act: () => { py.out = ['']; } },
        { label: 'Reinitialize shell', act: () => { py.out = ['>>> # Shell Reinitialized', '']; if (pyReady) pyReady.runPython("_G['ns'] = {}"); } },
        { label: 'Vars (names defined)', act: () => { this.pyShellRun('print(sorted(k for k in globals() if not k.startswith("_")))', true); } },
      ]]], tab: 0, sel: 0, top: 0 });
    }
    if (f === 3) { const n = (py.ed && py.files[py.ed.name]) ? py.ed.name : this.pyNames()[py.sel]; if (n) this.pyEdit(n); return; }
    if (f === 4) { py.scr = 'files'; return; }
    if (k === 'math' && py.km === '#') return this.pyOpenMenu(MODS, (t) => { py.buf += t.split('\n')[0].replace('|', ''); });
    if (k === 'enter') { if (py.buf.trim()) this.pyShellRun(py.buf); else py.out.push(''); py.buf = ''; py.hi = -1; return; }
    if (k === 'up') { if (py.hist.length) { py.hi = py.hi < 0 ? py.hist.length - 1 : Math.max(0, py.hi - 1); py.buf = py.hist[py.hi]; } return; }
    if (k === 'down') { if (py.hi >= 0) { py.hi++; if (py.hi >= py.hist.length) { py.hi = -1; py.buf = ''; } else py.buf = py.hist[py.hi]; } return; }
    if (k === 'del' || k === 'bksp') { py.buf = py.buf.slice(0, -1); return; }
    if (k === 'clear') { py.buf = ''; return; }
    const c = this.pyChar(k); if (c !== null && c !== '\n') py.buf += c;
  };
  P.pyOpenMenu = function (tabs, ins) {
    this.py.menu = { tabs: tabs.map(([n, items]) => [n, items.map((t) => ({ label: t.replace(/\n/g, '⏎').replace('|', ''), act: () => ins(t) }))]), tab: 0, sel: 0, top: 0 };
  };
  P.pyMenuKey = function (k) {
    const py = this.py, m = py.menu, items = m.tabs[m.tab][1];
    const R = 9;
    if (k === 'right' && m.tabs.length > 1) { m.tab = (m.tab + 1) % m.tabs.length; m.sel = 0; m.top = 0; }
    else if (k === 'left' && m.tabs.length > 1) { m.tab = (m.tab + m.tabs.length - 1) % m.tabs.length; m.sel = 0; m.top = 0; }
    else if (k === 'down') m.sel = (m.sel + 1) % items.length;
    else if (k === 'up') m.sel = (m.sel + items.length - 1) % items.length;
    else if (k === 'enter' || /^[1-9]$/.test(k)) { const it = items[k === 'enter' ? m.sel : +k - 1]; if (it) { py.menu = null; it.act(); } return; }
    else if (['clear', 'quit', 'y=', 'window', 'zoom', 'trace', 'graph'].includes(k)) { py.menu = null; return; }
    if (m.sel < m.top) m.top = m.sel; if (m.sel >= m.top + R) m.top = m.sel - R + 1;
  };

  /* ---------- running ---------- */
  P.pyRunFile = function (name) {
    const py = this.py;
    py.scr = 'shell'; py.lastRun = name;
    if (py.out[py.out.length - 1] !== '') py.out.push('');
    py.out.pop(); py.out.push('>>> # Shell Reinitialized', '>>> # Running ' + name, '');
    this.pyStart(py.files[name].join('\n'), name + '.py', false);
  };
  P.pyShellRun = function (cmd, quiet) {
    const py = this.py;
    if (!quiet) { py.hist.push(cmd); if (py.hist.length > 30) py.hist.shift(); }
    if (py.out[py.out.length - 1] !== '') py.out.push('');
    py.out[py.out.length - 1] = '>>> ' + cmd; py.out.push('');
    this.pyStart(cmd, '<shell>', true);
  };
  P.pyStart = function (code, name, shell) {
    const py = this.py;
    const go = () => {
      py.play = { code, name, shell, seed: Math.floor(Math.random() * 1e9), answers: [], i: 0, wakeAt: 0, wait: null, events: [], status: '', info: '' };
      py.view = 'text'; py.gfx = null;
      this.pyExecPlay();
    };
    this.running = true;
    if (pyReady) { go(); this.pyTick(); return; }
    py.loading = true; py.pending = go; py.out[py.out.length - 1] = 'Starting Python…'; py.out.push('');
    Ti84.pyLoad().catch(() => {});
  };
  P.pyExecPlay = function () {
    const p = this.py.play, py = pyReady;
    const lists = {}; for (let n = 1; n <= 6; n++) lists[n] = (this.c.L && this.c.L[n]) ? this.c.L[n].slice() : [];
    const run = py.globals.get('_run');
    const a = py.toPy(p.answers), l = py.toPy(lists);
    let r;
    try { r = run(p.code, a, p.seed, l, '', p.shell, p.name); } finally { a.destroy(); l.destroy(); run.destroy(); }
    const out = r.toJs(); r.destroy();
    p.status = out[0]; p.info = out[1]; p.events = out[2]; p.wait = null;
    this.running = true;
  };
  P.pyTick = function () {
    const py = this.py;
    if (py.loading) {
      if (pyReady) { py.loading = false; py.out.splice(py.out.length - 2, 1); const go = py.pending; py.pending = null; if (go) go(); }
      else if (pyErr) { py.loading = false; py.pending = null; py.out[py.out.length - 2] = 'Python could not load (' + pyErr + '). Check the connection and Run again.'; this.running = false; return false; }
      else return true;
    }
    const p = py.play;
    if (!p) { this.running = false; return false; }
    if (p.wait) { this.running = false; return false; }
    const now = Date.now();
    if (now < p.wakeAt && !Ti84.pyFast) return true;
    let n = 0;
    while (p.i < p.events.length) {
      const r = this.pyApply(p.events[p.i++]);
      if (p.wait || (r === 'sleep' && !Ti84.pyFast)) break;
      if (++n % 400 === 0 && Date.now() - now > 14) break;
    }
    if (p.i >= p.events.length && !p.wait && (Ti84.pyFast || Date.now() >= p.wakeAt)) this.pyEnd();
    const more = !!(py.play && !py.play.wait);
    this.running = more; return more;
  };
  P.pyEnd = function () {
    const py = this.py, p = py.play;
    if (p.status === 'input') { p.wait = 'input'; py.ibuf = ''; return; }
    if (p.status === 'key') { p.wait = 'key'; return; }
    if (p.status === 'done' && py.view === 'gfx') { p.wait = 'end'; return; }
    this.pyFinish(p.status === 'error' ? p.info : p.status === 'stop' ? '[' + p.info + ']' : '');
  };
  P.pyFinish = function (msg) {
    const py = this.py;
    if (msg) { if (py.out[py.out.length - 1] !== '') py.out.push(''); py.out.pop(); py.out.push(...msg.split('\n'), ''); }
    py.play = null; py.loading = false; py.pending = null; py.view = 'text'; py.scr = 'shell'; this.running = false;
    if (py.out.length > 300) py.out = py.out.slice(-300);
  };
  P.pyPlayKey = function (k) {
    const py = this.py, p = py.play;
    if (!p) return;
    if (k === 'quit' && !p.wait) return this.pyFinish('');
    if (p.wait === 'input') {
      if (k === 'enter') { const v = py.ibuf; py.out[py.out.length - 1] += v; py.out.push(''); p.answers.push(v); py.ibuf = ''; this.pyRerun(); return; }
      if (k === 'del' || k === 'bksp') { py.ibuf = py.ibuf.slice(0, -1); return; }
      if (k === 'clear') { py.ibuf = ''; return; }
      if (k === 'quit') return this.pyFinish('KeyboardInterrupt');
      const c = this.pyChar(k); if (c !== null && c !== '\n') py.ibuf += c;
      return;
    }
    if (p.wait === 'key') { const code = PYKEY[k] || 0; if (!code) return; p.answers.push(code); this.pyRerun(); return; }
    if (p.wait === 'show' || p.wait === 'wait') { if (['clear', 'enter', 'quit'].includes(k)) { p.wait = null; if (p.waitWas !== 'wait') py.view = 'text'; this.running = true; } return; }
    if (p.wait === 'end') { if (['clear', 'enter', 'quit'].includes(k)) this.pyFinish(''); return; }
    if (k === 'clear') this.pyFinish('');   // like escape(): stop the loop
  };
  P.pyRerun = function () { this.pyExecPlay(); this.running = true; };

  /* ---------- applying recorded events ---------- */
  P.pyOut = function (s) {
    const py = this.py, parts = String(s).split('\n');
    py.out[py.out.length - 1] += parts[0];
    for (let j = 1; j < parts.length; j++) py.out.push(parts[j]);
  };
  let ROWS = 11, COLS = 26;
  P.pyDims = function () { ROWS = Math.max(3, Math.min(14, this.rows - 1)); COLS = Math.max(16, Math.min(34, this.cols)); };
  P.pyApply = function (ev) {
    this.pyDims();
    const py = this.py, p = py.play, T = this.top, k = ev[0];
    switch (k) {
      case 'out': this.pyOut(ev[1]); return;
      case 'clr': py.out = ['']; py.view = 'text'; return;
      case 'at': {
        const row = Math.max(1, Math.min(ROWS, ev[1] | 0)); let s = String(ev[2]).slice(0, COLS);
        const al = ev[3]; s = al === 'center' ? ' '.repeat(Math.floor((COLS - s.length) / 2)) + s : al === 'right' ? s.padStart(COLS) : s;
        while (py.out.length < ROWS) py.out.unshift('');
        py.out[py.out.length - ROWS + row - 1] = s; py.view = 'text'; return;
      }
      case 'wait': p.wait = 'wait'; p.waitWas = 'wait'; return;
      case 'show': p.wait = 'show'; p.waitWas = 'show'; return;
      case 'sleep': p.wakeAt = Date.now() + ev[1] * 1000; return 'sleep';
      case 'store': { const n = parseInt(ev[1], 10); if (n >= 1 && n <= 6 && this.c.L) this.c.L[n] = ev[2].slice(); return; }
    }
    // drawing
    if (!py.gfx) { py.gfx = new Uint8ClampedArray(this.W * this.H * 4); py.gfx.fill(255); }
    py.view = 'gfx';
    const fb = this.fb; this.fb = py.gfx;
    try {
      const c = (j) => [ev[j], ev[j + 1], ev[j + 2]];
      switch (k) {
        case 'clr_g': this.rect(0, T, this.W, this.H - T, c(1)); break;
        case 'px': this.px(ev[1], ev[2] + T, c(3)); break;
        case 'line': this.gLine(ev[1], ev[2] + T, ev[3], ev[4] + T, c(5), ev[8], ev[9]); break;
        case 'rect': { const [x, y, w, h] = [ev[1], ev[2] + T, ev[3], ev[4]]; if (ev[8]) this.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h), c(5)); else { const col = c(5), th = ev[9]; this.gLine(x, y, x + w, y, col, th); this.gLine(x + w, y, x + w, y + h, col, th); this.gLine(x + w, y + h, x, y + h, col, th); this.gLine(x, y + h, x, y, col, th); } break; }
        case 'circ': this.gCirc(ev[1], ev[2] + T, ev[3], c(4), ev[7], ev[8]); break;
        case 'arc': this.gArc(ev[1], ev[2] + T, ev[3], ev[4], ev[5], ev[6], c(7), ev[10]); break;
        case 'poly': this.gPoly(ev[1], ev[2].map((y) => y + T), c(3), ev[6], ev[7]); break;
        case 'text': { const sc = ev[7] || 1; this.textPx(Math.round(ev[1]), Math.round(ev[2] + T - 7 * sc), String(ev[3]), c(4), sc); break; }
        case 'mark': this.gMark(ev[1], ev[2] + T, ev[3], c(4)); break;
      }
    } finally { this.fb = fb; }
  };
  P.gLine = function (x0, y0, x1, y1, col, th = 1, sty = 'solid') {
    const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy), 1), t = Math.max(1, th | 0), o = Math.floor((t - 1) / 2);
    for (let k = 0; k <= n; k++) {
      if (sty === 'dotted' && k % 3) continue;
      if (sty === 'dashed' && k % 10 >= 6) continue;
      const x = Math.round(x0 + dx * k / n), y = Math.round(y0 + dy * k / n);
      if (t > 1) this.rect(x - o, y - o, t, t, col); else this.px(x, y, col);
    }
  };
  P.gCirc = function (cx, cy, r, col, fill, th = 1) {
    if (fill) { for (let dy = -Math.floor(r); dy <= r; dy++) { const w = Math.sqrt(Math.max(0, r * r - dy * dy)); for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) this.px(x, cy + dy, col); } return; }
    const n = Math.max(24, Math.ceil(2 * Math.PI * r * 1.5)); let px = null;
    for (let k = 0; k <= n; k++) { const a = 2 * Math.PI * k / n, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); if (px) this.gLine(px[0], px[1], x, y, col, th); px = [x, y]; }
  };
  P.gArc = function (x, y, w, h, start, ext, col, fill) {
    const cx = x + w / 2, cy = y + h / 2, rx = w / 2, ry = h / 2, n = Math.max(24, Math.ceil(Math.abs(ext) / 360 * Math.PI * (rx + ry) * 1.5));
    let prev = null;
    for (let k = 0; k <= n; k++) {
      const a = (start + ext * k / n) * Math.PI / 180, X = cx + rx * Math.cos(a), Y = cy - ry * Math.sin(a);
      if (fill) this.gLine(cx, cy, X, Y, col); else if (prev) this.gLine(prev[0], prev[1], X, Y, col);
      prev = [X, Y];
    }
  };
  P.gPoly = function (xs, ys, col, fill, th = 1) {
    const n = Math.min(xs.length, ys.length); if (n < 2) return;
    if (fill && n > 2) {
      const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
      for (let y = y0; y <= y1; y++) {
        const X = [];
        for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = ys[i], b = ys[j]; if ((a <= y && b > y) || (b <= y && a > y)) X.push(xs[i] + (y - a) / (b - a) * (xs[j] - xs[i])); }
        X.sort((p, q) => p - q);
        for (let k = 0; k + 1 < X.length; k += 2) for (let x = Math.round(X[k]); x <= Math.round(X[k + 1]); x++) this.px(x, y, col);
      }
      return;
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (j === 0 && fill === 0 && n < 3) break; this.gLine(xs[i], ys[i], xs[j], ys[j], col, th); }
  };
  P.gMark = function (x, y, m, col) {
    x = Math.round(x); y = Math.round(y);
    if (m === '.') return this.px(x, y, col);
    if (m === '+') { this.gLine(x - 3, y, x + 3, y, col); this.gLine(x, y - 3, x, y + 3, col); return; }
    if (m === 'x') { this.gLine(x - 3, y - 3, x + 3, y + 3, col); this.gLine(x - 3, y + 3, x + 3, y - 3, col); return; }
    this.gCirc(x, y, 2.4, col, 1);
  };

  /* ---------- drawing the app ---------- */
  P.pyStatusBar = function () {
    const py = this.py;
    if (!this.color) return;
    this.rect(0, 0, this.W, this.top - 2, [228, 232, 238]);
    const where = py.play ? (py.play.wait === 'input' ? 'INPUT' : py.play.wait ? 'PAUSED' : 'RUNNING') : py.loading ? 'LOADING' : { files: 'FILES', edit: 'EDITOR', shell: 'SHELL', newname: 'NEW FILE' }[py.scr];
    this.textPx(4, 5, 'PYTHON  ' + where, [40, 60, 120]);
    const right = (this.shift ? (this.shift === 'alpha' ? 'A ' : '2nd ') : '') + (['edit', 'shell'].includes(py.scr) && !py.play ? '[' + py.km + ']' : '');
    this.textPx(this.W - 6 * right.length - 6, 5, right, [40, 60, 120]);
    if (py.play && !py.play.wait) this.rect(this.W - 10, 5, 6, 8, [200, 40, 40]);
  };
  P.pySoft = function (labels) {
    if (this.appSoft && (!this.color || this.cg)) return this.appSoft(labels);
    const y = this.H - 18, w = this.W / 5;
    this.rect(0, y, this.W, 18, [36, 56, 104]);
    labels.forEach((l, j) => { if (!l) return; const x = Math.round(j * w); if (j) this.rect(x, y + 2, 1, 14, [120, 140, 180]); this.textPx(Math.round(x + (w - 6 * l.length) / 2), y + 6, l, [255, 255, 255]); });
  };
  const KW = new Set('False None True and as assert break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
  P.pyLine = function (row, s, left, cursor) {   // syntax-coloured editor line
    const cols = []; let inS = null, cm = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (cm) { cols.push([30, 140, 60]); continue; }
      if (inS) { cols.push([190, 90, 0]); if (ch === inS) inS = null; continue; }
      if (ch === '#') { cm = true; cols.push([30, 140, 60]); continue; }
      if (ch === '"' || ch === "'") { inS = ch; cols.push([190, 90, 0]); continue; }
      cols.push(null);
    }
    s.replace(/[A-Za-z_][A-Za-z0-9_]*/g, (w, at) => { if (KW.has(w) && !cols[at]) for (let j = 0; j < w.length; j++) cols[at + j] = [0, 80, 200]; return w; });
    for (let c = 0; c < COLS; c++) {
      const i = left + c, ch = s[i] || ' ';
      if (i === cursor) this.text(c, row, ch, { inv: true });
      else if (ch !== ' ') this.text(c, row, ch, { fg: cols[i] || this.ink() });
    }
  };
  P.pyRender = function () {
    const py = this.py;
    this.pyDims();
    this.clear();
    if (py.view === 'gfx' && py.gfx && py.play) { this.fb.set(py.gfx); this.pyStatusBar(); return; }
    this.pyStatusBar();
    if (py.menu) return this.pyDrawMenu();
    if (py.scr === 'files' || py.scr === 'newname') {
      const names = this.pyNames();
      this.text(0, 0, 'PYTHON APP: SCRIPTS'.padEnd(COLS), { inv: true });
      const top = Math.max(0, py.sel - 8);
      names.slice(top, top + 9).forEach((n, j) => { const i = top + j, sel = i === py.sel; this.text(0, j + 1, ((sel ? '▶' : ' ') + n).padEnd(11) + (py.files[n].length + ' lines').padStart(COLS - 11), { inv: sel }); });
      if (!names.length) this.text(1, 2, 'No scripts: press New');
      if (py.scr === 'newname') {
        this.rect(16, 70, this.W - 32, 70, [36, 56, 104]); this.rect(19, 73, this.W - 38, 64, [255, 255, 255]);
        this.textPx(28, 82, 'New script name (A-Z, 0-9):', [36, 56, 104]);
        this.textPx(28, 102, py.nbuf, [0, 0, 0], 2); this.rect(28 + 12 * py.nbuf.length, 100, 10, 16, [0, 0, 0]);
        this.textPx(28, 124, 'ENTER = OK   CLEAR = cancel', [90, 90, 90]);
      }
      if (py.note) this.textPx(4, this.H - 30, py.note, [190, 30, 30]);
      else this.textPx(4, this.H - 30, 'Scripts are saved in this browser', [110, 110, 110]);
      return this.pySoft(['Run', 'Edit', 'New', 'Shell', 'Manage']);
    }
    if (py.scr === 'edit') {
      const e = py.ed, L = py.files[e.name], R = ROWS - 1;
      if (e.line < e.top) e.top = e.line; if (e.line >= e.top + R) e.top = e.line - R + 1;
      if (e.pos < e.left) e.left = e.pos; if (e.pos >= e.left + COLS) e.left = e.pos - COLS + 1;
      const head = ('EDITOR: ' + e.name).padEnd(COLS - 8) + ('Ln ' + (e.line + 1)).padStart(8);
      this.text(0, 0, head.slice(0, COLS), { inv: true });
      for (let j = 0; j < R; j++) { const i = e.top + j; if (i >= L.length) break; this.pyLine(j + 1, L[i], e.left, i === e.line ? e.pos : -1); }
      return this.pySoft(['Fns…', 'a A #', 'Tools', 'Run', 'Files']);
    }
    // shell (also while a script prints or waits for input)
    const rows = [];
    py.out.forEach((ln, j) => {
      let s = ln;
      if (j === py.out.length - 1) {
        if (py.play && py.play.wait === 'input') s += py.ibuf + '\u0001';
        else if (!py.play && !py.loading && py.scr === 'shell') { if (s) { rows.push(...wrap(s)); s = ''; } s = '>>> ' + py.buf + '\u0001'; }
        else if (!s) return;
      }
      rows.push(...wrap(s));
    });
    const R = ROWS, vis = rows.slice(-R);
    vis.forEach((s, j) => {
      const cur = s.indexOf('\u0001'); const t = s.replace('\u0001', '');
      const err = /^(Traceback|  File |[A-Za-z]*Error|KeyboardInterrupt|\[stopped)/.test(t);
      this.text(0, j, t.slice(0, COLS), { fg: err ? [190, 30, 30] : this.ink() });
      if (cur >= 0) this.text(cur, j, ' ', { inv: true });
    });
    if (py.play && py.play.wait === 'key') this.textPx(4, this.H - 30, 'waiting for a key (wait_key)', [110, 110, 110]);
    if (py.play && (py.play.wait === 'wait')) this.textPx(4, this.H - 30, 'paused: press CLEAR (disp_wait)', [110, 110, 110]);
    if (!py.play && !py.loading) this.pySoft(['Fns…', 'a A #', 'Tools', 'Editor', 'Files']);
    function wrap(s) { const out = [], n = Math.max(1, Math.ceil(s.length / COLS)); for (let i = 0; i < n; i++) out.push(s.slice(i * COLS, (i + 1) * COLS)); return out; }
  };
  P.pyDrawMenu = function () {
    const m = this.py.menu, items = m.tabs[m.tab][1];
    let x = 0;
    m.tabs.forEach(([n], j) => { const t = n.slice(0, 7); this.text(x, 0, t, { inv: j === m.tab }); x += t.length + 1; });
    if (x > COLS) { this.rect(0, this.top, this.W, this.ch, [255, 255, 255]); const t = m.tabs[m.tab][0]; this.text(0, 0, ('◄ ' + t + ' ►').padEnd(COLS), { inv: true }); }
    items.slice(m.top, m.top + 9).forEach((it, j) => { const i = m.top + j; this.text(0, j + 1, ((i < 9 ? (i + 1) + ':' : '  ') + it.label).slice(0, COLS).padEnd(COLS), { inv: i === m.sel }); });
    this.pySoft(['', '', '', '', 'Esc']);
  };

  Ti84.pySamples = SAMPLES;
  if (isNode) module.exports = { Ti84 };
})(typeof self !== 'undefined' ? self : this);
