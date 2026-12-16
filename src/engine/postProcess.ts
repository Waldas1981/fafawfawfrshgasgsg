import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/**
 * Lightweight, razor-clean Mine-imator 2.0 style cinema Depth-of-Field Bokeh pass.
 * Reads the WebGL2 linearised scene depth texture and performs a 12-tap Vogel-disk
 * gather weighted by circle-of-confusion so foreground subjects stay crisp.
 */
const DOF_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uNear: { value: 0.1 },
    uFar: { value: 320.0 },
    uFocusDist: { value: 5.0 },
    uFocusRange: { value: 3.5 },
    uMaxBlur: { value: 0.0 },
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

    void main() {
      vec3 center = texture2D(tDiffuse, vUv).rgb;
      if (uMaxBlur <= 0.001) {
        gl_FragColor = vec4(center, 1.0);
        return;
      }

      float cDepth = linearizeDepth(texture2D(tDepth, vUv).r);
      float cCoc = computeCoc(cDepth);
      if (cCoc < 0.02) {
        gl_FragColor = vec4(center, 1.0);
        return;
      }

      vec2 texel = (uMaxBlur * cCoc) / uResolution;
      vec3 acc = center;
      float wSum = 1.0;

      // 12-tap golden-angle Vogel disk (smooth round bokeh, zero grid banding)
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        float r = sqrt((fi + 0.5) / 12.0);
        float theta = fi * 2.39996323;
        vec2 off = vec2(cos(theta), sin(theta)) * r * texel;
        vec2 suv = clamp(vUv + off, vec2(0.001), vec2(0.999));
        float sDepth = linearizeDepth(texture2D(tDepth, suv).r);
        float sCoc = computeCoc(sDepth);
        // Prevent sharp foreground edges from bleeding into blurred background
        float fgGuard = (sDepth < cDepth) ? smoothstep(0.0, 0.35, sCoc) : 1.0;
        vec3 sCol = texture2D(tDiffuse, suv).rgb;
        // Subtle bokeh highlight boost (creamy Mine-imator lantern & sun bokeh circles)
        float luma = dot(sCol, vec3(0.2126, 0.7152, 0.0722));
        float w = (0.35 + 0.65 * sCoc) * fgGuard * (1.0 + smoothstep(0.75, 1.35, luma) * 0.65);
        acc += sCol * w;
        wSum += w;
      }

      gl_FragColor = vec4(acc / max(0.0001, wSum), 1.0);
    }
  `,
};

/**
 * Clean Mine-imator 2.0 final grade: vibrant color lift, silky contrast S-curve,
 * subtle horizontal anamorphic highlight streak on blazing sun/sword peaks,
 * clean soft vignette, and zero dirty film grain.
 */
const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uChromatic: { value: 0 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color('#fff5d6') },
    uVignette: { value: 0.2 },
    uGrain: { value: 0.0 },
    uFade: { value: 1.0 },
    uLetterbox: { value: 0.0 },
    uShadowTint: { value: new THREE.Color('#1a3352') },
    uHighlightTint: { value: new THREE.Color('#fff3dc') },
    uTintAmount: { value: 0.1 },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.18 },
    uStreak: { value: 0.0 },
    uTexelX: { value: 1 / 1280 },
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
    uniform float uStreak;
    uniform float uTexelX;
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
        vec2 offset = centered * uChromatic * (0.35 + dist * 1.2);
        col.r = texture2D(tDiffuse, clamp(vUv + offset, 0.0, 1.0)).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, clamp(vUv - offset, 0.0, 1.0)).b;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Delicate Mine-imator 2.0 horizontal anamorphic lens streak on bright peaks
      if (uStreak > 0.001) {
        vec3 st = vec3(0.0);
        for (int i = 1; i <= 5; i++) {
          float fi = float(i);
          float dx = fi * fi * 2.8 * uTexelX;
          float w = (6.0 - fi) * 0.065;
          vec3 sL = texture2D(tDiffuse, clamp(vUv - vec2(dx, 0.0), 0.0, 1.0)).rgb;
          vec3 sR = texture2D(tDiffuse, clamp(vUv + vec2(dx, 0.0), 0.0, 1.0)).rgb;
          float bL = smoothstep(0.84, 1.0, dot(sL, vec3(0.299, 0.587, 0.114)));
          float bR = smoothstep(0.84, 1.0, dot(sR, vec3(0.299, 0.587, 0.114)));
          st += (sL * bL + sR * bR) * w;
        }
        col += st * uStreak;
      }

      // Smooth shadow-preserving contrast (keeps bright Mine-imator airiness!)
      vec3 lifted = col + vec3(0.012) * (1.0 - col) * (1.0 - col);
      col = clamp((lifted - 0.5) * uContrast + 0.5, 0.0, 1.0);

      // Gentle shadow/highlight split-tone
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 graded = mix(uShadowTint, uHighlightTint, smoothstep(0.18, 0.84, luma));
      col = mix(col, col * graded * 1.24, uTintAmount);

      // Vibrance-weighted saturation (makes lush greens, azure skies & aqua diamonds pop without clipping!)
      float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float curSat = maxC - minC;
      float vibSat = 1.0 + (uSaturation - 1.0) * (1.0 - curSat * 0.35);
      col = mix(vec3(l2), col, vibSat);

      // Impact flash overlay
      col = mix(col, uFlashColor, clamp(uFlash, 0.0, 0.92));

      // Clean soft edge vignette
      float vig = smoothstep(1.02, 0.34, dist * (1.0 + uVignette * 0.78));
      col *= mix(1.0 - uVignette * 0.65, 1.0, vig);

      if (uGrain > 0.0005) {
        float n = hash12(gl_FragCoord.xy + vec2(fract(uTime * 17.3) * 251.0, fract(uTime * 31.7) * 197.0)) - 0.5;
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

class DofPass extends ShaderPass {
  constructor() {
    super(DOF_SHADER);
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
    if (!dt || (this.uniforms.uMaxBlur.value as number) <= 0.001) {
      this.uniforms.uMaxBlur.value = 0;
    } else {
      this.uniforms.tDepth.value = dt;
    }
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
  }
}

export interface PostPipeline {
  composer: EffectComposer;
  dof: ShaderPass;
  bloom: UnrealBloomPass;
  grade: ShaderPass;
  depthTexture: THREE.DepthTexture;
  setDof: (focusDist: number, focusRange: number, maxBlur: number, near?: number, far?: number) => void;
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
  const depthTexture = makeDepth(width, height);
  const depthTexture2 = makeDepth(width, height);

  // Give BOTH ping-pong targets independent depthTextures so DOF never hits a WebGL2 feedback loop!
  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    depthBuffer: true,
    depthTexture,
    samples: 0,
  });

  const composer = new EffectComposer(renderer, rt);
  composer.renderTarget2.depthTexture = depthTexture2;
  composer.setPixelRatio(1);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const dof = new DofPass();
  dof.uniforms.tDepth.value = depthTexture;
  dof.uniforms.uResolution.value.set(width, height);
  composer.addPass(dof);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Silky selective Mine-imator 2.0 bloom (only bright peaks, never washes out blue sky or gold text!)
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
    0.16,
    0.32,
    0.9,
  );
  composer.addPass(bloom);

  const grade = new ShaderPass(GRADE_SHADER);
  grade.uniforms.uTexelX.value = 1 / Math.max(1, width);
  composer.addPass(grade);

  return {
    composer,
    dof,
    bloom,
    grade,
    depthTexture,
    setDof: (focusDist, focusRange, maxBlur, near = 0.1, far = 320) => {
      dof.uniforms.uFocusDist.value = focusDist;
      dof.uniforms.uFocusRange.value = focusRange;
      dof.uniforms.uMaxBlur.value = maxBlur;
      dof.uniforms.uNear.value = near;
      dof.uniforms.uFar.value = far;
      dof.enabled = maxBlur > 0.001;
    },
    setSize: (w, h) => {
      composer.setSize(w, h);
      dof.uniforms.uResolution.value.set(w, h);
      bloom.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
      grade.uniforms.uTexelX.value = 1 / Math.max(1, w);
    },
    dispose: () => {
      depthTexture.dispose();
      depthTexture2.dispose();
      bloom.dispose();
      rt.dispose();
      composer.dispose();
    },
  };
}
