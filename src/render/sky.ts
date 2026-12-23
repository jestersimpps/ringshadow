import * as THREE from 'three'

const SKY_VERTEX = /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const SKY_FRAGMENT = /* glsl */ `
varying vec3 vDir;
uniform vec3 uHaze;
void main() {
  vec3 d = normalize(vDir);
  vec3 zenith = vec3(0.30, 0.42, 0.66);
  vec3 horizon = mix(vec3(0.95, 0.90, 0.84), uHaze, 0.45);
  vec3 floorTone = uHaze * 0.34;
  vec3 c = mix(horizon, zenith, pow(clamp(d.y, 0.0, 1.0), 0.55));
  c = mix(c, floorTone, smoothstep(0.02, -0.12, d.y));
  float sun = max(dot(d, normalize(vec3(-0.55, 0.72, 0.42))), 0.0);
  c += vec3(1.0, 0.86, 0.66) * (pow(sun, 24.0) * 1.6 + pow(sun, 420.0) * 26.0);
  float back = max(dot(d, normalize(vec3(0.75, 0.25, -0.6))), 0.0);
  c += vec3(0.45, 0.62, 1.0) * pow(back, 7.0) * 1.1;
  gl_FragColor = vec4(c, 1.0);
}`

export const createSkyLight = (renderer: THREE.WebGLRenderer, haze: number): THREE.Texture => {
  const scene = new THREE.Scene()
  const material = new THREE.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, side: THREE.BackSide, uniforms: { uHaze: { value: new THREE.Color(haze) } } })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), material)
  scene.add(dome)
  const generator = new THREE.PMREMGenerator(renderer)
  const target = generator.fromScene(scene, 0.01, 0.1, 30)
  generator.dispose()
  dome.geometry.dispose()
  material.dispose()
  return target.texture
}
