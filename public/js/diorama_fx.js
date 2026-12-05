import * as THREE from '/three/build/three.module.js';

// =============================================================================
// DIORAMA FX — Studio IBL & Soft Satin PBR Helper (Used exclusively for Ski Race)
// =============================================================================

/**
 * Bake a lightweight warm-sky + aurora-turquoise-bounce PMREM environment texture
 * for the Aurora Ski Race map at zero per-frame cost.
 */
export function createDioramaEnvironment(renderer) {
  if (!renderer) return null;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xdcf2ec);

  const domeGeo = new THREE.SphereGeometry(24, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 zenith   = vec3(0.74, 0.91, 0.98);
        vec3 horizon  = vec3(1.00, 0.96, 0.87);
        vec3 lagoon   = vec3(0.24, 0.72, 0.70);
        vec3 deepPool = vec3(0.10, 0.40, 0.45);
        vec3 col = h >= 0.0
          ? mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.65))
          : mix(horizon, mix(lagoon, deepPool, pow(clamp(-h, 0.0, 1.0), 0.75)), smoothstep(0.0, 0.35, -h));
        vec3 sunDir = normalize(vec3(0.55, 0.72, 0.42));
        float sunDisk = pow(max(dot(vDir, sunDir), 0.0), 18.0);
        col += vec3(1.35, 1.24, 0.98) * sunDisk * 0.95;
        vec3 rimDir = normalize(vec3(-0.65, 0.42, -0.55));
        float rimGlow = pow(max(dot(vDir, rimDir), 0.0), 6.0);
        col += vec3(0.45, 0.78, 0.80) * rimGlow * 0.32;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const rt = pmrem.fromScene(envScene, 0.04);
  domeGeo.dispose();
  domeMat.dispose();
  pmrem.dispose();
  return rt.texture;
}

/**
 * Upgrade MeshToonMaterial / flatShading meshes in a Three.js group into
 * smooth Soft Satin MeshStandardMaterial (used only on the Aurora Ski Race map).
 */
export function upgradeGroupToDioramaPBR(rootGroup, {
  roughness = 0.65,
  metalness = 0.04,
  envMapIntensity = 0.82,
  smoothFlatShading = true,
  skipMaterials = null
} = {}) {
  const remap = new Map();
  if (!rootGroup) return remap;

  const convertMat = (m) => {
    if (!m || (skipMaterials && skipMaterials.has(m))) return m;
    if (remap.has(m)) return remap.get(m);

    if (m.isMeshToonMaterial || m.isMeshLambertMaterial) {
      const std = new THREE.MeshStandardMaterial({
        color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
        map: m.map || null,
        alphaMap: m.alphaMap || null,
        emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
        emissiveIntensity: m.emissiveIntensity ?? 1.0,
        transparent: Boolean(m.transparent),
        opacity: m.opacity ?? 1.0,
        alphaTest: m.alphaTest || 0,
        side: m.side ?? THREE.FrontSide,
        depthWrite: m.depthWrite ?? true,
        roughness: typeof m.roughness === 'number' ? THREE.MathUtils.clamp(m.roughness * 0.86, 0.42, 0.84) : roughness,
        metalness,
        envMapIntensity,
        flatShading: smoothFlatShading ? false : Boolean(m.flatShading),
        vertexColors: Boolean(m.vertexColors)
      });
      remap.set(m, std);
      return std;
    }

    if (m.isMeshStandardMaterial) {
      if (typeof m.envMapIntensity !== 'number' || m.envMapIntensity === 1.0) {
        m.envMapIntensity = envMapIntensity;
      }
      if (smoothFlatShading && m.flatShading) {
        m.flatShading = false;
        m.needsUpdate = true;
      }
    }
    return m;
  };

  rootGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(convertMat);
    } else {
      obj.material = convertMat(obj.material);
    }
  });

  return remap;
}
