import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/**
 * Combined zero-feedback-loop Atmosphere + Cinema DOF pass:
 * 1. Real occlusion-based screen-space volumetric crepuscular god-rays (Complementary / BSL Shaders style):
 *    reads `readBuffer.depthTexture` (so every 1-pixel alphaTest spruce leaf needle gap & tree trunk
 *    casts crisp diagonal moonlight shafts straight from the glowing square full moon!).
 * 2. 12-tap golden-angle Vogel-disk Depth-of-Field bokeh weighted by linearised circle-of-confusion
 *    with foreground edge-bleed protection.
 * Combining both into ONE ShaderPass after RenderPass guarantees zero WebGL2 depth-buffer feedback loops
 * and avoids an extra full-resolution HalfFloat blit.
 */
const ATMOSPHERE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uNear: { value: 0.1 },
    uFar: { value: 260.0 },
    uFocusDist: { value: 5.0 },
    uFocusRange: { value: 3.5 },
    uMaxBlur: { value: 0.0 },
    uGodRayStrength: { value: 0.0 },
    uGodRayDensity: { value: 0.94 },
    uGodRayDecay: { value: 0.964 },
    uMoonUv: { value: new THREE.Vector2(0.74, 0.86) },
    uGodRayColor: { value: new THREE.Color('#6ea4e8') },
    uAspect: { value: 16 / 9 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uNear;
    uniform float uFar;
    uniform float uFocusDist;
    uniform float uFocusRange;
    uniform float uMaxBlur;
    uniform float uGodRayStrength;
    uniform float uGodRayDensity;
    uniform float uGodRayDecay;
    uniform vec2 uMoonUv;
    uniform vec3 uGodRayColor;
    uniform float uAspect;
    varying vec2 vUv;

    float linearizeDepth(float d) {
      float z = d * 2.0 - 1.0;
      return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
    }

    float computeCoc(float dist) {
      float diff = abs(dist - uFocusDist);
      float excess = max(0.0, diff - uFocusRange * 0.5);
      return clamp(excess / max(0.25, uFocusRange * 1.45), 0.0, 1.0);
    }

    // Interleaved gradient noise eliminates radial banding cleanly without grainy flicker
    float ign(vec2 p) {
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
    }

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float rawDepth = texture2D(tDepth, vUv).r;
      float cDepth = linearizeDepth(rawDepth);

      // --- 1. Depth-of-Field Bokeh (foreground-guarded 12-tap Vogel disk) ---
      if (uMaxBlur > 0.001) {
        float cCoc = computeCoc(cDepth);
        if (cCoc >= 0.02) {
          vec2 texel = (uMaxBlur * cCoc) / uResolution;
          vec3 acc = col;
          float wSum = 1.0;
          for (int i = 0; i < 12; i++) {
            float fi = float(i);
            float r = sqrt((fi + 0.5) / 12.0);
            float theta = fi * 2.39996323;
            vec2 off = vec2(cos(theta), sin(theta)) * r * texel;
            vec2 suv = clamp(vUv + off, vec2(0.001), vec2(0.999));
            float sDepth = linearizeDepth(texture2D(tDepth, suv).r);
            float sCoc = computeCoc(sDepth);
            float fgGuard = (sDepth < cDepth) ? smoothstep(0.0, 0.35, sCoc) : 1.0;
            vec3 sCol = texture2D(tDiffuse, suv).rgb;
            float luma = dot(sCol, vec3(0.2126, 0.7152, 0.0722));
            float w = (0.35 + 0.65 * sCoc) * fgGuard * (1.0 + smoothstep(0.7, 1.6, luma) * 0.55);
            acc += sCol * w;
            wSum += w;
          }
          col = acc / max(0.0001, wSum);
        }
      }

      // --- 2. Occlusion-Based Volumetric Moonlight Crepuscular God-Rays ---
      if (uGodRayStrength > 0.001) {
        vec2 delta = (vUv - uMoonUv) * (uGodRayDensity / 52.0);
        vec2 suv = vUv;
        float jitter = ign(gl_FragCoord.xy);
        suv -= delta * jitter;

        float illumDecay = 1.0;
        float rayAccum = 0.0;
        for (int i = 0; i < 52; i++) {
          suv -= delta;
          // Stop safely if outside viewport
          float inBounds = step(0.0, suv.x) * step(suv.x, 1.0) * step(0.0, suv.y) * step(suv.y, 1.0);
          vec2 cuv = clamp(suv, vec2(0.001), vec2(0.999));
          float sd = texture2D(tDepth, cuv).r;
          // Sky & full moon sit at depth ~1.0 (depthWrite: false / far sky dome); spruce trees & leaves occlude!
          float linS = linearizeDepth(sd);
          float skyOpen = smoothstep(85.0, 155.0, linS);
          // Focus ray brightness tightly around the glowing square moon (keeps upper sky rich midnight-black!)
          vec2 diffM = (cuv - uMoonUv) * vec2(uAspect, 1.0);
          float dMoon = length(diffM);
          float moonSource = exp(-dMoon * 5.2) * 1.55 + exp(-dMoon * 2.4) * 0.14;
          rayAccum += skyOpen * moonSource * illumDecay * inBounds;
          illumDecay *= uGodRayDecay;
        }
        // Soft radial attenuation so shafts fan gracefully down across the misty forest without washing out far corners
        vec2 diffC = (vUv - uMoonUv) * vec2(uAspect, 1.0);
        float radialFade = exp(-length(diffC) * 0.72);
        // Slightly fade rays right on top of the solid moon disc so its crisp white pixels stay sharp
        float moonCoreGuard = smoothstep(0.03, 0.14, length(diffC));
        float depthBoost = mix(0.62, 1.15, smoothstep(4.0, 28.0, cDepth));
        float ray = (rayAccum / 52.0) * uGodRayStrength * radialFade * depthBoost * (0.45 + 0.55 * moonCoreGuard);
        col += uGodRayColor * ray;
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

/**
 * Moody filmic shader-mod final grade:
 * preserves deep velvety blacks (no ugly crushed plastic banding), clean split-tone
 * (warm sepia-charcoal for dark room, icy midnight-slate for snowy taiga),
 * gentle organic vignette, and optional hairline cinematic micro-dither to prevent 8-bit fog banding.
 */
const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uChromatic: { value: 0 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color('#dbeafe') },
    uVignette: { value: 0.42 },
    uGrain: { value: 0.008 },
    uFade: { value: 1.0 },
    uLetterbox: { value: 0.0 },
    uShadowTint: { value: new THREE.Color('#0c1829') },
    uHighlightTint: { value: new THREE.Color('#fff5e6') },
    uTintAmount: { value: 0.12 },
    uContrast: { value: 1.05 },
    uSaturation: { value: 1.04 },
    uLift: { value: 0.004 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uChromatic;
    uniform float uFlash;
    uniform vec3 uFlashColor;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uFade;
    uniform float uLetterbox;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uTintAmount;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uLift;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);

      vec3 col;
      if (uChromatic > 0.0001) {
        vec2 offset = centered * uChromatic * (0.4 + dist * 1.4);
        col.r = texture2D(tDiffuse, clamp(vUv + offset, 0.0, 1.0)).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, clamp(vUv - offset, 0.0, 1.0)).b;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Subtle filmic shadow lift & smooth contrast curve
      col = col + vec3(uLift) * (1.0 - col) * (1.0 - col);
      col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);

      // Subtle split-tone (warm sepia or cold midnight indigo)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 graded = mix(uShadowTint * 1.9, uHighlightTint, smoothstep(0.12, 0.85, luma));
      col = mix(col, col * graded, uTintAmount);

      // Natural saturation control
      float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l2), col, uSaturation);

      // Flash overlay (e.g. subtle lamp flicker snap or title reveal breath)
      col = mix(col, uFlashColor, clamp(uFlash, 0.0, 0.85));

      // Velvety dark vignette (matches deep moody corners of image-1 & image-2!)
      float vig = smoothstep(0.98, 0.24, dist * (1.0 + uVignette * 0.92));
      col *= mix(1.0 - uVignette * 0.88, 1.0, vig);

      // Ultra-fine dithering prevents ugly 8-bit gradient banding in dark volumetric fog!
      if (uGrain > 0.0001) {
        float n = hash12(gl_FragCoord.xy + vec2(fract(uTime * 13.7) * 251.0, fract(uTime * 29.3) * 197.0)) - 0.5;
        col += n * uGrain;
      }

      col = clamp(col, 0.0, 1.0) * uFade;

      if (uLetterbox > 0.001 && (vUv.y < uLetterbox || vUv.y > 1.0 - uLetterbox)) {
        col = vec3(0.0);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

class AtmospherePass extends ShaderPass {
  constructor() {
    super(ATMOSPHERE_SHADER);
    this.needsSwap = true;
  }

  public override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ): void {
    const dt = readBuffer.depthTexture;
    if (!dt) {
      this.uniforms.uMaxBlur.value = 0;
      this.uniforms.uGodRayStrength.value = 0;
    } else {
      this.uniforms.tDepth.value = dt;
    }
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
  }
}

export interface PostPipeline {
  composer: EffectComposer;
  atmosphere: ShaderPass;
  bloom: UnrealBloomPass;
  grade: ShaderPass;
  setDof: (focusDist: number, focusRange: number, maxBlur: number, near?: number, far?: number) => void;
  setGodRays: (strength: number, moonU?: number, moonV?: number, colorHex?: string, near?: number, far?: number) => void;
  setSize: (w: number, h: number) => void;
  dispose: () => void;
}

export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): PostPipeline {
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const makeDepth = (w: number, h: number) => {
    const dt = new THREE.DepthTexture(w, h);
    dt.type = isWebGL2 ? THREE.FloatType : THREE.UnsignedShortType;
    dt.format = THREE.DepthFormat;
    dt.minFilter = THREE.NearestFilter;
    dt.magFilter = THREE.NearestFilter;
    return dt;
  };
  const depthTexture1 = makeDepth(width, height);
  const depthTexture2 = makeDepth(width, height);

  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    depthBuffer: true,
    depthTexture: depthTexture1,
    samples: 0,
  });

  const composer = new EffectComposer(renderer, rt);
  composer.renderTarget2.depthTexture = depthTexture2;
  composer.setPixelRatio(1);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const atmosphere = new AtmospherePass();
  atmosphere.uniforms.tDepth.value = depthTexture1;
  atmosphere.uniforms.uResolution.value.set(width, height);
  atmosphere.uniforms.uAspect.value = width / Math.max(1, height);
  composer.addPass(atmosphere);

  // Soft silky selective HDR bloom (moon glow, recessed ceiling lamp halo, glowing recessed eyes, lantern!)
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
    0.28,
    0.58,
    0.82,
  );
  composer.addPass(bloom);

  // Tone-map (AgX) + linear->sRGB after HDR bloom so moon/lamp/eyes have silky filmic halation!
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const grade = new ShaderPass(GRADE_SHADER);
  composer.addPass(grade);

  return {
    composer,
    atmosphere,
    bloom,
    grade,
    setDof: (focusDist, focusRange, maxBlur, near = 0.1, far = 260) => {
      atmosphere.uniforms.uFocusDist.value = focusDist;
      atmosphere.uniforms.uFocusRange.value = focusRange;
      atmosphere.uniforms.uMaxBlur.value = maxBlur;
      atmosphere.uniforms.uNear.value = near;
      atmosphere.uniforms.uFar.value = far;
    },
    setGodRays: (strength, moonU = 0.74, moonV = 0.86, colorHex = '#6ea4e8', near = 0.1, far = 260) => {
      atmosphere.uniforms.uGodRayStrength.value = strength;
      (atmosphere.uniforms.uMoonUv.value as THREE.Vector2).set(moonU, moonV);
      (atmosphere.uniforms.uGodRayColor.value as THREE.Color).set(colorHex);
      atmosphere.uniforms.uNear.value = near;
      atmosphere.uniforms.uFar.value = far;
    },
    setSize: (w, h) => {
      composer.setSize(w, h);
      atmosphere.uniforms.uResolution.value.set(w, h);
      atmosphere.uniforms.uAspect.value = w / Math.max(1, h);
      bloom.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    },
    dispose: () => {
      depthTexture1.dispose();
      depthTexture2.dispose();
      bloom.dispose();
      rt.dispose();
      composer.dispose();
    },
  };
}
