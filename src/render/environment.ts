import * as THREE from 'three'

export const LEVEL = 1.9

export interface EnvUniforms {
  uTime: { value: number }
  uMapSize: { value: number }
  uFog: { value: THREE.Texture | null }
}

export const env: EnvUniforms = {
  uTime: { value: 0 },
  uMapSize: { value: 128 },
  uFog: { value: null },
}

const APPLY_ENV = /* glsl */ `
  outgoingLight += envGlow;
  outgoingLight = mix(vec3(0.006, 0.007, 0.012), outgoingLight, envSeen());
`

export interface EnvPatch {
  vertexHead?: string
  vertexNormal?: string
  vertexBody?: string
  fragmentHead?: string
  colorBody?: string
  normalBody?: string
  surfaceBody?: string
  glow?: string
  fogged: boolean
  uniforms?: Record<string, { value: unknown }>
}

export const patchMaterial = (material: THREE.Material, key: string, patch: EnvPatch): void => {
  material.customProgramCacheKey = (): string => key
  material.onBeforeCompile = (shader): void => {
    Object.assign(shader.uniforms, env, patch.uniforms ?? {})
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vEnvPos;\n${patch.vertexHead ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${patch.vertexNormal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${patch.vertexBody ?? ''}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 envWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          envWorld = instanceMatrix * envWorld;
        #endif
        vEnvPos = (modelMatrix * envWorld).xyz;`,
      )
    const seen = patch.fogged
      ? 'float envSeen() { vec2 f = texture2D(uFog, vEnvPos.xz / uMapSize).rg; return mix(0.0, mix(0.36, 1.0, f.r), f.g); }'
      : 'float envSeen() { return 1.0; }'
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vEnvPos;\nuniform float uTime;\nuniform float uMapSize;\nuniform sampler2D uFog;\n${seen}\n${patch.fragmentHead ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 envGlow = vec3(0.0);\n${patch.colorBody ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${patch.normalBody ?? ''}`)
      .replace('#include <lights_physical_fragment>', `${patch.surfaceBody ?? ''}\n#include <lights_physical_fragment>`)
      .replace('#include <opaque_fragment>', `${patch.glow ?? ''}\n${APPLY_ENV}\n#include <opaque_fragment>`)
  }
}
