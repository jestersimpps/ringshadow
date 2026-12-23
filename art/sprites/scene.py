"""The game's camera and sun, rebuilt in Blender so a photograph matches the match exactly."""
import math

import bpy
import numpy as np

PITCH = 0.96
SUN = (-34, -22, 48)


def reset(width, height, samples, span, look=(0, 0, 0.3)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.use_persistent_data = True
    scene.view_settings.view_transform = 'Standard'
    lens = bpy.data.cameras.new('camera')
    lens.type = 'ORTHO'
    lens.ortho_scale = span
    camera = bpy.data.objects.new('camera', lens)
    camera.location = (look[0], look[1] - math.cos(PITCH) * 12, look[2] + math.sin(PITCH) * 12)
    camera.rotation_euler = (math.pi / 2 - PITCH, 0, 0)
    scene.collection.objects.link(camera)
    scene.camera = camera
    light('sun', SUN, 4.3, (1.0, 0.86, 0.66), 2.0)
    light('rim', (30, 26, 16), 2.6, (0.50, 0.66, 1.0), 12.0)
    world = bpy.data.worlds.new('sky')
    scene.world = world
    world.use_nodes = True
    surround(world.node_tree)
    return scene


def surround(tree):
    nodes, links = tree.nodes, tree.links
    way = nodes.new('ShaderNodeTexCoord')
    split = nodes.new('ShaderNodeSeparateXYZ')
    ramp = nodes.new('ShaderNodeValToRGB')
    lift = nodes.new('ShaderNodeMapRange')
    lift.inputs['From Min'].default_value = -1
    links.new(way.outputs['Generated'], split.inputs[0])
    links.new(split.outputs['Z'], lift.inputs['Value'])
    links.new(lift.outputs['Result'], ramp.inputs['Fac'])
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.42, (0.30, 0.19, 0.11, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.95, (0.36, 0.48, 0.74, 1)
    middle = ramp.color_ramp.elements.new(0.54)
    middle.color = (0.72, 0.66, 0.60, 1)
    links.new(ramp.outputs['Color'], nodes['Background'].inputs['Color'])
    nodes['Background'].inputs['Strength'].default_value = 0.6


def light(name, way, power, color, softness):
    data = bpy.data.lights.new(name, 'SUN')
    data.energy, data.color, data.angle = power, color, math.radians(softness)
    lamp = bpy.data.objects.new(name, data)
    from mathutils import Vector
    lamp.rotation_euler = Vector(way).to_track_quat('Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(lamp)


def material(fleshy=True):
    m = bpy.data.materials.new('hide')
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    shader = nodes['Principled BSDF']

    def attribute(name):
        node = nodes.new('ShaderNodeAttribute')
        node.attribute_name = name
        return node

    tint, surface = attribute('tint'), attribute('surface')
    split = nodes.new('ShaderNodeSeparateColor')
    links.new(surface.outputs['Color'], split.inputs[0])
    links.new(tint.outputs['Color'], shader.inputs['Base Color'])
    links.new(split.outputs[0], shader.inputs['Roughness'])
    shader.inputs['Subsurface Weight'].default_value = 0.08 if fleshy else 0.0
    shader.inputs['Subsurface Radius'].default_value = (0.05, 0.016, 0.012)
    shader.inputs['Subsurface Scale'].default_value = 0.5
    wet = nodes.new('ShaderNodeMapRange')
    wet.inputs['From Min'].default_value, wet.inputs['From Max'].default_value = 0.48, 0.18
    wet.inputs['To Min'].default_value, wet.inputs['To Max'].default_value = 0.0, 0.32
    links.new(split.outputs[0], wet.inputs['Value'])
    links.new(wet.outputs['Result'], shader.inputs['Coat Weight'])
    shader.inputs['Coat Roughness'].default_value = 0.16
    links.new(tint.outputs['Color'], shader.inputs['Emission Color'])
    glow = nodes.new('ShaderNodeMath')
    glow.operation = 'MULTIPLY'
    glow.inputs[1].default_value = 0.75
    links.new(split.outputs[2], glow.inputs[0])
    links.new(glow.outputs[0], shader.inputs['Emission Strength'])
    m.cycles.emission_sampling = 'NONE'
    marks = nodes.new('ShaderNodeOutputAOV')
    marks.aov_name = 'marks'
    links.new(surface.outputs['Color'], marks.inputs['Color'])
    return m


def split_marks(folder):
    scene = bpy.context.scene
    layer = scene.view_layers[0].aovs.add()
    layer.name, layer.type = 'marks', 'COLOR'
    scene.use_nodes = True
    nodes, links = scene.node_tree.nodes, scene.node_tree.links
    writer = nodes.new('CompositorNodeOutputFile')
    writer.base_path = str(folder)
    writer.format.file_format, writer.format.color_mode = 'PNG', 'RGB'
    writer.format.color_management = 'OVERRIDE'
    writer.format.view_settings.view_transform = 'Raw'
    links.new(nodes['Render Layers'].outputs['marks'], writer.inputs[0])
    return writer


def mesh(name, points, quads, tint, gloss, team, glow, hide):
    data = bpy.data.meshes.new(name)
    data.vertices.add(len(points))
    data.vertices.foreach_set('co', points.astype(np.float32).ravel())
    data.loops.add(quads.size)
    data.loops.foreach_set('vertex_index', quads.astype(np.int32).ravel())
    data.polygons.add(len(quads))
    data.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
    data.polygons.foreach_set('use_smooth', np.ones(len(quads), dtype=bool))
    one = np.ones((len(points), 1), dtype=np.float32)
    for label, values in (('tint', np.hstack([tint, one])), ('surface', np.hstack([gloss[:, None], team[:, None], glow[:, None], one]))):
        data.attributes.new(label, 'FLOAT_COLOR', 'POINT').data.foreach_set('color', values.astype(np.float32).ravel())
    data.update(calc_edges=True)
    data.materials.append(hide)
    body = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(body)
    return body


def cutout(name, skin):
    """A body that is never seen itself but hides whatever is behind it."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    links.new(nodes.new('ShaderNodeHoldout').outputs[0], nodes['Material Output'].inputs['Surface'])
    count = len(skin.points)
    plain = np.zeros(count, dtype=np.float32)
    body = mesh(name, skin.points, skin.quads, np.zeros((count, 3), dtype=np.float32), plain, plain, plain, m)
    body.visible_shadow = body.visible_diffuse = body.visible_glossy = False
    return body
