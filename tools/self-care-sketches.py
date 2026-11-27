"""Gold line sketches for the Self-care products (viewBox 320x200). Paste svg(key) output into self-care.html."""
def star(x, y, r):
    s = r * 0.32
    return f'<path d="M{x} {y-r}L{x+s} {y-s}L{x+r} {y}L{x+s} {y+s}L{x} {y+r}L{x-s} {y+s}L{x-r} {y}L{x-s} {y-s}Z" stroke-width="1.2"/>'
def steam(x, y, h=26):
    return f'<path d="M{x} {y}c-7-{h*0.3:.0f} 7-{h*0.5:.0f} 0-{h*0.8:.0f}c-4-{h*0.15:.0f} 2-{h*0.25:.0f} 0-{h*0.35:.0f}" stroke-width="1.4" opacity="0.8"/>'
def towel_roll(x, y, r):
    return f'<circle cx="{x}" cy="{y}" r="{r}"/><path d="M{x} {y-r*0.38:.1f}a{r*0.38:.1f} {r*0.38:.1f} 0 1 1-{r*0.38:.1f} {r*0.38:.1f}" /><path d="M{x+r*0.62:.1f} {y}a{r*0.62:.1f} {r*0.62:.1f} 0 0 1-{r*0.62:.1f} {r*0.62:.1f}" stroke-width="1.2" opacity="0.7"/>'
GROUND = '<path d="M44 176h232" stroke-width="1.3" opacity="0.7"/>'
BACK = '<circle cx="160" cy="104" r="74" fill="#faf6f1" stroke="none"/>'
SPARK = star(270, 40, 7) + star(52, 58, 5)

def leaf(x, y, ang, L=16, W=7):
    return f'<ellipse cx="{x}" cy="{y}" rx="{L/2}" ry="{W/2}" transform="rotate({ang} {x} {y})" stroke-width="1.4"/>'

art = {}
art["tree"] = (
    '<path d="M128 176L121 140H199L192 176Z"/><rect x="116" y="130" width="88" height="11" rx="4"/>'
    '<path d="M160 130V60" stroke-width="1.8"/>'
    '<path d="M160 44L146 66H174Z"/><path d="M160 58L140 86H180Z"/><path d="M160 76L134 108H186Z"/><path d="M160 96L130 126H190Z" opacity="0.9"/>'
    '<ellipse cx="228" cy="166" rx="8" ry="11"/><path d="M221 160h14M220 167h16M222 174h12" stroke-width="1.1"/>'
)
art["mask"] = (
    '<path d="M98 104C98 82 130 76 160 92C190 76 222 82 222 104C222 126 196 132 176 121C168 116 152 116 144 121C124 132 98 126 98 104Z"/>'
    '<path d="M98 100C80 96 66 104 58 114M222 100C240 96 254 104 262 114"/>'
    '<path d="M117 104q15 10 30 0M173 104q15 10 30 0" stroke-width="1.4"/>'
    '<path d="M121 110l-3 5M130 113l-1 6M139 110l3 5M177 110l-3 5M186 113l-1 6M195 110l3 5" stroke-width="1.1"/>'
    '<path d="M246 46a14 14 0 1 0 14 18 11 11 0 0 1-14-18z" stroke-width="1.4"/>'
)
art["humid"] = (
    '<path d="M120 176V124a40 40 0 0 1 80 0V176Z"/><path d="M114 176h92" stroke-width="2"/>'
    '<rect x="150" y="78" width="20" height="8" rx="3"/>'
    + steam(156, 76, 30) + steam(166, 74, 24) +
    star(142, 134, 6) + star(176, 148, 5) + star(160, 118, 4) + star(148, 160, 3.5) + star(182, 126, 3.5) +
    star(110, 70, 4) + star(214, 64, 5)
)
art["valerian"] = (
    '<path d="M100 140h66v8a33 33 0 0 1-66 0z"/><path d="M166 145h8a11 11 0 0 1 0 22h-12"/><path d="M88 176h100" stroke-width="1.8"/>'
    + steam(122, 132, 26) + steam(140, 130, 22) +
    '<path d="M228 176V88" stroke-width="1.6"/><path d="M228 98l-16-14M228 98l16-14M228 92V76" stroke-width="1.3"/>'
    '<circle cx="210" cy="80" r="5"/><circle cx="222" cy="72" r="5"/><circle cx="234" cy="72" r="5"/><circle cx="246" cy="80" r="5"/><circle cx="228" cy="66" r="5"/>'
    + leaf(216, 132, -35, 18, 7) + leaf(240, 124, 35, 18, 7) + leaf(214, 154, -30, 16, 6) + leaf(242, 148, 30, 16, 6)
)
art["heatpack"] = (
    '<rect x="88" y="112" width="144" height="58" rx="16"/>'
    '<path d="M124 116v50M160 116v50M196 116v50" stroke-width="1.2" stroke-dasharray="3 5"/>'
    '<path d="M104 140h2M112 132h2M140 150h2M146 128h2M176 146h2M182 132h2M210 150h2M216 136h2" stroke-width="2.4"/>'
    + steam(130, 100, 30) + steam(160, 96, 34) + steam(190, 100, 30)
)
art["towels"] = (
    '<rect x="78" y="152" width="112" height="22" rx="8"/><path d="M84 163h100" stroke-width="1.1" opacity="0.6"/>'
    '<rect x="86" y="130" width="96" height="22" rx="8"/><path d="M92 141h84" stroke-width="1.1" opacity="0.6"/>'
    '<rect x="94" y="108" width="80" height="22" rx="8"/><path d="M100 119h68" stroke-width="1.1" opacity="0.6"/>'
    + towel_roll(222, 154, 20) + towel_roll(250, 154, 20) + towel_roll(236, 120, 19)
)
art["caddy"] = (
    '<rect x="102" y="88" width="116" height="80" rx="12"/><rect x="116" y="100" width="88" height="46" rx="8"/>'
    '<path d="M110 168v8M210 168v8" stroke-width="2"/><path d="M200 154h8" stroke-width="2.4"/><circle cx="118" cy="156" r="3"/>'
    + towel_roll(138, 126, 13) + towel_roll(166, 126, 13) + towel_roll(194, 126, 13)
    + steam(136, 80, 26) + steam(160, 76, 30) + steam(184, 80, 26)
)
art["cream"] = (
    '<rect x="118" y="124" width="84" height="50" rx="14"/><rect x="112" y="106" width="96" height="20" rx="7"/>'
    '<path d="M134 150h52M142 160h36" stroke-width="1.2"/>'
    '<path d="M150 106c0-10 10-12 10-20 4 8 12 10 10 20" stroke-width="1.4"/>'
    '<path d="M232 176c0-34 10-62 30-80" stroke-width="1.5"/>' + leaf(238, 148, -60, 22, 9) + leaf(252, 118, -40, 22, 9) + leaf(226, 126, 40, 18, 7) +
    '<path d="M70 176c4-22 14-40 30-52" stroke-width="1.4"/>' + leaf(80, 146, -55, 18, 7) + leaf(94, 128, -30, 16, 6)
)
petals = ''.join(leaf(round(150 + 26 * __import__("math").cos(a * 0.5236), 1), round(90 + 26 * __import__("math").sin(a * 0.5236), 1), round(a * 30, 1), 26, 11) for a in range(12))
art["calendula"] = (
    petals + '<circle cx="150" cy="90" r="12"/><circle cx="150" cy="90" r="6" stroke-width="1.2"/>'
    '<path d="M150 116v60" stroke-width="1.8"/>' + leaf(136, 152, -40, 26, 10) + leaf(164, 140, 40, 24, 9) +
    '<rect x="206" y="138" width="54" height="22" rx="8" transform="rotate(-18 233 149)"/><path d="M252 132l14-5 3 9-14 5" />'
)
art["scrub"] = (
    '<path d="M118 112h84v50a14 14 0 0 1-14 14h-56a14 14 0 0 1-14-14z"/><path d="M112 104h96v10h-96z"/>'
    '<path d="M126 104c4-18 64-18 68 0" stroke-width="1.4"/><path d="M200 112l10 14" stroke-width="1.6"/>'
    '<path d="M124 134c12-6 24 6 36 0s24 6 36 0" stroke-width="1.3"/>'
    '<path d="M136 150h2M150 158h2M164 148h2M178 156h2M144 166h2M172 166h2" stroke-width="2.4"/>'
    '<path d="M218 172l38-30" stroke-width="1.8"/><ellipse cx="262" cy="138" rx="10" ry="6" transform="rotate(-38 262 138)"/>'
    '<path d="M230 120h2M246 108h2M238 96h2M90 128h2M84 146h2" stroke-width="2.2"/>'
)
art["gun"] = (
    '<g transform="translate(0 -10)"><rect x="116" y="88" width="104" height="32" rx="16"/><circle cx="102" cy="104" r="16"/><path d="M118 104h-4" stroke-width="2"/>'
    '<path d="M150 120l-6 50a8 8 0 0 0 8 9h18a8 8 0 0 0 8-9l-6-50"/><path d="M152 150h24" stroke-width="1.2"/><circle cx="200" cy="104" r="4"/>'
    '<path d="M78 92c-6 8-6 16 0 24M66 86c-10 12-10 24 0 36" stroke-width="1.3" opacity="0.8"/></g>'
)
art["table"] = (
    '<rect x="62" y="112" width="186" height="14" rx="7"/><path d="M248 119h14a10 10 0 0 1 10 10v2h-24" />'
    '<path d="M90 126l40 48M130 126l-40 48M182 126l40 48M222 126l-40 48" stroke-width="1.8"/>'
    '<rect x="128" y="98" width="70" height="14" rx="6"/><path d="M134 105h58" stroke-width="1.1" opacity="0.6"/>'
    + towel_roll(82, 101, 11)
)
art["frank"] = (
    '<path d="M108 150a52 22 0 0 0 104 0z"/><ellipse cx="160" cy="150" rx="52" ry="10"/><path d="M146 172h28" stroke-width="2"/>'
    '<path d="M136 146c2-6 10-6 12 0s-10 6-12 0zM156 144c2-7 12-7 14 0s-12 6-14 0zM176 147c2-5 9-5 10 0s-9 5-10 0zM146 152c1-4 7-4 8 0" stroke-width="1.3"/>'
    '<path d="M160 136c-16-14 14-24 0-40c-12-12 10-20 4-32" stroke-width="1.5" opacity="0.85"/>'
    '<path d="M176 130c-10-10 10-16 2-28" stroke-width="1.3" opacity="0.7"/><path d="M144 132c-8-8 6-12 0-22" stroke-width="1.3" opacity="0.7"/>'
)
def svg(key):
    return (f'<span class="care-art" aria-hidden="true"><svg viewBox="0 0 320 200" fill="none" stroke="currentColor" stroke-width="1.7" '
            f'stroke-linecap="round" stroke-linejoin="round">{BACK}{GROUND}{art[key]}{SPARK}</svg></span>')
