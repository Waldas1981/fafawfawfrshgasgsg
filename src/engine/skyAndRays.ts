import * as THREE from 'three';

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uSunPower;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col;
    if (h >= 0.0) {
      float t1 = smoothstep(0.0, 0.22, h);
      float t2 = smoothstep(0.16, 0.72, h);
      col = mix(uHorizon, uMid, t1);
      col = mix(col, uZenith, t2);
    } else {
      col = mix(uHorizon, uGround, smoothstep(0.0, -0.52, h));
    }
    float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
    float haloWide = pow(sunDot, 7.0) * 0.12 * uSunPower;
    float haloTight = pow(sunDot, 48.0) * 0.28 * uSunPower;
    float horizonGlow = pow(sunDot, 3.0) * exp(-abs(h) * 8.5) * 0.16 * uSunPower;
    col += uSunColor * (haloWide + haloTight + horizonGlow);
    // Crisp tiny square Minecraft pixel stars in darker twilight upper sky
    float skyDark = smoothstep(0.32, 0.05, dot(col, vec3(0.3, 0.5, 0.2)));
    vec2 starUv = floor(vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0))) * 78.0);
    float starHash = fract(sin(dot(starUv, vec2(127.1, 311.7))) * 43758.5453);
    float star = step(0.994, starHash) * smoothstep(0.14, 0.48, h) * skyDark;
    col += vec3(0.95, 0.97, 1.0) * star * 0.85;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export interface SkyDome {
  mesh: THREE.Mesh;
  uniforms: {
    uZenith: { value: THREE.Color };
    uMid: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uGround: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunPower: { value: number };
  };
  setPalette: (
    zenith: string,
    mid: string,
    horizon: string,
    ground: string,
    sunColor: string,
    sunDir: [number, number, number],
    sunPower: number,
  ) => void;
}

export function createSkyDome(): SkyDome {
  const uniforms = {
    uZenith: { value: new THREE.Color('#27407a') },
    uMid: { value: new THREE.Color('#8e7db5') },
    uHorizon: { value: new THREE.Color('#ffb56b') },
    uGround: { value: new THREE.Color('#3b2f2a') },
    uSunColor: { value: new THREE.Color('#ffe0a3') },
    uSunDir: { value: new THREE.Vector3(-0.08, 0.19, -0.98).normalize() },
    uSunPower: { value: 1.0 },
  };

  const mat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    uniforms,
    setPalette: (z, m, h, g, sc, sd, sp) => {
      uniforms.uZenith.value.set(z);
      uniforms.uMid.value.set(m);
      uniforms.uHorizon.value.set(h);
      uniforms.uGround.value.set(g);
      uniforms.uSunColor.value.set(sc);
      uniforms.uSunDir.value.set(sd[0], sd[1], sd[2]).normalize();
      uniforms.uSunPower.value = sp;
    },
  };
}

const RAY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RAY_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float edgeX = smoothstep(0.0, 0.45, vUv.x) * smoothstep(1.0, 0.55, vUv.x);
    float fadeY = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
    float shimmer = 0.84 + 0.16 * sin(uTime * 1.9 + vUv.x * 12.0 + vUv.y * 4.0);
    float a = edgeX * edgeX * fadeY * uOpacity * shimmer;
    if (a < 0.002) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

export interface GodRayMaterial {
  mat: THREE.ShaderMaterial;
  uniforms: {
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
    uTime: { value: number };
  };
}

export function createGodRayMaterial(colorHex: string, opacity: number): GodRayMaterial {
  const uniforms = {
    uColor: { value: new THREE.Color(colorHex) },
    uOpacity: { value: opacity },
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: RAY_VERT,
    fragmentShader: RAY_FRAG,
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  return { mat, uniforms };
}

/** Iconic crisp square Minecraft sun with bright bloomable core + delicate Mine-imator halo */
export function createSquareSun(size: number, glowSprite: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.42, 1.24, 0.88), // Crisp radiant square Mine-imator sun (zero blowout!)
      fog: false,
      depthWrite: false,
    }),
  );
  g.add(core);

  const rim = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 1.22, size * 1.22),
    new THREE.MeshBasicMaterial({
      color: '#ffe08a',
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      fog: false,
      depthWrite: false,
    }),
  );
  rim.position.z = -0.1;
  g.add(rim);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowSprite,
      color: '#ffbe55',
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      fog: false,
      depthWrite: false,
    }),
  );
  halo.scale.set(size * 3.0, size * 3.0, 1);
  g.add(halo);
  return g;
}
