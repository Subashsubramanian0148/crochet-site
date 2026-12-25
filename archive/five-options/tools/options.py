# Writes public/option-2.html ... option-5.html and puts the option switcher on every one.
# Delete this file, options.css and the unused pages once a design is chosen.
import os, re
PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
NAMES = ['Crochet', 'Meadow', 'Loop', 'Night', 'Peak']
LOGO = '<a class="logo" href="#top" aria-label="Magic Ring, back to top"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="10" fill="none" stroke="#f4862a" stroke-width="7"/><circle cx="16" cy="16" r="10" fill="none" stroke="#ffd05a" stroke-width="7" stroke-dasharray="1.4 3.836"/></svg><span>Magic Ring</span></a>'

def switcher(n):
    links = ''.join(f'<a href="/option-{i+1}"{" aria-current=page" if i + 1 == n else ""}><b>{i+1}</b><span>{name}</span></a>' for i, name in enumerate(NAMES))
    return f'<nav class="switch" aria-label="Design options">{links}</nav>\n'

ROUNDS = [
  ('Round 1', 'The centre', 'Make a magic ring. Chain 3, which counts as your first double crochet (a treble in UK terms), then work 2 more into the ring. Chain 2 for a corner. Work three more groups of 3 with a chain 2 after each. Pull the ring closed and slip stitch to the top of the first chain 3.', 'Four groups, four corners.'),
  ('Round 2', 'First corners', 'Fasten off and join a new colour in any corner space. Chain 3 as your first stitch. In every corner work 3 double crochet, chain 2, 3 double crochet. Slip stitch to the first chain 3 to close.', 'Two groups on each side.'),
  ('Round 3', 'First sides', 'Join the next colour in a corner and start the same way. Work the corners as before, and put one group of 3 double crochet into the gap on each side. Slip stitch to close.', 'Three groups on each side.'),
  ('Round 4', 'Growing it', 'Join the next colour and repeat round 3. This time there are two gaps to fill on every side. Keep adding rounds and you have a blanket.', 'Four groups on each side.'),
  ('Edging', 'The border', 'Join the last colour. Work one single crochet into each stitch and 3 into each corner space, then slip stitch to close. Fasten off, weave in the ends, and pin it square to dry.', 'A straight edge and sharp corners.'),
]
ALTS = ['Stitch chart of round 1: four groups of three stitches around a ring', 'Stitch chart with round 2 added', 'Stitch chart with round 3 added', 'Stitch chart with round 4 added', 'Stitch chart of the finished square with its border']
TROUBLE = [
  ('My rectangle is turning into a triangle.', 'You’re missing the last stitch of each row, because it hides against the turning chain. Clip a stitch marker into the first and last stitch, and count until it’s a habit.'),
  ('I can’t get my hook into the chain.', 'The starting chain is too tight. Make it with a hook half a millimetre bigger, then switch back.'),
  ('My circle curls up like a bowl.', 'There are too few stitches in the round. Check your increases, then try a larger hook.'),
  ('My circle is wavy at the edge.', 'There are too many stitches in the round. Undo to the last flat round and count again.'),
]
FINISH = [
  ('Hide the ends', 'Leave 15 cm of yarn. Run it through the back of the stitches one way, then back the other.'),
  ('Block it', 'Pin the piece to its proper shape on a towel, mist it with water, and leave it until it’s dry.'),
  ('Give it an edge', 'One round of single crochet or shells covers uneven sides and makes the piece look planned.'),
]
BUY = [('Yarn', 'DK cotton, weight 3'), ('Hook', '4 mm, US size G-6'), ('Amount', 'One small ball of each colour'), ('Also', 'Scissors and a blunt yarn needle')]
PIECES = [
  ('granny', 'Granny square', 'First project', 'about 2 hours', 'Clusters, corners and changing colour.'),
  ('coaster', 'Scalloped coaster', 'First project', 'about 1 hour', 'Working in the round, and keeping it flat.'),
  ('sunflower', 'Sunflower', 'Easy', 'about 2 hours', 'Shaping petals, and joining them to a centre.'),
  ('scarf', 'Shell scarf', 'Easy', 'a few evenings', 'One repeated stitch, straight edges and a fringe.'),
  ('beanie', 'Striped beanie', 'Some practice', 'a weekend', 'Decreasing for a crown, ribbing and a pompom.'),
  ('bunny', 'Little bunny', 'Some practice', 'a weekend', 'Stuffed shapes, sewing up and placing a face.'),
]
SIZES = {'chart': ('svg', 800, 800), 'grid': ('svg', 760, 640), 'photo': ('jpg', 900, 900), 'oo': ('webp', 1250, 760), 'hook': ('webp', 1460, 220), 'scene': ('jpg', 2304, 1536)}
def img(name, alt='', lazy=True, cls=''):
    ext, w, h = SIZES[name.split('-')[0]]
    return f'<img src="/img/{name}.{ext}" width="{w}" height="{h}" alt="{alt}"' + (f' class="{cls}"' if cls else '') + (' loading="lazy"' if lazy else '') + '>'
def shots(): return '<div class="stage-imgs">' + ''.join(f'<img src="/img/chart-{i+1}.svg" width="800" height="800" alt="{ALTS[i]}"' + (' class="is-on"' if i == 0 else ' aria-hidden="true"') + '>' for i in range(5)) + '</div>'
KEY = '<p class="key"><span><svg viewBox="0 0 26 26" aria-hidden="true"><ellipse cx="13" cy="13" rx="9" ry="5"/></svg>chain</span><span><svg viewBox="0 0 26 26" aria-hidden="true"><path d="M13 23V4M6 4h14M8 16l10-5"/></svg>double crochet</span><span><svg viewBox="0 0 26 26" aria-hidden="true"><path d="M6 6l14 14M20 6L6 20"/></svg>single crochet</span></p>'
def texts(): return '<div class="round-texts" aria-live="polite">' + ''.join(f'<div class="round-text"{"" if i == 0 else " hidden"}><h3>{a}: {b.lower() if b[0] != "T" else b[0].lower() + b[1:]}</h3><p>{c}</p><p class="check"><strong>Check:</strong> {d[0].lower() + d[1:]}</p></div>' for i, (a, b, c, d) in enumerate(ROUNDS)) + '</div>'
def buy(): return '<dl class="buy">' + ''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in BUY) + '</dl>'
def link(n): return f'<a href="/signup" class="when-out">{n}</a><a href="/pieces" class="when-in">{n}</a>'
def cta(label, cls=''): return f'<a class="pill {cls} when-out" href="/signup">{label}</a><a class="pill {cls} when-in" href="/pieces">Go to your pieces</a>'
def account(cls=''): return f'<div class="nav-end"><a class="nav-signin when-out" href="/signin">Sign in</a><a class="pill pill-small {cls} when-out" href="/signup">Create account</a><a class="pill pill-small {cls} when-in" href="/pieces">Your pieces</a></div>'
LINKS = '<nav class="nav-links" aria-label="Main"><a href="#guide">A sample guide</a><a href="#trouble">Common trouble</a><a href="#pieces">What you’ll make</a></nav>'
FOOT = f'<footer class="foot">{LOGO}<p>Named after the loop that starts most round pieces.</p><a class="when-out" href="/signin">Sign in</a></footer>'
def pieces(cls='pieces'): return f'<ul class="{cls}">' + ''.join(f'<li class="piece p-{a}">{img("photo-" + a)}<div><h3>{link(n)}</h3><p class="piece-meta">{l}, {t}</p><p>{w}</p></div></li>' for a, n, l, t, w in PIECES) + '</ul>'

def page(n, fonts, body):
    fam = '&'.join('family=' + f for f in fonts)
    html = f'''<!DOCTYPE html>
<html lang="en" data-auth="out">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Magic Ring | Learn to crochet, one round at a time</title>
  <meta name="description" content="Step-by-step crochet guides with yarn details, pictures of every round, fixes for common beginner trouble, and a clean finish.">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?{fam}&display=swap">
  <link rel="stylesheet" href="/site.css">
  <link rel="stylesheet" href="/options.css">
</head>
<body class="opt o{n}" id="top">
<a class="skip" href="#guide">Skip to content</a>
{body.strip()}
{FOOT}
{switcher(n)}<script src="/site.js" defer></script>
</body>
</html>
'''
    open(os.path.join(PUB, f'option-{n}.html'), 'w').write(html)

# 2. Meadow
page(2, ['Playfair:ital,opsz,wght@0,5..1200,400..600;1,5..1200,400..600', 'Figtree:wght@400..700'], f'''
<div class="frame">
  <header class="nav">{LOGO}{LINKS}{account('green')}</header>
  <div class="o2-copy">
    <h1>Learn to crochet, <em>round by round</em></h1>
    <p class="lede">Pick something small. We’ll tell you what yarn to buy, show you each round, and help when it goes wonky.</p>
    <div class="actions">{cta('Start your first piece', 'green')}<a class="pill line" href="#guide">See a sample guide</a></div>
  </div>
  {img('scene-meadow', lazy=False, cls='o2-meadow')}
</div>
<main>
  <section class="wrap o2-strip" id="guide" aria-labelledby="g2">
    <h2 id="g2">A granny square, start to finish</h2>
    <ol>{''.join(f'<li>{img(f"chart-{i+1}", ALTS[i])}<h3>{a}</h3><p>{c}</p><p class="check"><strong>Check:</strong> {d[0].lower() + d[1:]}</p></li>' for i, (a, b, c, d) in enumerate(ROUNDS))}</ol>
    {KEY}
    <div class="o2-buy"><h3>What to buy</h3>{buy()}</div>
  </section>
  <section class="o2-trouble" id="trouble" aria-labelledby="t2"><div class="wrap">
    <div><h2 id="t2">Where beginners get stuck</h2><div class="o2-swatches"><figure>{img('grid-lost', 'A swatch that narrows towards the top')}<figcaption>Losing a stitch each row</figcaption></figure><figure>{img('grid-even', 'A swatch with straight sides')}<figcaption>Counting every row</figcaption></figure></div></div>
    <div class="faq">{''.join(f'<details{" open" if i == 0 else ""}><summary>{q}</summary><p>{a}</p></details>' for i, (q, a) in enumerate(TROUBLE))}</div>
  </div></section>
  <section class="wrap o2-finish" aria-labelledby="f2"><h2 id="f2">Then make it look <em>professional</em></h2><ul>{''.join(f'<li><h3>{a}</h3><p>{b}</p></li>' for a, b in FINISH)}</ul></section>
  <section class="wrap" id="pieces" aria-labelledby="p2"><h2 id="p2">Six pieces to learn on</h2>{pieces('pieces o2-pieces')}</section>
  <section class="o2-last"><h2>Your first coaster is an hour away</h2>{cta('Create account', 'green')}{img('scene-meadow', cls='o2-meadow')}</section>
</main>''')

# 3. Loop
page(3, ['Schibsted+Grotesk:wght@400..900'], f'''
<header class="nav">{LINKS}{LOGO}{account('orange')}</header>
<main>
  <section class="o3-hero">
    <i class="tick t1"></i><i class="tick t2"></i><i class="tick t3"></i><i class="tick t4"></i>
    <h1><span class="sr">From first loop to finished piece</span><span class="o3-art" aria-hidden="true"><span>From first</span><span class="o3-loop">l{img('oo-yarn', lazy=False)}p</span><span>to finished piece</span></span></h1>
    <p class="lede">Crochet guides with a picture of every round, the yarn to buy, and fixes for the usual mistakes.</p>
    <div class="actions">{cta('Start your first piece', 'orange')}</div>
    <a class="o3-more" href="#guide">Try a round first</a>
    <a class="badge" href="#guide" aria-label="Go to the sample guide"><svg viewBox="0 0 160 160" aria-hidden="true"><defs><path id="ring" d="M80 80m-62 0a62 62 0 1 1 124 0a62 62 0 1 1-124 0"/></defs><g class="spin"><text><textPath href="#ring" textLength="384">INSERT HOOK · YARN OVER · PULL THROUGH · </textPath></text></g><path d="M80 62v36m-14-14 14 14 14-14" fill="none" stroke="currentColor" stroke-width="3"/></svg></a>
  </section>
  <section class="wrap o3-guide rounds" id="guide" aria-labelledby="g3">
    <h2 id="g3">Slide the yarn. Watch the square grow.</h2>
    <div class="o3-play"><div>{texts()}</div><div>{shots()}{KEY}</div><div><h3>What to buy</h3>{buy()}</div></div>
    <div class="o3-slide"><label class="sr" for="round">Round of the granny square</label><input id="round" type="range" min="0" max="4" step="1" value="0" aria-valuetext="Round 1"><div class="o3-marks" aria-hidden="true">{''.join(f'<span>{r[0]}</span>' for r in ROUNDS)}</div></div>
  </section>
  <section class="o3-trouble" id="trouble" aria-labelledby="t3"><div class="wrap">
    <h2 id="t3">It’s not you. It’s usually one of these.</h2>
    <dl>{''.join(f'<div><dt>{q}</dt><dd>{a}</dd></div>' for q, a in TROUBLE)}</dl>
  </div></section>
  <section id="pieces" class="o3-make" aria-labelledby="p3"><div class="wrap"><h2 id="p3">Pick what you want to hold</h2></div>{pieces('o3-row')}</section>
  <section class="wrap o3-finish" aria-labelledby="f3"><h2 id="f3">The last ten minutes make it look bought</h2><ul>{''.join(f'<li><h3>{a}</h3><p>{b}</p></li>' for a, b in FINISH)}</ul></section>
  <section class="o3-last">{img('hook-photo')}<h2>Pick up a hook</h2>{cta('Create account', 'orange')}</section>
</main>''')

# 4. Night
page(4, ['Urbanist:wght@300..700'], f'''
<div class="o4-hero">
  <header class="nav">{LOGO}{LINKS}{account()}</header>
  <div class="o4-copy"><h1><span>One more round</span> before bed</h1><p class="lede">Small crochet projects for quiet evenings, <b>shown one round at a time.</b></p><div class="actions">{cta('Start your first piece')}</div></div>
</div>
<main>
  <section class="wrap o4-guide rounds" id="guide" aria-labelledby="g4">
    <h2 id="g4">Tonight, a granny square</h2>
    <div class="scrolly"><div class="o4-pin">{shots()}{KEY}</div><ol>{''.join(f'<li class="beat"><h3>{a}: {b[0].lower() + b[1:]}</h3><p>{c}</p><p class="check"><strong>Check:</strong> {d[0].lower() + d[1:]}</p></li>' for a, b, c, d in ROUNDS)}</ol></div>
    <div class="o4-buy"><h3>Have these on the table</h3>{buy()}</div>
  </section>
  <section class="wrap o4-trouble" id="trouble" aria-labelledby="t4">
    <h2 id="t4">When it goes wrong at ten at night</h2>
    <div class="o4-split"><figure>{img('grid-lost', 'A swatch that narrows towards the top')}<figcaption>Losing a stitch each row</figcaption></figure><dl>{''.join(f'<div><dt>{q}</dt><dd>{a}</dd></div>' for q, a in TROUBLE)}</dl></div>
  </section>
  <section class="wrap" id="pieces" aria-labelledby="p4"><h2 id="p4">Six things to make</h2>{pieces('o4-rows')}</section>
  <section class="wrap o4-finish" aria-labelledby="f4"><h2 id="f4">Finish it in the morning</h2><ul>{''.join(f'<li><h3>{a}</h3><p>{b}</p></li>' for a, b in FINISH)}</ul></section>
  <section class="o4-last"><h2>Put the kettle on</h2>{cta('Create account')}</section>
</main>''')

# 5. Peak
page(5, ['Albert+Sans:wght@300..700', 'Newsreader:ital,opsz,wght@1,6..72,400'], f'''
<div class="o5-hero">
  <header class="nav">{LOGO}{LINKS}{account('dark')}</header>
  <div class="o5-copy">
    <h1>Every blanket starts with <em>one</em> loop</h1>
    <p class="lede">Learn crochet with patient guides that go one round at a time, from the first knot to a clean finish.</p>
    <div class="actions">{cta('Begin your first piece', 'dark')}<a class="pill" href="#guide">Look inside a guide</a></div>
  </div>
</div>
<main>
  <section class="wrap o5-guide rounds" id="guide" aria-labelledby="g5">
    <h2 id="g5">Inside a guide</h2>
    <div class="o5-tabs" role="group" aria-label="Rounds of the granny square">{''.join(f'<button type="button" data-round="{i}" aria-pressed="{"true" if i == 0 else "false"}">{r[0]}</button>' for i, r in enumerate(ROUNDS))}</div>
    <div class="o5-panel"><div>{shots()}{KEY}</div>{texts()}</div>
    {buy()}
  </section>
  <section class="o5-trouble" id="trouble" aria-labelledby="t5"><h2 id="t5">Every beginner says these</h2>{''.join(f'<div class="say"><h3>“{q}”</h3><p>{a}</p></div>' for q, a in TROUBLE)}</section>
  <section class="wrap" id="pieces" aria-labelledby="p5"><h2 id="p5">Choose what to make</h2>{pieces('o5-pieces')}</section>
  <section class="wrap o5-finish" aria-labelledby="f5">{img('photo-coaster', 'A round coaster with a scalloped edge')}<div><h2 id="f5">A finish you can be proud of</h2><ul>{''.join(f'<li><h3>{a}</h3><p>{b}</p></li>' for a, b in FINISH)}</ul></div></section>
  <section class="wrap o5-last"><h2>Start with one loop</h2>{cta('Create account', 'dark')}</section>
</main>''')

ALL = 'https://fonts.googleapis.com/css2?family=Playfair:ital,opsz,wght@0,5..1200,400..600;1,5..1200,400..600&family=Figtree:wght@400..700&family=Schibsted+Grotesk:wght@400..900&family=Urbanist:wght@300..700&family=Newsreader:ital,opsz,wght@1,6..72,400&display=swap'
for name in ('signin', 'signup', 'pieces', '404'):
    p = os.path.join(PUB, name + '.html'); h = open(p).read()
    if 'data-option' not in h:
        h = h.replace('<html lang="en" data-auth="out">', '<html lang="en" data-auth="out" data-option="1">')
        h = h.replace('  <link rel="stylesheet" href="/site.css">', f'  <link rel="stylesheet" href="{ALL}">\n  <link rel="stylesheet" href="/site.css">\n  <link rel="stylesheet" href="/options.css">')
        open(p, 'w').write(h)

# 1. The crocheted page lives in index.html; it only needs the switcher
p = os.path.join(PUB, 'index.html'); s = open(p).read()
s = re.sub(r'<nav class="switch".*?</nav>\n', '', s, flags=re.S)
s = s.replace('  <script src="/site.js"', switcher(1) + '  <script src="/site.js"')
if '/options.css' not in s: s = s.replace('  <link rel="stylesheet" href="/site.css">', '  <link rel="stylesheet" href="/site.css">\n  <link rel="stylesheet" href="/options.css">')
open(p, 'w').write(s)
