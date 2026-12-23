"""The Torchbearer: someone small inside a walking furnace. Boiler plate, a chimney, a drum of fuel and a nozzle on a claw."""
import numpy as np

from crew import TAU, ease, hose, track
from flesh import unit, vec
from kit import Kit, awning, place
from rig import Pose, about, bend, frame, move, turn_x, turn_y, turn_z

STRIDE = 1.12
THIGH, SHIN, UPPER, FORE = 0.33, 0.33, 0.30, 0.28
HIPS = {'legL': vec(0, 0.165, 0.66), 'legR': vec(0, -0.165, 0.66)}
SOCKETS = {'armL': vec(0.0, 0.36, 1.18), 'armR': vec(0.0, -0.36, 1.18)}
UP, AHEAD = vec(0, 0, 1), vec(1, 0, 0)
TANK = vec(-0.36, 0, 1.24)


def legs(kit):
    for name in HIPS:
        side = 1 if name == 'legL' else -1
        kit.lift = 0.5
        kit.drum(vec(0.0, 0, 0), vec(0.30, 0, 0), 0.095, 0.078, 'iron', f'{name}.0', 12)
        kit.box(vec(0.15, 0, 0.062), (0.125, 0.084, 0.038), 'hull', f'{name}.0', taper=(0.88, 0.72))
        kit.box(vec(0.13, side * 0.088, 0.0), (0.100, 0.020, 0.070), 'rust', f'{name}.0', taper=(0.85, 1))
        kit.drum(vec(0.02, side * 0.05, -0.080), vec(0.27, side * 0.05, -0.080), 0.022, 0.022, 'brass', f'{name}.0', 8)
        kit.drum(vec(0, -0.092, 0), vec(0, 0.092, 0), 0.078, 0.078, 'iron', f'{name}.1', 14)
        kit.drum(vec(0, side * 0.092, 0), vec(0, side * 0.108, 0), 0.052, 0.046, 'brass', f'{name}.1', 12)
        kit.box(vec(0.005, 0, 0.078), (0.058, 0.076, 0.028), 'rust', f'{name}.1', taper=(0.7, 0.8))
        kit.lift = 0.22
        kit.drum(vec(0.05, 0, 0), vec(0.30, 0, 0), 0.080, 0.096, 'iron', f'{name}.1', 12)
        kit.box(vec(0.175, 0, 0.072), (0.115, 0.082, 0.036), 'hull', f'{name}.1', taper=(0.90, 0.70))
        kit.box(vec(0.175, 0, 0.112), (0.070, 0.044, 0.006), 'team', f'{name}.1')
        for y in (-1, 1):
            kit.box(vec(0.18, y * 0.092, 0.012), (0.105, 0.016, 0.060), 'hull' if y == side else 'rust', f'{name}.1', turn_x(-y * 0.3))
        kit.lift = 0.05
        kit.box(vec(0.030, 0, 0.000), (0.110, 0.088, 0.048), 'iron', f'{name}.2', taper=(0.72, 0.80), shear=-0.02)
        kit.box(vec(0.135, 0, -0.020), (0.070, 0.092, 0.036), 'rust', f'{name}.2', taper=(0.55, 0.80), shear=-0.02)
        kit.box(vec(0.050, 0, -0.066), (0.155, 0.098, 0.016), 'rubber', f'{name}.2')
        for k in range(5):
            kit.box(vec(-0.080 + 0.065 * k, 0, -0.078), (0.018, 0.104, 0.010), 'soot', f'{name}.2')


def arms(kit):
    kit.lift = 1.0
    for name in SOCKETS:
        side = 1 if name == 'armL' else -1
        kit.drum(vec(0, -0.10, 0), vec(0, 0.10, 0), 0.105, 0.105, 'iron', f'{name}.0', 14)
        kit.drum(vec(0.02, 0, 0), vec(0.30, 0, 0), 0.070, 0.062, 'iron', f'{name}.0', 12)
        kit.box(vec(0.16, 0, 0.052), (0.105, 0.066, 0.030), 'hull', f'{name}.0', taper=(0.88, 0.74))
        kit.drum(vec(0.04, side * 0.070, 0.02), vec(0.27, side * 0.070, 0.02), 0.018, 0.018, 'brass', f'{name}.0', 8)
        kit.drum(vec(0, -0.085, 0), vec(0, 0.085, 0), 0.080, 0.080, 'rust', f'{name}.1', 12)
        kit.drum(vec(0.03, 0, 0), vec(0.27, 0, 0), 0.078, 0.094, 'iron', f'{name}.1', 14)
        kit.box(vec(0.15, 0, 0.076), (0.100, 0.074, 0.030), 'hull', f'{name}.1', taper=(0.88, 0.74))
        kit.box(vec(0.15, 0, 0.110), (0.070, 0.040, 0.006), 'team', f'{name}.1')
        kit.drum(vec(0.225, 0, 0), vec(0.265, 0, 0), 0.106, 0.106, 'rust', f'{name}.1', 14)
        kit.box(vec(0.15, side * 0.108, 0), (0.045, 0.008, 0.030), 'lens', f'{name}.1')
    for y in (-0.055, 0.0, 0.055):
        kit.box(vec(0.075, y, 0.0), (0.050, 0.024, 0.060), 'iron', 'armL.2')
        kit.box(vec(0.125, y, -0.045), (0.026, 0.022, 0.050), 'iron', 'armL.2')
    kit.box(vec(0.045, 0.075, -0.04), (0.030, 0.020, 0.040), 'rust', 'armL.2')
    kit.drum(vec(-0.02, 0, 0), vec(0.10, 0, 0), 0.090, 0.082, 'iron', 'armR.2', 16)
    kit.drum(vec(0.10, 0, 0), vec(0.40, 0, 0), 0.056, 0.062, 'rust', 'armR.2', 16)
    kit.drum(vec(0.38, 0, 0), vec(0.50, 0, 0), 0.080, 0.088, 'iron', 'armR.2', 16, 'soot')
    kit.drum(vec(0.495, 0, 0), vec(0.503, 0, 0), 0.050, 0.050, 'ember', 'armR.2', 12)
    for a in np.arange(6) / 6 * TAU:
        kit.box(vec(0.44, 0.086 * np.cos(a), 0.086 * np.sin(a)), (0.035, 0.010, 0.010), 'soot', 'armR.2', turn_x(a))
    for side in (-1, 1):
        kit.box(vec(0.10, side * 0.115, 0.03), (0.070, 0.022, 0.040), 'team', 'armR.2', turn_z(side * 0.5))
        kit.box(vec(0.21, side * 0.125, 0.03), (0.075, 0.018, 0.032), 'team', 'armR.2', turn_z(-side * 0.35))
    kit.drum(vec(0.42, 0.105, 0.02), vec(0.52, 0.075, 0.01), 0.012, 0.010, 'brass', 'armR.2', 8)
    kit.drum(vec(0.52, 0.075, 0.01), vec(0.565, 0.060, 0.008), 0.018, 0.002, 'ember', 'armR.2', 8)


def boiler(kit):
    kit.lift = 0.0
    kit.box(vec(0, 0, 0.72), (0.165, 0.245, 0.095), 'iron', 'pelvis', taper=(1.05, 1.0))
    kit.box(vec(0.17, 0, 0.70), (0.014, 0.085, 0.075), 'rust', 'pelvis')
    kit.drum(vec(0, 0, 0.80), vec(0, 0, 0.88), 0.175, 0.195, 'soot', 'chest', 18)
    kit.drum(vec(-0.02, -0.300, 1.07), vec(-0.02, 0.300, 1.07), 0.205, 0.205, 'iron', 'chest', 20)
    kit.box(vec(0.03, 0, 1.10), (0.205, 0.255, 0.190), 'hull', 'chest', taper=(0.74, 0.90), shear=-0.02)
    kit.box(vec(0.215, 0, 1.02), (0.022, 0.215, 0.115), 'rust', 'chest', turn_y(-0.12))
    kit.box(vec(0.240, 0.13, 1.03), (0.010, 0.050, 0.030), 'lens', 'chest', turn_y(-0.12))
    kit.box(vec(0.09, 0, 1.375), (0.130, 0.145, 0.105), 'hull', 'chest', taper=(0.74, 0.78), shear=-0.02)
    kit.box(vec(0.07, 0, 1.484), (0.095, 0.030, 0.008), 'team', 'chest')
    kit.box(vec(0.225, 0, 1.385), (0.012, 0.120, 0.044), 'iron', 'chest', turn_y(-0.18))
    kit.box(vec(0.238, 0, 1.387), (0.006, 0.098, 0.022), 'lamp', 'chest', turn_y(-0.18))
    kit.box(vec(0.205, 0, 1.262), (0.040, 0.085, 0.030), 'iron', 'chest')
    for side in (-1, 1):
        turn = turn_x(-side * 0.38)
        kit.box(vec(0.0, side * 0.390, 1.325), (0.150, 0.110, 0.045), 'team' if side > 0 else 'hull', 'chest', turn, taper=(0.66, 0.70))
        kit.box(vec(0.0, side * 0.465, 1.250), (0.135, 0.018, 0.050), 'rust', 'chest', turn, taper=(0.9, 1))
        kit.rail([vec(-0.06, side * 0.36, 1.40), vec(-0.05, side * 0.37, 1.46), vec(0.05, side * 0.37, 1.46), vec(0.06, side * 0.36, 1.40)], 'iron', 'chest', 0.012)
    kit.drum(TANK - vec(0, 0.29, 0), TANK + vec(0, 0.29, 0), 0.150, 0.150, 'team', 'tank', 22)
    for y in (-0.20, 0.0, 0.20):
        kit.drum(TANK + vec(0, y - 0.018, 0), TANK + vec(0, y + 0.018, 0), 0.160, 0.160, 'iron', 'tank', 22)
    for y in (-1, 1):
        kit.drum(TANK + vec(0, y * 0.29, 0), TANK + vec(0, y * 0.345, 0), 0.120, 0.050, 'rust', 'tank', 18)
    kit.box(vec(-0.25, 0, 1.06), (0.055, 0.22, 0.13), 'iron', 'chest')
    kit.drum(vec(-0.16, 0.12, 1.26), vec(-0.18, 0.12, 1.62), 0.062, 0.056, 'iron', 'chest', 14)
    kit.drum(vec(-0.18, 0.12, 1.60), vec(-0.24, 0.12, 1.72), 0.066, 0.060, 'soot', 'chest', 14)
    kit.drum(vec(-0.165, 0.12, 1.42), vec(-0.168, 0.12, 1.46), 0.072, 0.072, 'rust', 'chest', 14)


def suit():
    kit = Kit()
    boiler(kit)
    legs(kit)
    arms(kit)
    return kit.merged()


SUIT = suit()


def skins():
    return []


def wear(root, hips, chest, feet, hands, sway, tank=None):
    """hands: arm -> (spot, way), seen from the chest."""
    pelvis = root @ hips
    trunk = pelvis @ chest
    bones = {'pelvis': pelvis, 'chest': trunk, 'tank': trunk @ (np.eye(4) if tank is None else tank)}
    ahead = root[:3, :3] @ AHEAD
    for name, hip in HIPS.items():
        foot, pitch = feet[name]
        at, spot = move(pelvis, hip), move(root, foot)
        knee, ankle, lift = bend(at, spot, THIGH, SHIN, unit(ahead + 0.05 * UP))
        bones |= {f'{name}.0': frame(at, knee - at, lift), f'{name}.1': frame(knee, ankle - knee, lift), f'{name}.2': frame(ankle, root[:3, :3] @ (turn_y(pitch) @ AHEAD), root[:3, :3] @ UP)}
    for name, socket in SOCKETS.items():
        spot, way = hands[name]
        side = np.sign(socket[1])
        at, goal = move(trunk, socket), move(trunk, np.asarray(spot, dtype=float))
        elbow, wrist, lift = bend(at, goal, UPPER, FORE, trunk[:3, :3] @ vec(-0.6, side * 0.8, -0.1))
        bones |= {f'{name}.0': frame(at, elbow - at, lift), f'{name}.1': frame(elbow, wrist - elbow, lift), f'{name}.2': frame(wrist, trunk[:3, :3] @ unit(np.asarray(way, dtype=float)), trunk[:3, :3] @ UP)}
    pose = Pose(bones)
    lift = 0.02 * np.sin(TAU * sway)
    apron = awning([move(pelvis, p) for p in (vec(0.185, 0.17, 0.80), vec(0.185, -0.17, 0.80), vec(0.23 + lift, -0.19, 0.40), vec(0.23 + lift, 0.19, 0.38))], 0.02, seed=3, tears=0.10)
    line = hose([move(bones['tank'], vec(-0.36, -0.30, 1.16)), move(trunk, vec(-0.32, -0.56, 1.00)), move(bones['armR.1'], vec(0.05, -0.13, -0.06)), move(bones['armR.2'], vec(0.08, 0, -0.09))], 0.028)
    pipe = hose([move(trunk, vec(0.23, 0.04, 1.26)), move(trunk, vec(0.33, 0.10, 1.16)), move(trunk, vec(0.27, 0.20, 1.04)), move(trunk, vec(0.12, 0.33, 1.02))], 0.026)
    pose.whips = [*place(SUIT, bones), apron, line, pipe]
    return pose


HIP, WAIST = vec(0, 0, 0.70), vec(0, 0, 0.84)
FOOT = 0.090


def stomps(t):
    feet, grounded, half = {}, 0.56, STRIDE * 0.56 / 2
    for name, beat in (('legL', 0.0), ('legR', 0.5)):
        k, side = (t - beat) % 1, np.sign(HIPS[name][1])
        if k < grounded:
            feet[name] = (vec(half - STRIDE * k, side * 0.18, FOOT), 0.30 * float(ease((k / grounded - 0.7) / 0.3)))
            continue
        q = (k - grounded) / (1 - grounded)
        feet[name] = (vec(-half + 2 * half * float(ease(q)), side * 0.18, FOOT + 0.19 * np.sin(np.pi * q)), float(track(q, (0, 0.30), (0.4, 0.40), (0.85, -0.25), (1, 0))))
    return feet


def planted(wide=0.0):
    return {'legL': (vec(0.10 + wide, 0.20, FOOT), 0.0), 'legR': (vec(-0.10 - wide, -0.21, FOOT), 0.0)}


def run(t):
    a = TAU * t
    hips = about(HIP, turn_z(-0.12 * np.sin(a + 0.3)) @ turn_x(0.06 * np.sin(a)), (0, 0.02 * np.sin(a), -0.035 + 0.030 * np.cos(2 * a - 1.2)))
    chest = about(WAIST, turn_z(0.20 * np.sin(a + 0.3)) @ turn_y(0.12) @ turn_x(-0.05 * np.sin(a)))
    hands = {'armL': (vec(0.10 - 0.20 * np.sin(a), 0.46, 0.78), (0.6, 0, -0.8)), 'armR': (vec(0.24 + 0.08 * np.sin(a), -0.42, 0.82), (1, 0.12, -0.12))}
    return wear(np.eye(4), hips, chest, stomps(t), hands, t)


def idle(t):
    a = TAU * t
    hands = {'armL': (vec(0.08, 0.48, 0.74), (0.5, 0, -0.9)), 'armR': (vec(0.24, -0.42, 0.80 + 0.012 * np.sin(a)), (1, 0.12, -0.25))}
    return wear(np.eye(4), about(HIP, np.eye(3), (0, 0, -0.02 + 0.006 * np.sin(a))), about(WAIST, turn_z(0.08 * np.sin(a)) @ turn_y(0.05)), planted(), hands, t)


def attack(t):
    """Leans in and rakes the nozzle across the front."""
    lean = float(track(t, (0, 0), (0.15, 1), (0.85, 1), (1, 0)))
    rake = 0.38 * np.sin(TAU * t) * lean
    hands = {'armL': (vec(0.30, 0.34, 0.96), (1, -0.5, 0)), 'armR': (vec(0.34, -0.26, 0.98), (1, 0.05, 0.0))}
    return wear(np.eye(4), about(HIP, np.eye(3), (0.0, 0, -0.06 * lean)), about(WAIST, turn_z(rake + 0.10) @ turn_y(0.12 * lean)), planted(0.10 * lean), hands, t)


def death(t):
    """The knees go, it drops forward onto the plate, and the drum rolls off."""
    fall = float(track(t, (0, 0), (0.22, 0.10), (0.62, 1.42), (0.74, 1.32), (1, 1.40)))
    sink = float(track(t, (0, 0), (0.30, -0.18), (0.62, -0.36), (1, -0.38)))
    loose = float(ease((t - 0.1) / 0.5))
    hips = about(HIP, turn_z(0.15 * t) @ turn_y(fall), (0.05 * t, 0, sink))
    hands = {'armL': (vec(0.20, 0.46, 0.80) * (1 - loose) + vec(0.02, 0.72, 1.48) * loose, (0.3, 0.3, 1)), 'armR': (vec(0.24, -0.42, 0.82) * (1 - loose) + vec(0.03, -0.74, 1.36) * loose, (0.3, -0.4, 1))}
    feet = {name: (spot * (1 - loose) + vec(-0.46, 0.22 * np.sign(spot[1]), 0.12) * loose, 1.2 * loose) for name, (spot, _) in planted().items()}
    roll = float(ease((t - 0.45) / 0.55))
    return wear(np.eye(4), hips, about(WAIST, turn_z(0.12 * loose) @ turn_y(0.05 * loose)), feet, hands, t, about(TANK, turn_y(-1.0 * roll) @ turn_z(0.35 * roll), vec(-0.05, 0.26, 0.10) * roll))


CLIPS = {'run': (run, 12, True), 'idle': (idle, 6, True), 'attack': (attack, 9, False), 'death': (death, 9, False)}


def soft(pose):
    return pose.whips
