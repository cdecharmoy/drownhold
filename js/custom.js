/* Hero models from files. To add one: pack bram.glb with tools/pack-glb.py into models/ and add a line to CUSTOM, for example
     bram: { file: 'models/bram.z.glb' }
   Optional: turn (degrees, if it faces the wrong way), size (1 = same height as the built-in hero), clips: { run: 'its name' }.
   Each model is downloaded only when its hero is first shown or played. Portraits are the pictures in faces/.
   Anything missing or broken falls back to the built-in hero. */
const CUSTOM = {
  torv: { file: 'models/torv.z.glb', size: 1.2, bright: 1.5, clips: { idle: 'Armature|Idle|baselayer', run: 'Armature|running|baselayer', attack: 'Armature|Punch_Combo|baselayer', cast: 'Armature|Charged_Ground_Slam|baselayer' } },
  // the generator left her quill out, so it is built in code, like Eira's bow
  morwen: { file: 'models/morwen.z.glb', size: 1.15, bright: 1.5, quill: 'RightHand', clips: { idle: 'Armature|Idle|baselayer', run: 'Armature|running|baselayer', attack: 'Armature|Heavy_Hammer_Swing|baselayer', cast: 'Armature|mage_soell_cast|baselayer' } },
  // the generator left her bow out, so it is built in code (bow: the hand that holds it)
  eira: { file: 'models/eira.z.glb', size: 1.15, bright: 1.2, bow: 'LeftHand', clips: { idle: 'Armature|Idle|baselayer', run: 'Armature|running|baselayer', attack: 'Armature|Archery_Shot|baselayer', cast: 'Armature|mage_soell_cast|baselayer' } },
  bram: { file: 'models/bram.z.glb', size: 1.25, bright: 1.8 }, // Meshy model, packed with tools/shrink-glb.py
  tull: { file: 'models/tull.z.glb', size: 1.15, bright: 1.7 },
  ebba: { file: 'models/ebba.z.glb', size: 1.15, bright: 1.2 },
  gant: { file: 'models/gant.z.glb', size: 1.15, bright: 1.6, clips: { cast: 'Charged_Ground_Slam' } },
  ines: { file: 'models/ines.z.glb', size: 1.15, bright: 1.2, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Armature|Cowboy_Quick_Draw_Shooting|baselayer', cast: 'mage_soell_cast' } },
  vesper: { file: 'models/vesper.z.glb', size: 1.15, bright: 1.6, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Double_Combo_Attack', cast: 'mage_soell_cast_1' } },
  pell: { file: 'models/pell.z.glb', size: 1.15, bright: 1.2, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Heavy_Hammer_Swing', cast: 'Charged_Ground_Slam' } },
  hob: { file: 'models/hob.z.glb', size: 1.15, bright: 1.6, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Heavy_Hammer_Swing', cast: 'mage_soell_cast' } },
  sabla: { file: 'models/sabla.z.glb', size: 1.15, bright: 1.6, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Right_Hand_Sword_Slash', cast: 'mage_soell_cast_1' } },
  tamsin: { file: 'models/tamsin.z.glb', size: 1.15, bright: 1.2, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Armature|Cowboy_Quick_Draw_Shooting|baselayer', cast: 'mage_soell_cast' } },
  edrik: { file: 'models/edrik.z.glb', size: 1.15, bright: 1.6, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Left_Slash', cast: 'Charged_Spell_Cast' } },
  orla: { file: 'models/orla.z.glb', size: 1.15, bright: 1.6, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Right_Hand_Sword_Slash', cast: 'mage_soell_cast_2' } },
  nerys: { file: 'models/nerys.z.glb', size: 1.15, bright: 1.2, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Thrust_Slash', cast: 'mage_soell_cast' } },
  jory: { file: 'models/jory.z.glb', size: 1.15, bright: 1.2, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Thrust_Slash', cast: 'Charged_Spell_Cast' } },
  magnus: { file: 'models/magnus.z.glb', size: 1.15, bright: 1.6, clips: { idle: 'Idle', run: 'Armature|running|baselayer', attack: 'Armature|Cowboy_Quick_Draw_Shooting|baselayer', cast: 'mage_soell_cast' } },
  oda: { file: 'models/oda.z.glb', size: 1.15, bright: 1.4, clips: { attack: 'Right_Hand_Sword_Slash', cast: 'mage_soell_cast' } },
  jewel: { file: 'models/jewel.z.glb', size: 1.15, bright: 0.75, clips: { idle: 'Armature|Idle|baselayer', run: 'Armature|running|baselayer', attack: 'Armature|Double_Combo_Attack|baselayer', cast: 'Armature|mage_soell_cast_1|baselayer' } },
};
const Models = (() => {
  const LIB = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/', ready = {}, V = new THREE.Vector3(), skinned = {};
  let env = null, libs = null;
  const script = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => no(Error('The model reader could not be downloaded')); document.head.append(s); });
  const lib = () => libs || (libs = Promise.all([script(LIB + 'loaders/GLTFLoader.js'), script(LIB + 'utils/SkeletonUtils.js')]).catch(e => { libs = null; throw e; }));
  const parse = buf => new Promise((ok, no) => { // plain image loading: the page may not fetch the reader's temporary picture links
    const cib = window.createImageBitmap; try { window.createImageBitmap = undefined; new THREE.GLTFLoader().parse(buf, '', ok, e => no(e instanceof Error ? e : Error(e && e.message || 'unreadable'))); } catch (e) { no(e); } finally { window.createImageBitmap = cib; } });
  function bounds(root) { // true size of the posed model, bones included
    const b = new THREE.Box3(); root.updateMatrixWorld(true); root.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 3000)); for (let i = 0; i < p.count; i += step) { V.fromBufferAttribute(p, i); if (o.isSkinnedMesh) o.boneTransform(i, V); V.applyMatrix4(o.matrixWorld); b.expandByPoint(V); } }); return b;
  }
  const WORD = { idle: /idle|stand|breath/i, run: /run|jog/i, walk: /walk/i, attack: /attack|swing|slash|punch|strike|shoot/i, cast: /cast|spell|skill/i, death: /death|die|dying|dead/i };
  function steady(clip) { // keep feet under the hero: take the forward drift out of a run
    for (const t of clip.tracks) { if (!/\.position$/.test(t.name) || t.times.length < 2) continue; const n = t.times.length, v = t.values, T = t.times[n - 1] - t.times[0] || 1, d = [0, 1, 2].map(k => v[(n - 1) * 3 + k] - v[k]); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) v[i * 3 + k] -= d[k] * (t.times[i] - t.times[0]) / T; } return clip;
  }
  async function load(id, buf, opt = {}) {
    if (buf.byteLength > 40e6) throw Error('That file is over 40 MB, which is too big for a phone'); if (new TextDecoder().decode(buf.slice(0, 4)) !== 'glTF') throw Error('It is not a .glb file'); await lib(); const g = await parse(buf); let tris = 0, bones = 0, meshes = 0, team = false;
    g.scene.traverse(o => { if (o.isBone) bones++; if (!o.isMesh) return; meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; for (const m of [].concat(o.material)) { if (/team/i.test(m.name)) team = true; if (m.isMeshStandardMaterial) { m.envMap = env; m.envMapIntensity = .8; if (opt.bright) m.color.setScalar(opt.bright); } } }); if (!meshes) throw Error('There is no shape in that file');
    const b = bounds(g.scene), size = b.getSize(new THREE.Vector3()); if (!(size.y > 0)) throw Error('That model has no height'); const clips = {}; for (const k in WORD) { const want = opt.clips && opt.clips[k], c = g.animations.find(a => want ? a.name === want : WORD[k].test(a.name)); if (c) clips[k] = c; } if (clips.run) steady(clips.run); if (clips.walk) { steady(clips.walk); clips.run = clips.run || clips.walk; }
    const h = HERO_MODEL[id](0).h * HEROES[id].scale * 1.08; ready[id] = { g, clips, opt, team, h: h * (opt.size || 1), k: h * (opt.size || 1) / size.y, at: [-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2] };
    return { tris: Math.round(tris), bones, mb: buf.byteLength / 1048576, clips: Object.keys(clips), names: g.animations.map(a => a.name), team };
  }
  const forSkin = m => skinned[m.uuid] || (skinned[m.uuid] = (() => { const c = m.clone(); c.skinning = true; c.depthFunc = m.depthFunc; return c; })());
  function make(id, team, see) {
    const M = ready[id], g = new THREE.Group(), turn = new THREE.Group(), m = THREE.SkeletonUtils.clone(M.g.scene), list = []; m.position.add(V.set(...M.at)); turn.add(m); turn.scale.setScalar(M.k); turn.rotation.y = (M.opt.turn || 0) * Math.PI / 180; g.add(turn); m.traverse(o => o.isMesh && list.push(o));
    for (const o of list) { o.castShadow = true; o.frustumCulled = false; const tint = x => { if (!/team/i.test(x.name)) return x; const c = x.clone(); c.color = col(TEAM[team]); return c; }; o.material = Array.isArray(o.material) ? o.material.map(tint) : tint(o.material); if (see) { o.renderOrder = 2; const mt = o.isSkinnedMesh ? forSkin(xray[team]) : xray[team], x = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, mt) : new THREE.Mesh(o.geometry, mt); if (o.isSkinnedMesh) x.bind(o.skeleton, o.bindMatrix); x.renderOrder = 1; x.frustumCulled = false; o.add(x); } }
    const u = g.userData = { custom: true, turn, h: M.h, act: {}, now: null };
    if (M.opt.bow) { u.hand = m.getObjectByName(M.opt.bow); u.bow = bow(); u.bow.scale.setScalar(M.h * .62); g.add(u.bow); } if (M.opt.quill) { u.pen = m.getObjectByName(M.opt.quill); u.quill = quill(); u.quill.scale.setScalar(M.h * .78); g.add(u.quill); } const names = Object.keys(M.clips); if (names.length) { u.mix = new THREE.AnimationMixer(m); for (const n of names) { const a = u.act[n] = u.mix.clipAction(M.clips[n]); if (n !== 'idle' && n !== 'run' && n !== 'walk') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } } } return g;
  }
  const bow = () => { // one unit tall, held upright, string toward the archer
    const HORN = 0xd9c9a4, ICE = 0x9fe6ff, limb = s => [L([0, 0, .02], [0, s * .27, .09], .038, .03, HORN, 7), L([0, s * .27, .09], [0, s * .5, -.07], .03, .012, HORN, 7), L([0, s * .24, .09], [0, s * .4, .17], .012, .003, HORN, 5), lit(C(0, .022, .12, 5, ICE, 0, s * .16, .085, s * .5)), lit(C(0, .016, .08, 5, ICE, 0, s * .34, .06, s * 1.1)), lit(L([0, s * .5, -.07], [0, 0, -.07], .004, .004, ICE, 4))];
    return meld([...limb(1), ...limb(-1), L([0, -.07, .02], [0, .07, .02], .046, .046, 0x1d4355, 8)]);
  };
  const quill = () => { // one unit tall, held upright by the shaft
    const IRON = 0x8a8f9c, BLACK = 0x17131f, INK = 0xa060ff, barb = (y, w) => [-1, 1].map(s => L([0, y - .05, 0], [s * w, y + .09, 0], .034, .006, BLACK, 5));
    return meld([L([0, -.36, 0], [0, .62, 0], .016, .013, IRON, 7), L([0, -.36, 0], [0, -.5, 0], .032, .002, IRON, 5), lit(S(.026, INK, 0, -.5, 0)), ...[.22, .3, .38, .46, .54].flatMap((y, i) => barb(y, [.09, .12, .13, .11, .08][i])), L([0, .54, 0], [0, .68, 0], .03, .004, BLACK, 5), lit(S(.022, INK, .1, .42, 0))]);
  };
  function pose(g, a) { // plays the file's own animations; anything it lacks is done by moving the whole figure
    const u = g.userData, A = u.act, dt = a.dt || .016, want = a.cast > .02 && A.cast ? 'cast' : a.atk > .02 && A.attack ? 'attack' : a.moving && A.run ? 'run' : 'idle';
    if (u.mix) { const n = A[want] ? want : null; if (n !== u.now) { const from = A[u.now], to = A[n]; if (to) { to.reset().setEffectiveTimeScale(n === 'attack' || n === 'cast' ? to.getClip().duration / .5 : 1).fadeIn(from ? .1 : 0).play(); } if (from) from.fadeOut(.1); u.now = n; } u.mix.update(dt); }
    if (u.bow) { g.updateWorldMatrix(true, true); u.bow.position.copy(g.worldToLocal(u.hand.getWorldPosition(V))); }
    if (u.quill) { g.updateWorldMatrix(true, true); u.quill.position.copy(g.worldToLocal(u.pen.getWorldPosition(V))); u.quill.rotation.x = .12 + a.atk * 1.1 + a.cast * .5; }
    const s = Math.sin(a.walk), stiff = !A.run && a.moving; u.turn.position.y = stiff ? Math.abs(Math.cos(a.walk)) * .16 : A.idle ? 0 : Math.sin(a.t * 2) * .015; u.turn.rotation.z = stiff ? s * .07 : 0; g.children[0].rotation.x = (stiff ? .12 : 0) + (A.attack ? 0 : a.atk * .38) - (A.cast ? 0 : a.cast * .22);
  }
  const drop = id => { delete ready[id]; };
  async function unzip(r) { // the files are gzipped; some servers already undo that on the way
    const buf = await r.arrayBuffer(), head = new Uint8Array(buf, 0, 2); if (head[0] !== 0x1f || head[1] !== 0x8b) return buf;
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const asked = {}, done = {}; // one download per hero, when first wanted
  const need = id => asked[id] || (asked[id] = (async () => { const o = CUSTOM[id]; try { if (o && !ready[id]) { const r = await fetch(o.file); if (!r.ok) throw Error(r.status); await load(id, await unzip(r), o); } done[id] = true; } catch (e) { delete asked[id]; console.warn('Using the built-in ' + id + ':', e.message || e); } })());
  const waiting = id => !!CUSTOM[id] && !ready[id] && !done[id];
  return { has: id => !!ready[id], make, pose, load, drop, need, waiting, forSkin, set env(t) { env = t; } };
})();
