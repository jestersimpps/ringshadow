# id, name, body, playable, attack type, small, big, machine, flyer, building, kind, special name, special text, upgrade
B='button'; A='automatic'; N='none'
UNITS={
'lamplighter':[
('sapper','Sapper','Small',1,'Tool','Punches the drill straight in','Drills at the legs','Drills off a panel','','Drills through the wall',A,'Weld','Repairs nearby machines and buildings when nothing is attacking.',''),
('linesman','Linesman','Small',1,'Slug','Fires from the hip while the enemy closes in; rifle butt at touching range','Kneels and aims for the mouth and sacs','Slugs spark and dent; needs numbers','Leans back and fires upward','Steady fire at one spot',N,'','','Long Barrels: +1 range (exists). Through-Shot: every fourth slug passes through and hits whoever stands behind.'),
('torchbearer','Torchbearer','Small',1,'Fire','Sweeps the cone side to side across the pack','Holds the flame on one spot until it catches','Heats the hull until the paint blisters','','Pours fire through doors and vents',A,'Tank Breach','Killed at close range, the fuel tank goes up and burns everyone beside it, friends too.','White Phosphor: targets keep burning (exists).'),
('corpsman','Corpsman','Small',1,'None','Does not attack; robot arms heal','Same','Same','Same','Same',B,'Flare','Throws a flare that shows hidden enemies and burns the ground around it. Exists today.',''),
('longlight','Longlight','Machine',1,'Blast','Shell bursts and throws bodies outward','Direct hit, knocks it back a step','Punches a hole through the hull','','Biggest damage in the game per shot',B,'Skipping Slug','Charges for two seconds, then fires flat. The slug skips along the ground in a long line and hits everything on it. The line is visible while it charges, so it can be dodged.',''),
('kestrel','Kestrel','Flyer',1,'Blast','One missile, small burst','Missiles from both pods at once','Missiles from both pods at once','Turns nose-on and fires while circling','Hovers and empties its pods',A,'Searchlight','Whatever its light touches cannot hide.','Twin Racks: two missiles at anything big or armoured.'),
('lighthouse','Lighthouse','Machine',1,'Blast','Both barrels low; the splash clears packs','Both barrels at one spot, one after the other','Both barrels, with armour-splitting shells','Barrels tilt up; shells burst in the air','Grinds forward and fires point-blank',B,'Full Beam','Swings the lamp in a wide cone for four seconds. Pale Gloam flesh burns in it, including Skitters climbing other machines. Keth it touches cannot vanish for ten seconds.',''),
('wirehound','Wirehound','Machine',0,'Bite','Knocks it over and clamps on','Worries at one leg','Chews through a cable; the machine stutters','','Digs at the base',A,'Ping','Every eight seconds a pulse shows everything buried or invisible nearby.',''),
('dustrunner','Dustrunner','Machine',0,'Slug','Rides through, nail-guns on both sides','Circles and keeps shooting','Strafes past the rear','','Drive-by, never stops',A,'Never stops','Shoots while moving. Its dust trail hides whoever follows behind it.',''),
('skyhook','Skyhook','Small',0,'Slug','Short barbed bolt','Harpoon sticks and slows it','Harpoon sticks; drags light vehicles closer','Harpoon and cable: the flyer is winched to the ground for three seconds, where anyone can hit it','Bolt',A,'Reel in','The winch is the normal attack against flyers. No button needed.',''),
('jammer','Jammer','Small',0,'Shock','Weak zap','Weak zap','Drones latch on; guns stop for a moment','Kestrels, Slagbarges and Eclipses lose their guns for a moment','Turrets switch off for a moment',B,'Blackout','Machines, shields, gates and snares in the area switch off for three seconds. Keth blades and bows keep working. Gloam hunt by sound, so the pulse deafens them: no self-healing, no hatching and half sight for six seconds.',''),
('bulwark','Bulwark','Machine',0,'Crush','Shoves the whole row backwards','Doors meet hide: both stop, both hurt','Pushes it aside','','Rams the wall',B,'Open Wide','Parks and unfolds into a wall three times as long that stops shots from the front. Linesmen behind it shoot out through the firing ports. It can still be flanked.','Thick Doors: the wall takes 40% less from bile and bolts.'),
('slagbarge','Slagbarge','Flyer',0,'Fire','One barrel, molten splash on the group','Barrel bursts on its back and runs down','Slag eats into the hull','','Barrels leave burning pools',A,'Slag Pool','Each barrel leaves a pool that burns for six seconds. Shot down over a crowd, it drops the lot.',''),
],
'gloam':[
('gnaw','Gnaw','Small',1,'Bite','Clamps onto an ankle','Clamps onto a leg','Chews loose iron off','','Eats the wall',N,'','',''),
('skitter','Skitter','Small',1,'Bite','Pounces and snaps its ribcage shut','Climbs on and bites from above','Climbs on and tears panels loose','','Swarms up the wall',N,'','','Quick Blood: 15% faster (exists). Hooked Claws: unlocks the climbing. Up to six ride a big target, which cannot hit its own riders.'),
('quillback','Quillback','Small',1,'Quill','Wide fan across the group','Whole fan into one flank; the quills stay in','Most quills glance off, some stick in joints','Arches higher and throws a tight fan upward','Slow and steady',N,'','','Barbed Quills: a target with quills in it is hurt every step it walks. Standing still is safe.'),
('dirge','Dirge','Small',1,'None','Does not attack; its hum heals','Same','Same','Same','Same',B,'Shroud','Breathes out choking dust. Enemies inside attack 40% slower. Exists today.',''),
('breaker','Breaker','Big',1,'Crush','Swings low and throws them aside','Locks on and headbutts','Gets under it and tips it','','Rears up and brings both limbs down',B,'Charge','Exists as a speed boost. Rework: small enemies are thrown aside, and the first big thing in its path takes one triple hit.',''),
('duskwing','Duskwing','Flyer',1,'Bile','Long spray along the group','Drips on one spot and keeps eating','Bile finds the seams; armour drops','Whips its tail and spits sideways','Coats the roof',A,'Bile','Bile strips 1 armour for six seconds, up to 3.','Sour Bile: bile from every Gloam unit lasts twice as long.'),
('hunger','Old Hunger','Big',1,'Bite','Scoops up one and crushes the rest','Rears up, falls on it, mouth first','Wraps round it and squeezes','','Chews a hole in it',B,'Undertow','Dives into the sand and comes up under a spot up to ten tiles away. It swallows four small enemies at most. The sand bulges two seconds before. Kill it within six seconds and the swallowed crawl out alive at half health.',''),
('blister','Blister','Small',0,'Bile','Runs in and bursts over all of them','Bursts against its belly','Bursts under it; armour drops','','Bursts and leaves the wall smoking',A,'Burst','Goes off on contact and also when killed, so shoot it early.',''),
('grasp','Grasp','Small',0,'Bite','Drags one under the sand','Holds one leg; the beast is stuck','Jams the wheels or treads','','',A,'Seize','Waits buried and unseen. Holds one ground target for up to four seconds. The target can still fight back, and killing the Grasp frees it.',''),
('tangle','Tangle','Small',0,'Bite','Throws itself over the target as a net','Knots round the legs and slows it','Worms into the vents and slows it','','',A,'Split','At half health it becomes two smaller knots.',''),
('gullet','Gullet','Big',0,'Bile','High lob, wide splash','High lob, all on one target','High lob; armour drops','Throat straight up, fast narrow spit','Long siege lob',A,'Two throats','Switches between ground and sky by itself.',''),
('matron','Matron','Big',0,'Brood','Drops larvae that attack at once','Larvae climb on','Larvae climb on','','Larvae swarm it',B,'Nest','Folds her legs and hatches three times as fast. She cannot move until she stands up again.',''),
('pall','Pall','Flyer',0,'Lash','Barbed curtain whips across the row','Barbs hook in and tear','Barbs rake the hull','','Rakes the roof',B,'Carry Off','Wraps one small enemy, lifts it for up to four seconds and drops it where you choose. Hurting the Pall for a quarter of its health makes it let go.',''),
],
'keth':[
('bearer','Bearer','Small',1,'Stone','Snaps one ore stone out of its ring','Same','Same','','Same',N,'','',''),
('glaive','Glaive','Small',1,'Cut','Blades fan out: one circle through the group','Blades lock into one long edge, stabbed downward','Cuts along a seam and leaves it glowing','','Carves slowly',A,'Ambush leap','Attacking from hiding, it lands on the target from four tiles away. Replaces today\'s Bound button.','Deep Stillness: vanishes faster, ambush hits harder (exists).'),
('longbow','Longbow','Small',1,'Cut','One needle, right through','Needle stays in and glows','Needle through the driver\'s slit','Shoots straight up; the needle curves after the target','Weak',A,'Pinned shadow','The first shot from hiding pins the target for a second and a half and hits far harder. It needs a front line or high ground as well: see the position tests.','Threading Needle: a killing shot flies on to the next enemy within three tiles.'),
('caller','Beastcaller','Small',1,'None','Does not attack; its mist heals','Same','Same','Same','Same',B,'Snare','Exists: roots everyone inside. Rework: the captive star first pulls them towards the middle, ready for a Glaive.',''),
('harrow','Harrow','Machine',1,'Gravity','Bolt goes through the whole row','Rings tighten first; the bolt lands heavier','Bolt caves the hull in','','Walls crumple inward',N,'','','Long Rail: the bolt keeps going and hits everything in line behind the target.'),
('shrike','Shrike','Flyer',1,'Cut','Dives along the row and cuts each one','Throws all its edges at one target','Dives at the engine','Folds into a spear and goes through it','Weak',N,'','','Returning Edges: thrown blades hit again on the way back.'),
('huntmaster','Huntmaster','Big',1,'Light','Halo splits the beam between three targets','One thick beam, held on','One thick beam that melts a line across it','Beam follows the flyer','Burns a line across the wall',B,'Name the Prey','Marks one enemy for twelve seconds, one mark at a time. Hunters see it and deal 20% more damage to it. The kill pays a flat 12% extra bounty that Trophy Rites does not double.',''),
('mote','Mote','Flyer',0,'Cut','Two splinters, out and back','Splinters stick and glint','Tiny sparks','Chases and pecks','',A,'Reveal','Sees through sand and smoke below it.',''),
('echo','Echo','Small',0,'Cut','Two quick arcs, a new target each time','Both blades, same cut twice','Slashes the joints','','Weak',B,'Divide','Two copies made of light step out for eight seconds. They hit for a quarter. Scouts can see which one is real.',''),
('warden','Warden','Small',0,'Push','Pushes the light wall into the row','Leans in and slows it','Turns it sideways','','',B,'Dome','Kneels and closes the wall over everyone nearby. Hunters shoot out, nothing shoots in. It breaks after 300 damage or six seconds, and enemies can walk in at any time.',''),
('lodestar','Lodestar','Small',0,'Gravity','Makes one enemy too heavy to run','Drags its head down','Wheels sink into the ground','Brings it down hard: grounded for three seconds plus fall damage','',A,'Heavy sky','Its pull weakens with distance, so it has to stand close.',''),
('threshold','Threshold','Machine',0,'None','Does not attack','Same','Same','Same','Same',B,'Open','Opens a door up to 25 tiles away, on ground a hunter or building can see. Both ends have 250 health and can be shot. The far side glows for three seconds first. Twelve roster of troops fit through.',''),
('eclipse','Eclipse','Flyer',0,'Gravity','Thin column, moves from one to the next','Column stays on it and grows stronger each second','Column stays on it; the hull folds in slowly','','Roof sinks in',A,'Bent light','Shots that hit it from far away do 30% less, because they curve around the disc.',''),
]}
WOUNDS=[
('Slug, quill and stone','Linesman, Skyhook, Quillback','Leans back from the hit; the hole stays visible','Sparks, dents, loose plates','Drops where it stood','None. Reliable damage.'),
('Fire and slag','Torchbearer, Slagbarge','Catches fire and keeps running','Paint blisters, metal glows','Burns down to a black shape','Burning: damage over four seconds'),
('Blast','Longlight, Kestrel, Lighthouse','Singed and showered with dirt','Panels fly off','Thrown away from the blast','Hits everyone close by'),
('Bite and crush','Skitter, Breaker, Old Hunger','Torn or flattened','Armour ripped open, tipped over','Pulled down, or swallowed','Can hold or climb on a target'),
('Bile','Duskwing, Blister, Gullet','Skin bubbles and runs','Metal smokes and goes soft','Melts into a puddle','Corroded: loses up to 3 armour'),
('Cut and light','Glaive, Longbow, Shrike, Huntmaster','One clean glowing line','A glowing seam','Falls apart along the glowing line','Hits far harder from hiding'),
('Gravity','Harrow, Lodestar, Eclipse','Pulled down, knees buckle','Hull folds inward','Crumples to a point','Heavy: slowed, and flyers are grounded'),
]
SCENES=[
('skitter','lighthouse','Six Skitters crawl over the fortress and tear at its lamp while Linesmen shoot them off.'),
('hunger','linesman','The sand bulges under the firing line. Two seconds later there is a hole and four fewer rifles.'),
('skyhook','pall','The cable goes tight and the whole sheet of skin is dragged out of the sky.'),
('pall','torchbearer','Lifted away with the flame still burning, then dropped.'),
('jammer','warden','Blackout: the light plates fall to the ground like dropped cutlery.'),
('breaker','bulwark','Head against doors. The doors buckle, or the Breaker does.'),
('grasp','dustrunner','The wheel stops dead. The rider does not.'),
('lodestar','slagbarge','Pulled down onto its own molten load.'),
('glaive','skitter','Out of nowhere, one circle of light, five halves.'),
('blister','warden','Bile runs down the outside of the dome while the hunters inside keep shooting.'),
]

CONTROL=[
('Held','Cannot move, can still fight','Snare, Seize, Pinned shadow, winch, Lodestar','2.5 s for area effects, 4 s for a single target'),
('Switched off','Cannot move or fight','Blackout, Carry Off','3 s for area effects, 4 s for a single target'),
('Slowed','Moves and fights slower','Shroud, Tangle, heavy','No limit, but the strongest slow counts, they never add up'),
]
LAWS=[
('The second hold is half as long, the third does nothing.','Any hold or switch-off within ten seconds of the last one is cut in half. After two, the unit shrugs everything off until it has had ten free seconds.'),
('Big units shake it off.','Capital units get half the time on everything and can never be swallowed or carried.'),
('Every button shows its shape first.','The ground lights up in the exact area at least half a second before anything happens, two seconds for anything that kills.'),
('Every hold has a way out.','Kill the Grasp, hurt the Pall, cut the cable, break the dome, shoot the door.'),
]
KINDS=[
('Recoil when hit','Looks only','The picture leans back for a tenth of a second. The unit does not move.'),
('Bodies thrown by a blast','Looks only','Only the dead fly. The living stay where they are.'),
('Wounds, sparks, quills, loose plates','Looks only','Never changes a number.'),
('Burning, bile on armour','Both','Damage or lost armour, shown on the body for exactly as long as it lasts.'),
('Climbing','Both','Riders move with the target. Its own guns cannot reach them.'),
('Shoving (Warden, Bulwark, Breaker)','Both','The only three attacks that push living units, one tile at most, and never the same unit twice in five seconds.'),
('Holds and grounding','Both','Follow the four control rules above.'),
]
LOOKS=[
('Always shown','Warnings, button effects, holds, who is on fire','Never hidden, never covered. Drawn on top.'),
('Shown clearly','Shots, hits, deaths, corpses','Corpses fade sooner the more there are.'),
('Extra detail','Sparks, stuck quills, plates, splatter, dust','Shared budget of 200 on screen. The oldest go first, and they stop when a frame takes too long.'),
]
COMBOS=[
('lamplighter','bulwark','linesman','Firing ports','Linesmen behind an open Bulwark shoot through it. Nothing shoots back through.'),
('lamplighter','skyhook','torchbearer','Low ceiling','A winched flyer hangs low enough for fire to reach it.'),
('lamplighter','corpsman','longlight','Lit target','The Longlight can fire at anything a Flare lights up, even past its own sight.'),
('gloam','grasp','breaker','Stuck in the road','A Charge that hits something held by a Grasp does its full triple hit.'),
('gloam','pall','skitter','Delivery','A dropped soldier lands stunned for half a second. The pack does the rest.'),
('gloam','duskwing','quillback','Soft armour','Quills go straight in where bile has eaten the armour.'),
('keth','lodestar','glaive','Falling sky','A grounded flyer counts as a ground target, so Glaives can leap onto it.'),
('keth','caller','harrow','In a row','Snare pulls enemies together, and one bolt goes through all of them.'),
('keth','warden','longbow','Glass house','Archers inside the dome shoot out and stay hidden until they do.'),
]
TESTS=[
('Longbow, open field',2,8),('Longbow, ambush',3,7),
]
