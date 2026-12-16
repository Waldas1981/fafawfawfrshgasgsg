import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uChromatic: { value: 0 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color('#fff5d6') },
    uVignette: { value: 0.34 },
    uGrain: { value: 0.025 },
    uFade: { value: 1.0 }, // 1 = visible, 0 = black
    uLetterbox: { value: 0.0 }, // 0 = off, ~0.115 = 2.39:1 bars
    uShadowTint: { value: new THREE.Color('#0c1b2a') },
    uHighlightTint: { value: new THREE.Color('#ffeed8') },
    uTintAmount: { value: 0.16 },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.12 },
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
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);

      // Subtle radial chromatic aberration on impact hits
      vec2 offset = centered * uChromatic * (0.4 + dist * 1.4);
      vec3 col;
      if (uChromatic > 0.0001) {
        col.r = texture2D(tDiffuse, clamp(vUv + offset, 0.0, 1.0)).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, clamp(vUv - offset, 0.0, 1.0)).b;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Contrast S-curve
      col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);

      // Split-tone grade (shadows vs highlights)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 graded = mix(uShadowTint, uHighlightTint, smoothstep(0.15, 0.85, luma));
      col = mix(col, col * graded * 1.22, uTintAmount);

      // Saturation
      float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l2), col, uSaturation);

      // Impact flash overlay
      col = mix(col, uFlashColor, clamp(uFlash, 0.0, 0.92));

      // Vignette
      float vig = smoothstep(0.95, 0.25, dist * (1.0 + uVignette));
      col *= mix(1.0 - uVignette * 0.85, 1.0, vig);

      // Deterministic fine film grain
      float n = hash12(gl_FragCoord.xy + vec2(fract(uTime * 17.3) * 251.0, fract(uTime * 31.7) * 197.0)) - 0.5;
      col += n * uGrain;

      // Global fade in / out
      col = clamp(col, 0.0, 1.0) * uFade;

      // Optional cinematic letterbox bars
      if (uLetterbox > 0.001 && (vUv.y < uLetterbox || vUv.y > 1.0 - uLetterbox)) {
        col = vec3(0.0);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export interface PostPipeline {
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  grade: ShaderPass;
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
  const maxSamples = renderer.capabilities.isWebGL2 ? renderer.capabilities.maxSamples : 0;
  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: Math.min(4, maxSamples || 0),
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Half-res post-tonemap bloom: silky selective glow without HDR flashbang blowouts
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
    0.24,
    0.36,
    0.84,
  );
  composer.addPass(bloom);

  const grade = new ShaderPass(GRADE_SHADER);
  composer.addPass(grade);

  return {
    composer,
    bloom,
    grade,
    setSize: (w: number, h: number) => {
      composer.setSize(w, h);
      bloom.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    },
    dispose: () => {
      bloom.dispose();
      rt.dispose();
      composer.dispose();
    },
  };
}
