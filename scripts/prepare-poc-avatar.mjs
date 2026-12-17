#!/usr/bin/env node
/**
 * Prepares the Stage 2 PoC avatar from downloaded Quaternius CC0 .glb packs (in raw-assets/).
 *
 * Usage:
 *   node scripts/prepare-poc-avatar.mjs --inspect
 *   node scripts/prepare-poc-avatar.mjs --base <path.glb> [--hair <path.glb>] [--anims <path.glb>]
 *
 * Outputs (in public/assets/avatars/):
 *   - poc_avatar.glb      (base mesh + 2 synthetic morph targets: weight, muscle; Meshopt-compressed)
 *   - poc_hair.glb        (1 modular hair mesh; Meshopt-compressed, if --hair provided)
 *   - poc_animations.glb  (only Idle, Walk, Run, Jump clips; Meshopt-compressed, if --anims provided)
 */
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const RAW_DIR = path.resolve('raw-assets');
const OUT_DIR = path.resolve('public/assets/avatars');

const CLIP_MATCHERS = {
  idle: [/^idle_loop$/i, /^idle$/i, /idle.*loop/i, /\bidle\b/i],
  walk: [/^walk_loop$/i, /^walk_fwd_loop$/i, /^walk$/i, /walk.*loop/i, /\bwalk\b/i],
  run: [/^sprint_loop$/i, /^jog_fwd_loop$/i, /^run_loop$/i, /^run$/i, /sprint.*loop/i, /jog.*loop/i, /run.*loop/i, /\brun\b/i],
  jump: [/^jump_loop$/i, /^jump_start$/i, /^jump$/i, /jump.*loop/i, /jump.*start/i, /\bjump\b/i],
};

function findGlbFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__MACOSX' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) findGlbFiles(full, acc);
    else if (entry.name.toLowerCase().endsWith('.glb') || entry.name.toLowerCase().endsWith('.gltf')) acc.push(full);
  }
  return acc.sort();
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function parseArgs(argv) {
  const args = {
    inspect: false,
    base: null,
    hair: null,
    anims: null,
    outBase: 'poc_avatar.glb',
    outHair: 'poc_hair.glb',
    outAnims: 'poc_animations.glb',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--inspect') args.inspect = true;
    else if (a === '--base') args.base = argv[++i];
    else if (a === '--hair') args.hair = argv[++i];
    else if (a === '--anims') args.anims = argv[++i];
    else if (a === '--out-base') args.outBase = argv[++i];
    else if (a === '--out-hair') args.outHair = argv[++i];
    else if (a === '--out-anims') args.outAnims = argv[++i];
  }
  return args;
}

function pickClip(names, state) {
  const nonRm = names.filter((n) => !/_rm\b|rootmotion/i.test(n));
  const pool = nonRm.length > 0 ? nonRm : names;
  const fwd =
    state === 'walk' || state === 'run'
      ? pool.filter((n) => !/_(bwd|back|left|right|strafe|crouch)\b/i.test(n))
      : pool;
  const active = fwd.length > 0 ? fwd : pool;
  for (const rx of CLIP_MATCHERS[state]) {
    const found = active.find((n) => rx.test(n.trim()));
    if (found) return found;
  }
  return null;
}

function addSkinnedOutfitPrimitives(doc, bodyMesh, basePrim) {
  const root = doc.getRoot();
  const buffer = root.listBuffers()[0] ?? doc.createBuffer();
  const posAcc = basePrim.getAttribute('POSITION');
  const normAcc = basePrim.getAttribute('NORMAL');
  const uvAcc = basePrim.getAttribute('TEXCOORD_0');
  const jointsAcc = basePrim.getAttribute('JOINTS_0');
  const weightsAcc = basePrim.getAttribute('WEIGHTS_0');
  const idxAcc = basePrim.getIndices();
  if (!posAcc || !normAcc || !jointsAcc || !weightsAcc || !idxAcc) return 0;

  const baseTargets = basePrim.listTargets().map((t) => ({
    name: t.getName(),
    pos: t.getAttribute('POSITION'),
  }));

  const v = [0, 0, 0];
  const n = [0, 0, 0];
  const uv = [0, 0];
  const j = [0, 0, 0, 0];
  const w = [0, 0, 0, 0];

  const neckLineY = (x, z) => {
    // Smooth rounded scoop neckline (slightly lower in front z > 0, higher at back z <= 0)
    const t = Math.min(1, Math.abs(x) / 0.145);
    const frontDrop = z > 0 ? 0.032 : 0.004;
    return 1.435 - frontDrop * (1 - t * t);
  };

  const garments = [
    {
      name: 'MAT_Outfit_Top',
      color: [0.95, 0.95, 0.96, 1],
      roughness: 0.8,
      metalness: 0.02,
      inflate: 0.009,
      match: (x, y, z) => y >= 1.055 && y <= neckLineY(x, z) && Math.abs(x) <= 0.255,
      clamp: (x, y, z) => {
        const cx = Math.max(-0.255, Math.min(0.255, x));
        const maxY = neckLineY(cx, z);
        const cy = Math.max(1.055, Math.min(maxY, y));
        return [cx, cy, z];
      },
    },
    {
      name: 'MAT_Outfit_Belt',
      color: [0.08, 0.09, 0.12, 1],
      roughness: 0.45,
      metalness: 0.25,
      inflate: 0.013,
      match: (_x, y, _z) => y >= 1.03 && y <= 1.08,
      clamp: (x, y, z) => [x, Math.max(1.03, Math.min(1.08, y)), z],
    },
    {
      name: 'MAT_Outfit_Bottom',
      color: [0.92, 0.92, 0.94, 1],
      roughness: 0.88,
      metalness: 0.02,
      inflate: 0.009,
      match: (_x, y, _z) => y >= 0.115 && y <= 1.06,
      clamp: (x, y, z) => [x, Math.max(0.115, Math.min(1.06, y)), z],
    },
    {
      name: 'MAT_Outfit_Shoes',
      color: [0.92, 0.92, 0.94, 1],
      roughness: 0.5,
      metalness: 0.08,
      inflate: 0.012,
      match: (_x, y, _z) => y <= 0.125,
      clamp: (x, y, z) => [x, Math.min(0.125, y), z],
    },
  ];

  const vertCount = posAcc.getCount();
  const idxCount = idxAcc.getCount();
  let added = 0;

  for (const g of garments) {
    // Classify which source vertices belong to this garment
    const inMask = new Uint8Array(vertCount);
    for (let i = 0; i < vertCount; i++) {
      posAcc.getElement(i, v);
      if (g.match(v[0], v[1], v[2])) inMask[i] = 1;
    }

    // Keep triangles with at least 1 vertex inside the mask so every outside vertex snaps
    // cleanly onto the exact boundary curve (eliminating jagged sawtooth hems)
    const selectedTris = [];
    for (let t = 0; t < idxCount; t += 3) {
      const a = idxAcc.getScalar(t);
      const b = idxAcc.getScalar(t + 1);
      const c = idxAcc.getScalar(t + 2);
      if (inMask[a] + inMask[b] + inMask[c] >= 1) {
        selectedTris.push(a, b, c);
      }
    }
    if (selectedTris.length === 0) continue;

    // Remap used vertex indices compactly
    const remap = new Map();
    const usedVerts = [];
    const outIndices = new Uint16Array(selectedTris.length);
    for (let k = 0; k < selectedTris.length; k++) {
      const origIdx = selectedTris[k];
      let nextIdx = remap.get(origIdx);
      if (nextIdx === undefined) {
        nextIdx = usedVerts.length;
        remap.set(origIdx, nextIdx);
        usedVerts.push(origIdx);
      }
      outIndices[k] = nextIdx;
    }

    const nv = usedVerts.length;
    const outPos = new Float32Array(nv * 3);
    const outNorm = new Float32Array(nv * 3);
    const outUv = uvAcc ? new Float32Array(nv * 2) : null;
    const outJoints = new Uint16Array(nv * 4);
    const outWeights = new Float32Array(nv * 4);
    const outTargetArrays = baseTargets.map(() => new Float32Array(nv * 3));

    for (let i = 0; i < nv; i++) {
      const src = usedVerts[i];
      posAcc.getElement(src, v);
      normAcc.getElement(src, n);
      const nl = Math.hypot(n[0], n[1], n[2]) || 1;
      const [bx, by, bz] = inMask[src] || !g.clamp ? v : g.clamp(v[0], v[1], v[2]);
      outPos[i * 3] = bx + (n[0] / nl) * g.inflate;
      outPos[i * 3 + 1] = by + (n[1] / nl) * g.inflate;
      outPos[i * 3 + 2] = bz + (n[2] / nl) * g.inflate;
      outNorm[i * 3] = n[0] / nl;
      outNorm[i * 3 + 1] = n[1] / nl;
      outNorm[i * 3 + 2] = n[2] / nl;
      if (outUv && uvAcc) {
        uvAcc.getElement(src, uv);
        outUv[i * 2] = uv[0];
        outUv[i * 2 + 1] = uv[1];
      }
      jointsAcc.getElement(src, j);
      outJoints[i * 4] = j[0];
      outJoints[i * 4 + 1] = j[1];
      outJoints[i * 4 + 2] = j[2];
      outJoints[i * 4 + 3] = j[3];
      weightsAcc.getElement(src, w);
      outWeights[i * 4] = w[0];
      outWeights[i * 4 + 1] = w[1];
      outWeights[i * 4 + 2] = w[2];
      outWeights[i * 4 + 3] = w[3];

      for (let ti = 0; ti < baseTargets.length; ti++) {
        const tp = baseTargets[ti].pos;
        if (!tp) continue;
        tp.getElement(src, v);
        outTargetArrays[ti][i * 3] = v[0];
        outTargetArrays[ti][i * 3 + 1] = v[1];
        outTargetArrays[ti][i * 3 + 2] = v[2];
      }
    }

    const mat = doc
      .createMaterial(g.name)
      .setBaseColorFactor(g.color)
      .setRoughnessFactor(g.roughness)
      .setMetallicFactor(g.metalness)
      .setDoubleSided(true);

    const prim = doc
      .createPrimitive()
      .setMaterial(mat)
      .setIndices(doc.createAccessor(`${g.name}_IDX`).setType('SCALAR').setArray(outIndices).setBuffer(buffer))
      .setAttribute('POSITION', doc.createAccessor(`${g.name}_POS`).setType('VEC3').setArray(outPos).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor(`${g.name}_NRM`).setType('VEC3').setArray(outNorm).setBuffer(buffer))
      .setAttribute('JOINTS_0', doc.createAccessor(`${g.name}_JNT`).setType('VEC4').setArray(outJoints).setBuffer(buffer))
      .setAttribute('WEIGHTS_0', doc.createAccessor(`${g.name}_WGT`).setType('VEC4').setArray(outWeights).setBuffer(buffer));

    if (outUv) {
      prim.setAttribute('TEXCOORD_0', doc.createAccessor(`${g.name}_UV`).setType('VEC2').setArray(outUv).setBuffer(buffer));
    }

    for (let ti = 0; ti < baseTargets.length; ti++) {
      const tName = baseTargets[ti].name;
      const tAcc = doc
        .createAccessor(`${g.name}_morph_${tName}`)
        .setType('VEC3')
        .setArray(outTargetArrays[ti])
        .setBuffer(buffer);
      prim.addTarget(doc.createPrimitiveTarget(tName).setAttribute('POSITION', tAcc));
    }

    bodyMesh.addPrimitive(prim);
    added += 1;
  }

  return added;
}

/**
 * Injects two synthetic radial morph targets (`weight`, `muscle`) on the primary character meshes.
 * Strictly for validating the glTF morph-target pipeline (NOT final sculpted blend shapes).
 */
function injectSyntheticMorphTargets(doc) {
  const root = doc.getRoot();
  const buffer = root.listBuffers()[0] ?? doc.createBuffer();
  let modifiedPrimitives = 0;
  let outfitPrimitives = 0;

  for (const mesh of root.listMeshes()) {
    if (/(eye|brow|lash|teeth|tongue)/i.test(mesh.getName())) continue;
    const weights = [];
    const origPrims = [...mesh.listPrimitives()];
    for (const prim of origPrims) {
      const posAcc = prim.getAttribute('POSITION');
      if (!posAcc || posAcc.getCount() < 1500) continue;

      const count = posAcc.getCount();
      let minY = Infinity;
      let maxY = -Infinity;
      let sumX = 0;
      let sumZ = 0;
      const v = [0, 0, 0];

      for (let i = 0; i < count; i++) {
        posAcc.getElement(i, v);
        if (v[1] < minY) minY = v[1];
        if (v[1] > maxY) maxY = v[1];
        sumX += v[0];
        sumZ += v[2];
      }

      const height = Math.max(0.001, maxY - minY);
      const centerX = sumX / count;
      const centerZ = sumZ / count;

      const weightDeltas = new Float32Array(count * 3);
      const muscleDeltas = new Float32Array(count * 3);

      for (let i = 0; i < count; i++) {
        posAcc.getElement(i, v);
        const ny = (v[1] - minY) / height; // 0 (feet) .. 1 (top of head)
        const rx = v[0] - centerX;
        const rz = v[2] - centerZ;
        const r = Math.hypot(rx, rz);

        // Restrict synthetic morph targets to torso/hips/chest (|rx| < 0.24) so T-pose arms are not distorted
        if (r > 0.001 && Math.abs(rx) < 0.24) {
          const nx = rx / r;
          const nz = rz / r;
          const armFade = Math.max(0, Math.min(1, (0.24 - Math.abs(rx)) / 0.06));

          // Synthetic 'weight': bell curve centered on torso/waist/hips (ny ~ 0.56)
          const wMask = Math.exp(-Math.pow((ny - 0.56) / 0.19, 2)) * armFade;
          const wAmp = height * 0.024 * wMask;
          weightDeltas[i * 3] = nx * wAmp;
          weightDeltas[i * 3 + 1] = 0;
          weightDeltas[i * 3 + 2] = nz * wAmp * 1.15;

          // Synthetic 'muscle': upper chest & shoulders (ny ~ 0.74)
          const mMask = Math.exp(-Math.pow((ny - 0.74) / 0.1, 2)) * armFade;
          const mAmp = height * 0.022 * mMask;
          muscleDeltas[i * 3] = nx * mAmp * 1.15;
          muscleDeltas[i * 3 + 1] = height * 0.003 * mMask;
          muscleDeltas[i * 3 + 2] = nz * mAmp * 0.9;
        }
      }

      const weightAcc = doc.createAccessor('morph_weight_POSITION').setType('VEC3').setArray(weightDeltas).setBuffer(buffer);
      const muscleAcc = doc.createAccessor('morph_muscle_POSITION').setType('VEC3').setArray(muscleDeltas).setBuffer(buffer);

      const weightTarget = doc.createPrimitiveTarget('weight').setAttribute('POSITION', weightAcc);
      const muscleTarget = doc.createPrimitiveTarget('muscle').setAttribute('POSITION', muscleAcc);

      prim.addTarget(weightTarget);
      prim.addTarget(muscleTarget);
      modifiedPrimitives += 1;
      outfitPrimitives += addSkinnedOutfitPrimitives(doc, mesh, prim);
      weights.length = prim.listTargets().length;
      weights.fill(0);
    }

    if (weights.length > 0) {
      mesh.setWeights(weights);
      const prevExtras = mesh.getExtras() ?? {};
      const existingNames = Array.isArray(prevExtras.targetNames) ? [...prevExtras.targetNames] : [];
      existingNames.push('weight', 'muscle');
      mesh.setExtras({
        ...prevExtras,
        targetNames: existingNames,
        syntheticMorphTargets: ['weight', 'muscle'],
      });
    }
  }

  return { modifiedPrimitives, outfitPrimitives };
}

async function createIO() {
  await MeshoptDecoder.ready;
  await MeshoptEncoder.ready;
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      'meshopt.decoder': MeshoptDecoder,
      'meshopt.encoder': MeshoptEncoder,
    });
}

async function runInspect(io) {
  const files = findGlbFiles(RAW_DIR);
  if (files.length === 0) {
    console.log(`No .glb files found inside ${RAW_DIR}. Unzip the Quaternius packs there first.`);
    return;
  }
  console.log(`Found ${files.length} .glb files in ${RAW_DIR}:\n`);
  for (const file of files) {
    const rel = path.relative(RAW_DIR, file);
    const size = fs.statSync(file).size;
    try {
      const doc = await io.read(file);
      const root = doc.getRoot();
      const meshes = root.listMeshes();
      const mats = root.listMaterials().map((m) => m.getName() || '(unnamed)');
      const skins = root.listSkins();
      const anims = root.listAnimations().map((a) => a.getName());
      const bones = skins[0] ? skins[0].listJoints().map((j) => j.getName()) : [];
      console.log(`- ${rel} (${formatKb(size)})`);
      console.log(`    meshes: ${meshes.map((m) => m.getName()).join(', ') || 'none'}`);
      console.log(`    materials: ${mats.join(', ') || 'none'}`);
      console.log(`    bones: ${bones.length}${bones.length > 0 ? ` [${bones.slice(0, 12).join(', ')}${bones.length > 12 ? ', ...' : ''}]` : ''}`);
      console.log(`    animations: ${anims.length}`);
      if (anims.length > 0) {
        const picked = {
          idle: pickClip(anims, 'idle'),
          walk: pickClip(anims, 'walk'),
          run: pickClip(anims, 'run'),
          jump: pickClip(anims, 'jump'),
        };
        console.log(`    matched clips: ${JSON.stringify(picked)}`);
      }
    } catch (err) {
      console.log(`- ${rel} (${formatKb(size)}) -> FAILED to parse: ${err.message}`);
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const io = await createIO();

  if (args.inspect || (!args.base && !args.hair && !args.anims)) {
    await runInspect(io);
    return;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  if (args.base) {
    const src = path.resolve(args.base);
    const rawBytes = fs.statSync(src).size;
    const doc = await io.read(src);
    const { modifiedPrimitives: count, outfitPrimitives } = injectSyntheticMorphTargets(doc);
    await doc.transform(
      prune({ keepLeaves: false, keepSolidTextures: false }),
      quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    );
    const outPath = path.join(OUT_DIR, args.outBase);
    await io.write(outPath, doc);
    const outBytes = fs.statSync(outPath).size;

    // Round-trip verification through MeshoptDecoder
    const verify = await io.read(outPath);
    const targetNames = verify
      .getRoot()
      .listMeshes()
      .flatMap((m) => m.getExtras()?.targetNames ?? []);
    console.log(`[BASE] ${path.basename(src)} -> public/assets/avatars/${args.outBase}`);
    console.log(`  size: ${formatKb(rawBytes)} -> ${formatKb(outBytes)} (${((1 - outBytes / rawBytes) * 100).toFixed(1)}% saved)`);
    console.log(`  synthetic morph targets injected on ${count} primitive(s): ${JSON.stringify(targetNames)} (+${outfitPrimitives} skinned outfit shells)`);
    console.log(`  round-trip Meshopt decode: OK (${verify.getRoot().listMeshes().length} meshes, ${verify.getRoot().listSkins().length} skins)`);
  }

  if (args.hair) {
    const src = path.resolve(args.hair);
    const rawBytes = fs.statSync(src).size;
    const doc = await io.read(src);
    await doc.transform(
      prune(),
      quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    );
    const outPath = path.join(OUT_DIR, args.outHair);
    await io.write(outPath, doc);
    const outBytes = fs.statSync(outPath).size;
    await io.read(outPath);
    console.log(`[HAIR] ${path.basename(src)} -> public/assets/avatars/${args.outHair}`);
    console.log(`  size: ${formatKb(rawBytes)} -> ${formatKb(outBytes)} (${((1 - outBytes / rawBytes) * 100).toFixed(1)}% saved)`);
    console.log(`  round-trip Meshopt decode: OK`);
  }

  if (args.anims) {
    const src = path.resolve(args.anims);
    const rawBytes = fs.statSync(src).size;
    const doc = await io.read(src);
    const root = doc.getRoot();
    const allNames = root.listAnimations().map((a) => a.getName());
    const keep = new Set(
      ['idle', 'walk', 'run', 'jump'].map((s) => pickClip(allNames, s)).filter(Boolean),
    );
    let strippedChannels = 0;
    for (const anim of root.listAnimations()) {
      if (!keep.has(anim.getName())) {
        for (const ch of anim.listChannels()) ch.dispose();
        for (const s of anim.listSamplers()) s.dispose();
        anim.dispose();
        continue;
      }
      // Keep rotations on all bones, drop scale tracks, and drop non-root/non-pelvis translation
      // tracks so male mannequin bone lengths never stretch/deform female or MakeHuman skeletons!
      for (const ch of [...anim.listChannels()]) {
        const targetPath = ch.getTargetPath();
        const nodeName = (ch.getTargetNode()?.getName() ?? '').toLowerCase();
        const isScale = targetPath === 'scale';
        const isNonRootTranslation =
          targetPath === 'translation' && nodeName !== 'pelvis' && nodeName !== 'root';
        if (isScale || isNonRootTranslation) {
          ch.dispose();
          strippedChannels += 1;
        }
      }
    }
    // Strip mannequin meshes/materials/skins/textures so poc_animations.glb stays tiny
    for (const mesh of root.listMeshes()) mesh.dispose();
    for (const skin of root.listSkins()) skin.dispose();
    for (const mat of root.listMaterials()) mat.dispose();
    for (const tex of root.listTextures()) tex.dispose();
    await doc.transform(
      resample(),
      dedup(),
      prune(),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    );
    const outPath = path.join(OUT_DIR, 'poc_animations.glb');
    await io.write(outPath, doc);
    const outBytes = fs.statSync(outPath).size;
    const verify = await io.read(outPath);
    console.log(`[ANIMS] ${path.basename(src)} -> public/assets/avatars/poc_animations.glb`);
    console.log(`  kept ${keep.size}/${allNames.length} clips: ${JSON.stringify(Array.from(keep))} (stripped ${strippedChannels} scale/non-pelvis translation tracks)`);
    console.log(`  size: ${formatKb(rawBytes)} -> ${formatKb(outBytes)} (${((1 - outBytes / rawBytes) * 100).toFixed(1)}% saved)`);
    console.log(`  round-trip Meshopt decode: OK (${verify.getRoot().listAnimations().length} animations)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
