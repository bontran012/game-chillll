import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function isSimpleSolidMaterial(mat) {
  if (!mat || Array.isArray(mat)) return false;
  if (mat.isShaderMaterial || mat.isPointsMaterial || mat.isLineBasicMaterial || mat.isSpriteMaterial) return false;
  if (mat.map || mat.alphaMap || mat.emissiveMap || mat.roughnessMap || mat.metalnessMap || mat.normalMap || mat.bumpMap) return false;
  if (mat.transparent) return false;
  return Boolean(mat.isMeshBasicMaterial || mat.isMeshStandardMaterial || mat.isMeshLambertMaterial || mat.isMeshToonMaterial || mat.isMeshPhongMaterial);
}

function getBucketKey(mat, castShadow, receiveShadow) {
  if (isSimpleSolidMaterial(mat)) {
    const em = mat.emissive ? mat.emissive.getHex() : 0;
    const emI = mat.emissiveIntensity ?? 1;
    const rough = mat.roughness ?? 1;
    const metal = mat.metalness ?? 0;
    const flat = mat.flatShading ? 1 : 0;
    const side = mat.side ?? THREE.FrontSide;
    return `solid|${mat.type}|s${side}|f${flat}|r${rough.toFixed(2)}|m${metal.toFixed(2)}|e${em}|ei${emI.toFixed(2)}|cs${castShadow ? 1 : 0}|rs${receiveShadow ? 1 : 0}`;
  }
  return null;
}

function prepareGeometry(mesh, rootInvMatrix, bakeColor) {
  const src = mesh.geometry;
  if (!src || !src.attributes || !src.attributes.position) return null;
  if (src.morphAttributes && Object.keys(src.morphAttributes).length > 0) return null;

  let geo = src.index ? src.toNonIndexed() : src.clone();
  if (!geo.attributes.normal) geo.computeVertexNormals();

  // Keep only position, normal, and optionally vertex color so mergeGeometries never fails attribute mismatch
  for (const attrName of Object.keys(geo.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'color') {
      geo.deleteAttribute(attrName);
    }
  }

  const m = new THREE.Matrix4().multiplyMatrices(rootInvMatrix, mesh.matrixWorld);
  geo.applyMatrix4(m);

  const count = geo.attributes.position.count;
  if (!geo.attributes.color) {
    const col = bakeColor || new THREE.Color(0xffffff);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  } else if (bakeColor) {
    const colAttr = geo.attributes.color;
    const arr = colAttr.array;
    const itemSize = colAttr.itemSize || 3;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = arr[i * itemSize] * bakeColor.r;
      colors[i * 3 + 1] = arr[i * itemSize + 1] * bakeColor.g;
      colors[i * 3 + 2] = arr[i * itemSize + 2] * bakeColor.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  return geo;
}

/**
 * Gộp toàn bộ mesh tĩnh cùng thuộc tính vật liệu (nướng màu material vào vertexColors)
 * để giảm hàng nghìn WebGL draw calls xuống còn vài chục draw calls.
 */
export function mergeStaticGroup(rootGroup, { skipSet = null, disableShadowsOnMerged = false } = {}) {
  if (!rootGroup) return { beforeMeshes: 0, mergedMeshes: 0 };
  rootGroup.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();

  const skipRoots = skipSet instanceof Set ? skipSet : new Set(Array.isArray(skipSet) ? skipSet : []);
  const buckets = new Map();
  let candidateCount = 0;

  const walk = (obj) => {
    if (!obj || skipRoots.has(obj) || obj.userData?.dynamic || obj.userData?.animated) return;
    if (obj.isMesh && !obj.isInstancedMesh && !obj.isSkinnedMesh) {
      const mat = obj.material;
      const cs = disableShadowsOnMerged ? false : Boolean(obj.castShadow);
      const rs = Boolean(obj.receiveShadow);
      const key = getBucketKey(mat, cs, rs);
      if (key && obj.geometry && obj.geometry.attributes?.position) {
        candidateCount++;
        if (!buckets.has(key)) {
          buckets.set(key, { matTemplate: mat, castShadow: cs, receiveShadow: rs, meshes: [] });
        }
        buckets.get(key).meshes.push(obj);
      }
    }
    const children = obj.children;
    if (children) {
      for (let i = 0; i < children.length; i++) walk(children[i]);
    }
  };
  walk(rootGroup);

  let mergedCount = 0;
  for (const [, bucket] of buckets) {
    if (bucket.meshes.length < 2) continue;
    const geos = [];
    const mergedMeshes = [];

    for (const mesh of bucket.meshes) {
      const matColor = mesh.material?.color ? mesh.material.color : null;
      const g = prepareGeometry(mesh, rootInv, mesh.material?.vertexColors ? null : matColor);
      if (g) {
        geos.push(g);
        mergedMeshes.push(mesh);
      }
    }
    if (geos.length < 2) {
      geos.forEach((g) => g.dispose());
      continue;
    }

    const mergedGeo = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!mergedGeo) continue;

    const mergedMat = bucket.matTemplate.clone();
    mergedMat.color.setHex(0xffffff);
    mergedMat.vertexColors = true;

    const mergedMesh = new THREE.Mesh(mergedGeo, mergedMat);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.matrixAutoUpdate = false;
    mergedMesh.updateMatrix();
    rootGroup.add(mergedMesh);
    mergedCount++;

    for (const oldMesh of mergedMeshes) {
      if (oldMesh.parent) oldMesh.parent.remove(oldMesh);
      if (oldMesh.geometry) oldMesh.geometry.dispose();
    }
  }

  return { beforeMeshes: candidateCount, mergedMeshes: mergedCount };
}

/** Tối ưu danh sách Object3D tĩnh/động cần bỏ qua cho Raft/Bomb. */
export function collectRefsIntoSet(items, targetSet) {
  if (!items || !targetSet) return;
  for (const item of items) {
    if (!item) continue;
    if (item.isObject3D) targetSet.add(item);
    else {
      if (item.group?.isObject3D) targetSet.add(item.group);
      if (item.mesh?.isObject3D) targetSet.add(item.mesh);
      if (item.model?.isObject3D) targetSet.add(item.model);
      if (item.foam?.isObject3D) targetSet.add(item.foam);
      if (item.chevrons?.isObject3D) targetSet.add(item.chevrons);
      if (item.flame?.isObject3D) targetSet.add(item.flame);
      if (item.halo?.isObject3D) targetSet.add(item.halo);
      if (item.capMesh?.isObject3D) targetSet.add(item.capMesh);
      if (item.warnStrip?.isObject3D) targetSet.add(item.warnStrip);
      if (item.ring?.isObject3D) targetSet.add(item.ring);
      if (item.tailGroup?.isObject3D) targetSet.add(item.tailGroup);
      if (item.bodyMesh?.isObject3D) targetSet.add(item.bodyMesh);
      if (item.streaks) collectRefsIntoSet(item.streaks, targetSet);
      if (item.puffs) collectRefsIntoSet(item.puffs, targetSet);
    }
  }
}

const TEXTURE_MAP_KEYS = [
  'map', 'alphaMap', 'aoMap', 'bumpMap', 'displacementMap',
  'emissiveMap', 'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap'
];

/**
 * Dọn sạch geometry, material và texture trong một Object3D group để tránh rò rỉ VRAM,
 * đồng thời giữ lại những tài nguyên dùng chung có mặt trong keepSet.
 */
export function disposeObjectTree(root, keepSet = null) {
  if (!root) return;
  const keep = keepSet instanceof Set ? keepSet : null;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((obj) => {
    if (keep && keep.has(obj)) return;
    if (obj.geometry && !(keep && keep.has(obj.geometry))) {
      geometries.add(obj.geometry);
    }
    if (obj.material) {
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of matList) {
        if (!m || (keep && keep.has(m))) continue;
        materials.add(m);
        for (const texKey of TEXTURE_MAP_KEYS) {
          const tex = m[texKey];
          if (tex && !(keep && keep.has(tex))) {
            textures.add(tex);
          }
        }
      }
    }
  });

  for (const g of geometries) {
    try { g.dispose(); } catch {}
  }
  for (const t of textures) {
    try { t.dispose(); } catch {}
  }
  for (const m of materials) {
    try { m.dispose(); } catch {}
  }
  while (root.children.length > 0) {
    root.remove(root.children[0]);
  }
}
