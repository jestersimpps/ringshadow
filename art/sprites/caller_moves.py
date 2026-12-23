"""The Beastcaller: four empty gauntlets cradle a spark of darkness that it feeds and scolds."""
import numpy as np

import hunter as h
from flesh import unit, vec
from gem import DARK, bow, leaf, merge, orb, put, ring, shard
from hunter import TAU
from rig import about, turn_x, turn_y, turn_z
from skitter_moves import ease, track

STRIDE = 1.30
BUILD = h.Build(mantle=18, plume=0.72, skirt=9, hem=0.56, flare=0.10, crest=1.15)


def gauntlet(m, grip):
    pieces = [put(shard(bow(vec(-0.10, 0, 0), vec(0.02, 0, 0), vec(0, 0, 0.012), 5), vec(0.030, 0.042, 0.048, 0.048, 0.036), 0.026, vec(0, 1, 0)), m)]
    for k in range(4):
        y = (k - 1.5) * 0.024
        joint = vec(0.075, y * 1.25, 0.012 - 0.03 * grip)
        pieces.append(put(shard(np.linspace(vec(0.02, y, 0.004), joint, 3), 0.0105, 0.010, vec(0, 1, 0)), m))
        pieces.append(put(shard(np.linspace(joint, joint + vec(0.045 - 0.02 * grip, 0, -0.022 - 0.03 * grip), 3), (0.0095, 0.008, 0.003), 0.008, vec(0, 1, 0)), m))
    pieces.append(put(shard(np.linspace(vec(-0.02, -0.045, 0), vec(0.045, -0.072, -0.020), 3), (0.012, 0.011, 0.005), 0.010, vec(1, 0, 0)), m))
    return pieces


def spark(root, x, y, z, beat, size=1.0, grip=0.3, apart=0.0):
    core = h.at(root, x, y, z)
    pieces = [put(orb(0.125, DARK * 0.4, 0.06, 0.55, 22, 13, 1.0), h.at(core, 0, 0, 0, turn_z(TAU * beat) @ turn_x(0.4), size)),
              put(ring(0.215, 0.010, 0.006, 'gold', sides=40), h.at(core, 0, 0, 0, turn_y(1.25) @ turn_x(TAU * beat), 0.6 + 0.4 * size)),
              put(ring(0.165, 0.007, 0.005, 'jade', sides=36), h.at(core, 0, 0, 0, turn_z(0.7) @ turn_y(0.5) @ turn_x(-TAU * beat), 0.6 + 0.4 * size))]
    for k in range(4):
        a = k * np.pi / 2 + np.pi / 4 + 0.10 * np.sin(TAU * beat + k)
        out = vec(-0.10, np.cos(a), np.sin(a))
        far = 0.275 + apart + 0.012 * np.sin(TAU * beat + k * 1.7) + 0.05 * (size - 1)
        inward = unit(-out + vec(0.35, 0, 0))
        side = unit(np.cross(vec(1, 0, 0), inward))
        turn = np.stack([inward, side, np.cross(inward, side)], axis=1)
        pieces += gauntlet(h.at(core, *(out * far), turn), grip)
    return merge(pieces)


def calling(body, feet, hands, sway, flow, spot, **mood):
    pose = h.skeleton(BUILD, *body, feet, hands, sway, flow)
    pose.whips.append(spark(body[0], *spot, sway, **mood))
    return pose


def run(t):
    a = TAU * t
    hands = h.swinging(t, 0.25, 0.86) | {'armL': (vec(0.30, 0.24, 0.98), (1, 0, 0.2))}
    return calling(h.lope(t, -0.02, 0.18), h.paces(t, STRIDE, 0.16), hands, t, 0.50 + 0.08 * np.sin(2 * a), (0.68, 0.10, 0.98 + 0.03 * np.sin(2 * a)))


def idle(t):
    a = TAU * t
    hands = {'armL': (vec(0.24, 0.24, 0.92 + 0.015 * np.sin(a)), (1, 0, 0.3)), 'armR': (vec(0.10, -0.24, 0.80), (1, 0, -0.8))}
    return calling(h.stand(t, -0.08, 0.02), h.planted((0.09, 0.10, 0.03), (-0.07, -0.11, 0.03)), hands, t, 0.06 + 0.04 * np.sin(a), (0.62, 0.08, 0.96 + 0.025 * np.sin(a)), size=1 + 0.06 * np.sin(a))


def attack(t):
    """Both hands rise, the gauntlets fly open and the dark swells between them."""
    lift = float(track(t, (0, 0.0), (0.40, 1.0), (0.65, 1.0), (1, 0.0)))
    body = (np.eye(4), about(h.LOIN, np.eye(3), (0, 0, 0.08 + 0.02 * lift)), about(h.WAIST, turn_y(0.03 - 0.16 * lift)), about(h.NECK, turn_y(-0.05 - 0.12 * lift)))
    hands = {'armL': (vec(0.30, 0.24 + 0.05 * lift, 0.96 + 0.32 * lift), (1, 0, 0.5)), 'armR': (vec(0.24, -0.26 - 0.03 * lift, 0.88 + 0.40 * lift), (1, 0, 0.5))}
    return calling(body, h.planted((0.12, 0.12, 0.03), (-0.10, -0.13, 0.03)), hands, t, 0.08 + 0.20 * lift, (0.64, 0.06, 0.98 + 0.26 * lift), size=1 + 0.55 * lift, grip=0.3 - 0.5 * lift, apart=0.07 * lift)


def death(t):
    root, hips, chest, neck, feet, loose = h.crumple(t)
    down = float(ease((t - 0.25) / 0.5)) ** 1.8
    pose = h.skeleton(BUILD, root, hips, chest, neck, feet, h.limp(loose), t, 0.15)
    pose.whips.append(spark(np.eye(4), 0.70, 0.08, 0.96 - 0.82 * down, 0.8 * t, max(0.05, 1 - 1.1 * float(ease(t / 0.7))), 0.8, 0.16 * down))
    return pose


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 9, False), 'death': (death, 8, False)}
paint = h.paint


def skins():
    return h.build(BUILD)


def soft(pose):
    return pose.whips
