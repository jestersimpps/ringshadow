import sys, json, html, pathlib
here=pathlib.Path(sys.argv[1]); sys.path.insert(0,str(here)); from combat_data import *
match=json.loads(pathlib.Path(sys.argv[3]).read_text()); e=html.escape
NAMES={u[0]:u[1] for l in UNITS.values() for u in l}; SIDE={u[0]:f for f,l in UNITS.items() for u in l}
FACTION={'lamplighter':('Lamplighter Corps','Scrap, fire and iron. Every weapon is loud, and every trick is a machine doing something it was never built for.'),'gloam':('The Gloam','Teeth, bile and numbers. Most of it is instinct, so most of it needs no button.'),'keth':('The Keth','Light and gravity. Few hunters, so each one does something you remember.')}
pic=lambda i,h=74:f'<img src="../public/guide/still/{i}.webp" alt="" style="max-height:{h}px" loading="lazy">'
names=lambda ids:', '.join(e(NAMES[i]) for i in ids)
COLS=['Small','Big beast','Machine','Flyer','Building']
def row(u):
    i,name,body,play,kind,*hits,sort,special,text,up=u
    m=match[i]; facts=''
    if m['beats']: facts+=f'<p class="m"><b>Beats</b> {names(m["beats"])}</p>'
    if m['loses']: facts+=f'<p class="m"><b>Loses to</b> {names(m["loses"])}</p>'
    cells=f'<td colspan="5" class="no">{e(hits[0])}</td>' if kind=='None' else ''.join(f'<td>{e(hits[0] if h=="Same" else h)}</td>' if h else '<td class="no">Cannot hit</td>' for h in hits)
    if sort!=N: extra=f'<p><span class="tag {sort}">{"Button" if sort==B else "Automatic"}</span> <strong>{e(special)}</strong></p><p>{e(text)}</p>'
    else: extra='<p class="no">No special.</p>'
    if up: extra+=f'<p class="up"><b>Upgrades</b> {e(up)}</p>'
    return f'<tr id="{i}"><th scope="row"><div class="who">{pic(i)}<div><span class="name">{e(name)}</span><span class="body">{"Small" if body=="Small" else "Big beast" if body=="Big" else body}{"" if play else ", planned"}</span></div></div>{facts}</th>{cells}<td class="extra">{extra}</td></tr>'
def button(u): return f'<li>{pic(u[0],96)}<div><h4>{e(u[11])}</h4><p class="by">{e(u[1])}</p><p>{e(u[12])}</p></div></li>'
buttons=''.join(f'<section class="{f}"><h3>{FACTION[f][0]}</h3><ul class="buttons">{"".join(button(u) for u in l if u[10]==B)}</ul></section>' for f,l in UNITS.items())
tables=''.join(f'<section class="{f}" id="{f}"><h2>{FACTION[f][0]}</h2><p class="lead">{FACTION[f][1]}</p><div class="wide"><table class="units"><thead><tr><th>Unit</th>{"".join(f"<th>Against {c.lower()}</th>" for c in COLS)}<th>Special and upgrades</th></tr></thead><tbody>{"".join(row(u) for u in l)}</tbody></table></div></section>' for f,l in UNITS.items())
wounds=''.join(f'<tr><th scope="row">{e(w[0])}<span class="body">{e(w[1])}</span></th>'+''.join(f'<td>{e(c)}</td>' for c in w[2:])+'</tr>' for w in WOUNDS)
scenes=''.join(f'<li><div class="pair"><span class="{SIDE[a]}">{pic(a,92)}</span><span class="{SIDE[b]}">{pic(b,92)}</span></div><h3>{e(NAMES[a])} against {e(NAMES[b])}</h3><p>{e(t)}</p></li>' for a,b,t in SCENES)
STEPS=[('One finished battle','Linesmen and a Lighthouse against a Skitter swarm that climbs it. Every attack, wound, death, warning and button in this one fight is final quality, at full speed, with 300 units on screen. Nothing else starts until it feels right.'),
('Control rules','The four laws, the hold and switch-off states, and the looks-only or real split, built into the game before any new button uses them.'),
('Third faction','The Glaive and Longbow become sprites with their ambushes, so all three sides can fight on the test page.'),
("Buttons for today's 21 units",'Skipping Slug, Undertow and Name the Prey, plus the reworked Charge and Snare. The computer opponent learns to use and dodge each one.'),
('The 18 planned units, six at a time','Two per faction in each group, chosen so that each group completes at least one friendly combination.'),
('Balance','Every fighter is tested in four situations: open field, ambush, high ground and a narrow pass. Target: at least three clear wins and three clear losses, and at least two match-ups that flip with position. Support units are judged by what they add to a mixed army, never by duels.')]
steps=''.join(f'<li><h3>{e(a)}</h3><p>{e(b)}</p></li>' for a,b in STEPS)
laws=''.join(f'<li><h3>{e(a)}</h3><p>{e(b)}</p></li>' for a,b in LAWS)
def grid(head,rows): return f'<div class="wide"><table class="wounds"><thead><tr>{"".join(f"<th>{e(h)}</th>" for h in head)}</tr></thead><tbody>'+''.join(f'<tr><th scope="row">{e(r[0])}</th>'+''.join(f'<td>{e(c)}</td>' for c in r[1:])+'</tr>' for r in rows)+'</tbody></table></div>'
combos=''.join(f'<li class="{f}"><div class="pair"><span>{pic(a,92)}</span><span>{pic(b,92)}</span></div><h3>{e(t)}</h3><p class="by">{e(NAMES[a])} and {e(NAMES[b])}</p><p>{e(x)}</p></li>' for f,a,b,t,x in COMBOS)
F='../node_modules/@fontsource/'
page=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ringshadow combat plan</title><style>
@font-face{{font-family:Big;font-weight:900;src:url({F}big-shoulders-display/files/big-shoulders-display-latin-900-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:400;src:url({F}barlow/files/barlow-latin-400-normal.woff2)}}
@font-face{{font-family:Barlow;font-weight:600;src:url({F}barlow/files/barlow-latin-600-normal.woff2)}}
@font-face{{font-family:Cond;font-weight:600;src:url({F}barlow-condensed/files/barlow-condensed-latin-600-normal.woff2)}}
:root{{--ink:#14100f;--raise:#201a18;--line:rgba(243,233,212,.17);--bone:#f3e9d4;--soft:#cdc1aa;--accent:#ffc466;color-scheme:dark}}
.lamplighter{{--accent:#ffc466}}.gloam{{--accent:#c9a6ff}}.keth{{--accent:#5fe3c4}}
*{{box-sizing:border-box;margin:0}}body{{background:var(--ink);color:var(--bone);font:400 16px/1.5 Barlow,sans-serif;padding:48px clamp(18px,3vw,48px) 90px}}
main{{max-width:1640px;margin:0 auto}}h1{{font:900 clamp(48px,6vw,84px)/.95 Big,sans-serif}}h2{{font:900 44px/1 Big,sans-serif;margin-top:84px;color:var(--accent)}}main>h2{{color:var(--bone)}}
h3{{font:900 28px/1.1 Big,sans-serif;color:var(--accent);margin:34px 0 14px}}h4{{font:600 21px/1.3 Cond,sans-serif}}.lead{{font-size:19px;max-width:70ch;margin-top:12px;color:var(--soft)}}
nav{{display:flex;flex-wrap:wrap;gap:8px 26px;margin-top:22px;font:600 19px/1.3 Cond,sans-serif}}a{{color:inherit;text-underline-offset:4px}}ul,ol{{padding:0;list-style:none}}
.buttons{{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}}.buttons li{{display:grid;gap:12px;align-content:start;background:var(--raise);padding:18px;border-radius:4px}}.buttons img{{height:96px;object-fit:contain;object-position:left}}.by{{color:var(--accent);font:600 16px/1.4 Cond,sans-serif;margin-bottom:6px}}
.wide{{overflow-x:auto;margin-top:24px}}table{{border-collapse:collapse;width:100%}}.units{{min-width:1380px;table-layout:fixed}}.units th:first-child{{width:235px}}.units th:last-child{{width:330px}}
th,td{{text-align:left;vertical-align:top;padding:14px 14px 14px 0;border-top:1px solid var(--line);font-weight:400}}thead th{{border:0;font:600 18px/1.3 Cond,sans-serif;color:var(--soft);padding-bottom:10px}}
.who{{display:flex;gap:12px;align-items:center}}.who img{{max-width:88px;width:auto}}.name{{display:block;font:600 22px/1.3 Cond,sans-serif}}.body{{display:block;color:var(--soft);font:400 15px/1.5 Barlow,sans-serif}}.m{{font-size:14.5px;line-height:1.4;color:var(--soft);margin-top:7px}}.m b,.up b{{font-weight:600;color:var(--bone)}}
.no{{color:var(--soft)}}.extra p+p{{margin-top:6px}}.up{{color:var(--soft)}}.tag{{font:600 15px/1 Cond,sans-serif;padding:3px 8px 4px;border-radius:3px;margin-right:4px}}.tag.button{{background:var(--accent);color:#17100a}}.tag.automatic{{border:1px solid var(--accent);color:var(--accent)}}strong{{font-weight:600}}
.wounds{{min-width:980px}}.wounds th[scope]{{font:600 20px/1.3 Cond,sans-serif;width:230px}}
.scenes{{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:34px 26px;margin-top:26px}}.pair{{display:flex;align-items:end;gap:18px;height:104px;margin-bottom:12px}}.pair img{{width:auto;max-width:130px}}
.steps{{counter-reset:s;display:grid;gap:20px;margin-top:24px;max-width:82ch}}.steps li{{counter-increment:s;display:grid;grid-template-columns:44px 1fr;column-gap:12px}}.steps li::before{{content:counter(s);font:900 38px/1 Big,sans-serif;grid-row:span 2}}.steps p,.scenes p{{color:var(--soft)}}
.combos{{grid-template-columns:repeat(3,minmax(250px,1fr))}}.combos .by{{margin-bottom:2px}}.laws{{margin-bottom:20px}}
.scenes h3,.steps h3{{font:600 21px/1.3 Cond,sans-serif;color:var(--bone);margin:0}}
</style></head><body><main>
<h1>How everything fights</h1>
<p class="lead">39 units have 26 enemies each. Nobody can hand-animate a thousand fights, so every attacker changes how it attacks by what is in front of it: something small, a big beast, a machine, a flyer or a building. The weapon then decides what the wound looks like. Those two rules cover every match-up.</p>
<nav><a href="#buttons">The 15 buttons</a><a href="#control">Losing control</a><a href="#wounds">What hits do</a><a href="#kinds">Looks only, or real</a><a href="#looks">What you see first</a><a href="#combos">Better together</a><a href="#lamplighter">Lamplighter Corps</a><a href="#gloam">The Gloam</a><a href="#keth">The Keth</a><a href="#scenes">Ten fights worth a scene</a><a href="#steps">Build order</a></nav>
<h2 id="buttons">Five buttons per side, no more</h2><p class="lead">The other 24 units need no attention in a fight. They have an automatic trick, or nothing but upgrades.</p>{buttons}
<h2 id="control">Losing control, within limits</h2><p class="lead">You should never watch an expensive army die without being able to do anything about it.</p><ol class="steps laws">{laws}</ol>{grid(('State','What it means','Who causes it','Longest'),CONTROL)}
<h2 id="wounds">What a hit does</h2><div class="wide"><table class="wounds"><thead><tr><th>Attack</th><th>On flesh</th><th>On a machine</th><th>How it dies</th><th>Effect in the rules</th></tr></thead><tbody>{wounds}</tbody></table></div>
<h2 id="kinds">Looks only, or real</h2><p class="lead">A bullet that pushed a Skitter back would stop it ever reaching the line. So almost nothing pushes.</p>{grid(('Effect','Kind','Rule'),KINDS)}
<h2 id="looks">What you see first</h2>{grid(('Level','What','Rule'),LOOKS)}
<h2 id="combos">Better together</h2><p class="lead">Friendly units that change each other, with no extra button.</p><ul class="scenes combos">{combos}</ul>
{tables}
<h2 id="scenes">Ten fights worth a scene</h2><p class="lead">These pairs get their own animation or effect on top of the rules above.</p><ul class="scenes">{scenes}</ul>
<h2 id="steps">Build order</h2><ol class="steps">{steps}</ol>
</main></body></html>'''
pathlib.Path(sys.argv[2]).write_text(page); print(len(page))
