"""Draws two meal illustrations (top-down plates) as SVG files. Usage: draw_meals.py <output folder>"""
import math
import random
import sys

W, H = 800, 600
CX, CY = 400, 300


def mix(a, b, t):
    a = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#%02x%02x%02x' % tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def edge_radius(angle, base, rnd_phase):
    """An uneven, hand-served outline for the mound of rice."""
    return base * (1 + 0.07 * math.sin(3 * angle + rnd_phase)
                   + 0.05 * math.sin(5 * angle + 2 * rnd_phase)
                   + 0.03 * math.sin(9 * angle + 3 * rnd_phase))


def blob_path(base, phase, cx=CX, cy=CY):
    pts = []
    for i in range(72):
        a = 2 * math.pi * i / 72
        r = edge_radius(a, base, phase)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a) * 0.94))
    return 'M' + ' L'.join('%.1f %.1f' % p for p in pts) + ' Z'


def scatter(rng, count, base, phase, inner=0.0):
    """Random points inside the mound, sorted so the middle is drawn last (it sits on top)."""
    pts = []
    while len(pts) < count:
        a = rng.uniform(0, 2 * math.pi)
        limit = edge_radius(a, base, phase)
        r = limit * math.sqrt(rng.uniform(inner, 1.0))
        pts.append((CX + r * math.cos(a), CY + r * math.sin(a) * 0.94, r / limit))
    pts.sort(key=lambda p: -p[2])
    return pts


def grains(rng, count, base, phase, palette, light, dark):
    out = []
    for x, y, edge in scatter(rng, count, base, phase):
        colour = rng.choice(palette)
        # Light comes from the top left; the rim of the mound sits in a little shade
        lit = ((CX - x) + (CY - y)) / (2.6 * base)
        colour = mix(colour, light, max(0.0, lit) * 0.55) if lit > 0 else mix(colour, dark, min(0.5, -lit * 0.6))
        colour = mix(colour, dark, max(0.0, edge - 0.75) * 0.7)
        out.append('<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="%s" transform="rotate(%d %.1f %.1f)"/>' % (
            x, y, rng.uniform(6.5, 9.0), rng.uniform(2.3, 3.1), colour, rng.randrange(180), x, y))
    return '\n'.join(out)


def scene(table_a, table_b, body, title, desc):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="t d">
<title id="t">{title}</title>
<desc id="d">{desc}</desc>
<defs>
<radialGradient id="table" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="{table_a}"/><stop offset="1" stop-color="{table_b}"/></radialGradient>
<radialGradient id="plate" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.72" stop-color="#f4f1ea"/><stop offset="1" stop-color="#d9d4c8"/></radialGradient>
<radialGradient id="well" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#fbfaf6"/><stop offset="1" stop-color="#e9e5da"/></radialGradient>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="softer" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
</defs>
<rect width="{W}" height="{H}" fill="url(#table)"/>
<circle cx="{CX}" cy="{CY}" r="282" fill="none" stroke="#ffffff" stroke-opacity="0.07" stroke-width="26"/>
<circle cx="{CX}" cy="{CY}" r="282" fill="none" stroke="#ffffff" stroke-opacity="0.08" stroke-width="2" stroke-dasharray="3 9"/>
<ellipse cx="{CX + 10}" cy="{CY + 20}" rx="246" ry="240" fill="#000000" opacity="0.38" filter="url(#soft)"/>
<circle cx="{CX}" cy="{CY}" r="240" fill="url(#plate)"/>
<circle cx="{CX}" cy="{CY}" r="240" fill="none" stroke="#ffffff" stroke-opacity="0.9" stroke-width="3"/>
<circle cx="{CX}" cy="{CY}" r="186" fill="url(#well)"/>
<circle cx="{CX}" cy="{CY}" r="186" fill="none" stroke="#c9c3b4" stroke-opacity="0.7" stroke-width="2"/>
{body}
</svg>
'''


def plantain(x, y, rot, scale=1.0):
    return f'''<g transform="translate({x} {y}) rotate({rot}) scale({scale})">
<ellipse cx="3" cy="5" rx="47" ry="27" fill="#000" opacity="0.22" filter="url(#softer)"/>
<ellipse rx="46" ry="26" fill="#a8581a"/>
<ellipse rx="42" ry="22.5" fill="#e79a2e"/>
<ellipse cx="-4" cy="-3" rx="33" ry="15" fill="#f6bf4f"/>
<ellipse cx="-2" cy="-1" rx="16" ry="5" fill="#d9882a" opacity="0.55"/>
<path d="M-30 9 Q0 20 30 9" fill="none" stroke="#8a4513" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>
<ellipse cx="-14" cy="-10" rx="12" ry="3.5" fill="#fff" opacity="0.35"/>
</g>'''


def tomato(x, y, r):
    seeds = ''.join(
        f'<ellipse cx="{r * 0.5 * math.cos(a):.1f}" cy="{r * 0.5 * math.sin(a):.1f}" rx="{r * 0.2:.1f}" ry="{r * 0.1:.1f}" '
        f'fill="#f7b08f" transform="rotate({math.degrees(a):.0f} {r * 0.5 * math.cos(a):.1f} {r * 0.5 * math.sin(a):.1f})"/>'
        for a in [i * math.pi / 3 for i in range(6)])
    return f'''<g transform="translate({x} {y})">
<circle cx="2" cy="4" r="{r + 1}" fill="#000" opacity="0.2" filter="url(#softer)"/>
<circle r="{r}" fill="#c4271b"/><circle r="{r * 0.84:.1f}" fill="#e8472f"/><circle r="{r * 0.2:.1f}" fill="#f29a7c"/>
{seeds}
<ellipse cx="{-r * 0.35:.1f}" cy="{-r * 0.5:.1f}" rx="{r * 0.3:.1f}" ry="{r * 0.1:.1f}" fill="#fff" opacity="0.4"/>
</g>'''


def leaf(x, y, rot, length=70, colour='#3f7d3a', vein='#2c5e2a'):
    half = length / 2
    return f'''<g transform="translate({x} {y}) rotate({rot})">
<path d="M{-half} 0 Q0 {-length * 0.3:.0f} {half} 0 Q0 {length * 0.3:.0f} {-half} 0 Z" fill="{colour}"/>
<path d="M{-half} 0 L{half} 0" stroke="{vein}" stroke-width="2"/>
<path d="M{-half * 0.6:.0f} 0 Q{-half * 0.3:.0f} {-length * 0.1:.0f} 0 {-length * 0.11:.0f} M{half * 0.1:.0f} 0 Q{half * 0.4:.0f} {length * 0.1:.0f} {half * 0.7:.0f} {length * 0.06:.0f}" fill="none" stroke="{vein}" stroke-opacity="0.6" stroke-width="1.5"/>
</g>'''


def onion_ring(x, y, r, colour='#b06aa8'):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="#f6eef5" stroke-width="{r * 0.34:.1f}"/>'
            f'<circle cx="{x}" cy="{y}" r="{r * 1.17:.1f}" fill="none" stroke="{colour}" stroke-width="2"/>')


def spoon(x, y, rot):
    return f'''<g transform="translate({x} {y}) rotate({rot})" opacity="0.92">
<ellipse cx="4" cy="6" rx="24" ry="34" fill="#000" opacity="0.3" filter="url(#softer)"/>
<rect x="-5" y="24" width="10" height="150" rx="5" fill="#cfd4d1"/>
<ellipse rx="23" ry="33" fill="#e3e7e4"/><ellipse cx="-3" cy="-4" rx="15" ry="24" fill="#f6f8f6"/>
<rect x="-2" y="40" width="3" height="120" rx="1.5" fill="#fff" opacity="0.6"/>
</g>'''


def jollof():
    rng = random.Random(11)
    base, phase = 148, 0.7
    body = [f'<ellipse cx="{CX + 8}" cy="{CY + 14}" rx="166" ry="158" fill="#7a2a0c" opacity="0.30" filter="url(#soft)"/>',
            f'<path d="{blob_path(base * 0.97, phase)}" fill="#b83a14"/>',
            grains(rng, 1050, base, phase, ['#ee6a33', '#e4582a', '#d94a20', '#f27d45', '#c9401a', '#e86f3a'], '#ffb27a', '#8f2b0e')]
    # Pepper and tomato flecks cooked into the rice
    for x, y, _ in scatter(rng, 70, base * 0.92, phase):
        body.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>' % (x, y, rng.uniform(1.6, 3.2), rng.choice(['#7a1f0a', '#a8200f', '#2f5d2a', '#5c1608'])))
    body += [leaf(338, 236, -28, 78, '#5f7f3b', '#3f5a26'),
             tomato(468, 232, 25), tomato(498, 270, 20),
             onion_ring(352, 322, 15), onion_ring(378, 342, 11), onion_ring(330, 348, 9),
             plantain(486, 372, -18), plantain(426, 398, 12, 0.94), plantain(520, 326, -42, 0.9),
             leaf(604, 150, 35, 46, '#4c8f45', '#2f6a2c'), leaf(628, 172, -20, 38, '#5aa152', '#2f6a2c'),
             spoon(712, 232, 8)]
    return scene('#145540', '#082a20', '\n'.join(body), 'Jollof rice',
                 'A plate of orange-red jollof rice with fried plantain, sliced tomato and onion rings, seen from above.')


def cube(rng, x, y, size, colour, shade):
    rot = rng.randrange(90)
    return (f'<g transform="translate({x:.1f} {y:.1f}) rotate({rot})">'
            f'<rect x="{-size / 2 + 1.5:.1f}" y="{-size / 2 + 2:.1f}" width="{size}" height="{size}" rx="2.5" fill="{shade}" opacity="0.55"/>'
            f'<rect x="{-size / 2:.1f}" y="{-size / 2:.1f}" width="{size}" height="{size}" rx="2.5" fill="{colour}"/>'
            f'<rect x="{-size / 2 + 1.5:.1f}" y="{-size / 2 + 1.5:.1f}" width="{size * 0.45:.1f}" height="{size * 0.3:.1f}" rx="1.5" fill="#fff" opacity="0.3"/></g>')


def fried():
    rng = random.Random(23)
    base, phase = 150, 2.1
    body = [f'<ellipse cx="{CX + 8}" cy="{CY + 14}" rx="168" ry="160" fill="#6b5310" opacity="0.28" filter="url(#soft)"/>',
            f'<path d="{blob_path(base * 0.97, phase)}" fill="#d9bd5c"/>',
            grains(rng, 1350, base, phase, ['#efd983', '#e8cc68', '#dfbf55', '#f4e29c', '#d6b145', '#ead27a'], '#fff6cf', '#9a7a22')]
    bits = scatter(rng, 120, base * 0.93, phase)
    rng.shuffle(bits)
    for i, (x, y, _) in enumerate(bits):
        kind = i % 5
        if kind == 0:
            body.append(cube(rng, x, y, rng.uniform(9, 12), '#f08a24', '#a8540f'))            # carrot
        elif kind == 1:
            r = rng.uniform(4.8, 6.2)                                                             # pea
            body.append(f'<circle cx="{x + 1:.1f}" cy="{y + 1.5:.1f}" r="{r:.1f}" fill="#2f6a22" opacity="0.5"/>'
                        f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="#62b03c"/>'
                        f'<circle cx="{x - r * 0.3:.1f}" cy="{y - r * 0.35:.1f}" r="{r * 0.32:.1f}" fill="#c9eda0" opacity="0.8"/>')
        elif kind == 2:
            body.append(cube(rng, x, y, rng.uniform(7, 9), '#ffd43b', '#b88a12'))              # sweetcorn
        elif kind == 3:
            rot = rng.randrange(180)                                                              # green bean
            body.append(f'<rect x="{x - 9:.1f}" y="{y - 3:.1f}" width="18" height="6" rx="3" fill="#3f8f3a" transform="rotate({rot} {x:.1f} {y:.1f})"/>'
                        f'<rect x="{x - 7:.1f}" y="{y - 2:.1f}" width="9" height="1.6" rx="0.8" fill="#a6dc8f" opacity="0.7" transform="rotate({rot} {x:.1f} {y:.1f})"/>')
        else:
            body.append(cube(rng, x, y, rng.uniform(7, 10), '#d8382b', '#8a1c14'))             # red pepper
    # Spring onion rings on top, a lime-green herb sprig and a spoon
    for x, y, r in [(352, 250, 9), (372, 268, 7), (452, 352, 9), (432, 366, 6.5), (470, 250, 7.5), (340, 352, 7)]:
        body.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="#d9f0b8" stroke-width="{r * 0.5:.1f}"/>'
                    f'<circle cx="{x}" cy="{y}" r="{r * 1.25:.1f}" fill="none" stroke="#6fae45" stroke-width="1.8"/>')
    body += [leaf(606, 438, -30, 50, '#4c8f45', '#2f6a2c'), leaf(632, 418, 18, 40, '#5aa152', '#2f6a2c'),
             leaf(196, 160, 40, 44, '#4c8f45', '#2f6a2c'), spoon(712, 232, 8)]
    return scene('#145540', '#082a20', '\n'.join(body), 'Fried rice',
                 'A plate of golden fried rice with diced carrot, peas, sweetcorn, green beans and red pepper, seen from above.')


if __name__ == '__main__':
    folder = sys.argv[1]
    for name, svg in (('jollof-rice', jollof()), ('fried-rice', fried())):
        path = f'{folder}/{name}.svg'
        with open(path, 'w') as handle:
            handle.write(svg)
        print(path, len(svg) // 1024, 'KB')
