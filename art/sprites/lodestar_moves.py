"""The Lodestar: a robed hunter with a tall staff; caged rings at its head turn around a point of white light, and stones follow it."""
import numpy as np

import hunter as h
from flesh import unit, vec
from gem import merge, orb, put, ring, rock, shard
from hunter import TAU
from rig import about, turn_x, turn_y, turn_z
from skitter_moves import ease, track

STRIDE = 1.10
BUILD = h.Build(mantle=14, plume=0.66, skirt=12, hem=0.72, flare=0.24, crest=1.05)
WHITE = vec(0.92, 0.97, 1.0)


def staff(m, beat, glare=1.0, stones=1.0, spread=1.0):
    """m sits at the grip; z runs up the staff."""
    pole = np.linspace(vec(0, 0, -0.80), vec(0, 0, 0.62), 11)
    pieces = [put(shard(pole, 0.016, 0.016, vec(1, 0, 0), 'gold'), m)]
    for z in (-0.55, -0.20, 0.20, 0.48):
        pieces.append(put(ring(0.026, 0.018, 0.010, 'jade', sides=14), h.at(m, 0, 0, z, turn_y(np.pi / 2))))
    top = h.at(m, 0, 0, 0.86)
    pieces.append(put(orb(0.058, WHITE, 0.1, 1.0, 12, 8), h.at(top, 0, 0, 0, None, glare)))
    for k, (r, w, tilt) in enumerate(((0.215, 0.026, 1.35), (0.160, 0.020, 0.55), (0.110, 0.016, -0.35))):
        spin = TAU * beat * (1 if k % 2 else -1)
        pieces.append(put(ring(r, w, 0.010, 'gold', sides=36), h.at(top, 0, 0, 0, turn_z(spin + k) @ turn_y(tilt))))
    for k in range(7):
        a = TAU * (beat + k / 7)
        far = (0.30 + 0.06 * np.sin(k * 2.1)) * spread
        pieces.append(put(rock(0.030 + 0.012 * (k % 3), k + 20), h.at(top, np.cos(a) * far, np.sin(a) * far, (0.10 * np.sin(k * 1.7) - 0.16 * (k % 2)) * spread, turn_z(a), stones)))
    return merge(pieces)


def bearing(body, feet, hands, sway, flow, grip, **mood):
    pose = h.skeleton(BUILD, *body, feet, hands, sway, flow)
    hand = pose.bones['armR.2'] @ np.append(h.REST['armR'] + vec(0.04, 0, 0), 1.0)
    pose.whips.append(staff(h.at(np.eye(4), *hand[:3], grip), sway, **mood))
    return pose


def run(t):
    a = TAU * t
    hands = h.swinging(t, 0.25, 0.88) | {'armR': (vec(0.30, -0.24, 1.08 + 0.02 * np.sin(2 * a)), (1, 0, 0.1))}
    return bearing(h.lope(t, -0.05, 0.14), h.paces(t, STRIDE, 0.12), hands, t, 0.40 + 0.06 * np.sin(2 * a), turn_y(0.16 + 0.03 * np.sin(2 * a)))


def idle(t):
    a = TAU * t
    hands = {'armL': (vec(0.16, 0.30, 0.90 + 0.015 * np.sin(a)), (0.8, 0.5, 0.4)), 'armR': (vec(0.30, -0.24, 1.06), (1, 0, 0.1))}
    return bearing(h.stand(t, -0.09, 0.02), h.planted((0.08, 0.11, 0.03), (-0.06, -0.12, 0.03)), hands, t, 0.05 + 0.04 * np.sin(a), turn_x(0.06) @ turn_y(0.02))


def attack(t):
    """Raises the star, lets it flare, then hauls it down as if the sky were on a rope."""
    lift = float(track(t, (0, 0.0), (0.34, 1.0), (0.46, 1.0), (0.62, -0.5), (0.78, -0.4), (1, 0.0)))
    glare = float(track(t, (0, 1.0), (0.38, 2.1), (0.50, 2.1), (0.70, 1.1), (1, 1.0)))
    body = (np.eye(4), about(h.LOIN, np.eye(3), (0, 0, 0.07 + 0.03 * lift)), about(h.WAIST, turn_y(0.04 - 0.16 * lift)), about(h.NECK, turn_y(-0.18 * lift)))
    hands = {'armL': (vec(0.16 + 0.10 * lift, 0.32, 1.00 + 0.26 * lift), (0.8, 0.4, 0.6)), 'armR': (vec(0.30, -0.22, 1.12 + 0.20 * lift), (1, 0, 0.1))}
    return bearing(body, h.planted((0.14, 0.12, 0.03), (-0.12, -0.14, 0.03)), hands, t, 0.10 + 0.25 * abs(lift), turn_y(0.02 - 0.12 * lift + 0.35 * max(0.0, -lift)), glare=glare, spread=1 + 0.45 * max(0.0, lift))


def death(t):
    root, hips, chest, neck, feet, loose = h.crumple(t)
    pose = h.skeleton(BUILD, root, hips, chest, neck, feet, h.limp(loose), t, 0.12)
    fall = float(track(t, (0, 0.0), (0.2, 0.05), (0.70, 1.0), (0.80, 0.95), (1, 1.0)))
    spot = vec(0.34, -0.26 - 0.22 * fall, 1.0) * (1 - fall) + vec(0.42, -0.60, 0.06) * fall
    pose.whips.append(staff(h.at(np.eye(4), *spot, turn_z(-0.5 * fall) @ turn_y(1.50 * fall)), 0.4 * t, glare=max(0.05, 1 - 1.2 * t), stones=max(0.05, 1 - float(ease((t - 0.3) / 0.5)))))
    return pose


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 10, False), 'death': (death, 8, False)}
paint = h.paint


def skins():
    return h.build(BUILD)


def soft(pose):
    return pose.whips
