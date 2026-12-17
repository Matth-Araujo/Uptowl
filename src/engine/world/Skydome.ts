import * as THREE from 'three';
import { computeSkydomePalette, type SkydomePalette } from '@/simulation/cameraMath';
import type { WeatherType } from '@/types/game';

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform vec3 uSunColor;
  uniform vec3 uCloudColor;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform float uSunDiscOpacity;
  uniform float uMoonOpacity;
  uniform float uStarOpacity;
  uniform float uCloudOpacity;
  uniform float uCloudsEnabled;
  uniform float uTime;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbmClouds(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * valueNoise(p);
      p = rot * p * 2.03 + vec2(7.1, 13.4);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;

    // Atmospheric vertical gradient (ground -> horizon -> zenith)
    vec3 col;
    if (h >= 0.0) {
      float t = pow(clamp(h, 0.0, 1.0), 0.55);
      col = mix(uHorizonColor, uZenithColor, t);
    } else {
      float t = pow(clamp(-h, 0.0, 1.0), 0.45);
      col = mix(uHorizonColor, uGroundColor, t);
    }

    // Subtle warm horizon scattering near the sun
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float horizonBand = pow(1.0 - clamp(abs(h), 0.0, 1.0), 4.0);
    col += uSunColor * pow(sunDot, 5.0) * horizonBand * 0.42 * max(uSunDiscOpacity, 0.25);

    // Sun halo + crisp disc
    if (uSunDiscOpacity > 0.005) {
      float halo = pow(sunDot, 48.0) * 0.55;
      float disc = smoothstep(0.9991, 0.99965, sunDot) * 2.2;
      col += uSunColor * (halo + disc) * uSunDiscOpacity;
    }

    // Moon halo + disc
    if (uMoonOpacity > 0.005 && h > -0.05) {
      float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
      float mHalo = pow(moonDot, 64.0) * 0.22;
      float mDisc = smoothstep(0.99935, 0.99975, moonDot) * 0.95;
      col += vec3(0.82, 0.88, 1.0) * (mHalo + mDisc) * uMoonOpacity;
    }

    // Twinkling procedural stars at night (crisp soft pinpoints)
    if (uStarOpacity > 0.01 && h > 0.04) {
      vec3 grid = dir * 320.0;
      vec3 cell = floor(grid);
      vec3 local = fract(grid) - 0.5;
      float rnd = hash31(cell);
      if (rnd > 0.994) {
        float dist = length(local);
        float pinpoint = smoothstep(0.28, 0.03, dist);
        float brightness = smoothstep(0.994, 0.9998, rnd);
        float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + fract(rnd * 97.0) * 3.0) + rnd * 628.0);
        float mask = smoothstep(0.04, 0.32, h);
        col += vec3(0.9, 0.94, 1.0) * pinpoint * brightness * twinkle * mask * uStarOpacity;
      }
    }

    // Soft drifting procedural clouds (disabled automatically on 'low' preset)
    if (uCloudsEnabled > 0.5 && uCloudOpacity > 0.01 && h > 0.02) {
      vec2 uv = dir.xz / (h + 0.22);
      vec2 drift = vec2(uTime * 0.008, uTime * 0.004);
      float n = fbmClouds(uv * 1.45 + drift);
      float coverage = mix(0.56, 0.34, clamp(uCloudOpacity, 0.0, 1.0));
      float cloudMask = smoothstep(coverage, coverage + 0.24, n);
      float horizonFade = smoothstep(0.02, 0.24, h);
      float sunRim = pow(sunDot, 6.0) * 0.28 * uSunDiscOpacity;
      vec3 litCloud = uCloudColor + uSunColor * sunRim;
      col = mix(col, litCloud, cloudMask * horizonFade * uCloudOpacity * 0.78);
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Single-draw-call procedural atmospheric skydome (sunset/night gradient, sun, moon,
 * twinkling stars, and optional soft drifting clouds). No external textures required.
 */
export class Skydome {
  public readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly sunZSign: 1 | -1;
  private elapsed = 0;

  private readonly uniforms = {
    uZenithColor: { value: new THREE.Color('#1d4ed8') },
    uHorizonColor: { value: new THREE.Color('#93c5fd') },
    uGroundColor: { value: new THREE.Color('#334155') },
    uSunColor: { value: new THREE.Color('#fff7ed') },
    uCloudColor: { value: new THREE.Color('#f8fafc') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4).normalize() },
    uMoonDir: { value: new THREE.Vector3(-0.4, -0.8, -0.4).normalize() },
    uSunDiscOpacity: { value: 1 },
    uMoonOpacity: { value: 0 },
    uStarOpacity: { value: 0 },
    uCloudOpacity: { value: 0.3 },
    uCloudsEnabled: { value: 1 },
    uTime: { value: 0 },
  };

  constructor(radius: number = 460, sunZSign: 1 | -1 = 1) {
    this.sunZSign = sunZSign;
    const geometry = new THREE.SphereGeometry(radius, 32, 20);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: true,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'ProceduralSkydome';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -100;
  }

  setCloudsEnabled(enabled: boolean): void {
    this.uniforms.uCloudsEnabled.value = enabled ? 1 : 0;
  }

  setVisible(visible: boolean): void {
    this.mesh.visible = visible;
  }

  update(
    minuteOfDay: number,
    weather: WeatherType,
    centerPosition: THREE.Vector3,
    dt: number,
  ): SkydomePalette {
    this.elapsed += dt;
    this.mesh.position.copy(centerPosition);

    const palette = computeSkydomePalette(minuteOfDay, weather, this.sunZSign);
    this.uniforms.uZenithColor.value.set(palette.zenithHex);
    this.uniforms.uHorizonColor.value.set(palette.horizonHex);
    this.uniforms.uGroundColor.value.set(palette.groundHex);
    this.uniforms.uSunColor.value.set(palette.sunColorHex);
    this.uniforms.uCloudColor.value.set(palette.cloudColorHex);
    this.uniforms.uSunDir.value.set(
      palette.sunDirection.x,
      palette.sunDirection.y,
      palette.sunDirection.z,
    );
    this.uniforms.uMoonDir.value.set(
      palette.moonDirection.x,
      palette.moonDirection.y,
      palette.moonDirection.z,
    );
    this.uniforms.uSunDiscOpacity.value = palette.sunDiscOpacity;
    this.uniforms.uMoonOpacity.value = palette.moonOpacity;
    this.uniforms.uStarOpacity.value = palette.starOpacity;
    this.uniforms.uCloudOpacity.value = palette.cloudOpacity;
    this.uniforms.uTime.value = this.elapsed;

    return palette;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
