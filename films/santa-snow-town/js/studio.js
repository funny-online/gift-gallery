// 造型台：单独审看人物与道具。seek('名字')
import { Vector3, Mesh, PlaneGeometry } from 'three';
import { U, C3, uber } from './mat.js';
import { LightField } from './light.js';
import { Santa } from './santa.js';
import { mesh } from './puppet.js';
import { Folk } from './folk.js';
import { Sleigh } from './sleigh.js';
import { CAST } from './cast.js';
export async function make(S, q) {
  const { scene, cam } = S, L = new LightField(); L.point([2.2, 3.2, 1.5], 0xffa550, 14, 14); L.point([-3, 2.5, -2.5], 0xff9a48, 9, 12); L.bake([-8, -1, -8], [16, 8, 16], 0.4, 'F'); L.bake([-40, -5, -40], [80, 20, 80], 4, 'G');
  mesh(new PlaneGeometry(60, 60, 1, 1).rotateX(-Math.PI / 2), uber({ color: 0xc6d2ea, rough: 0.85, sss: 0.5, pat: 'snow', spark: 1 }), scene, false);
  const santa = new Santa(scene), v = new Vector3(); const crew = (q.get('cast') || 'girl,boy,granny,dad').split(',').map((k, i) => { const f = new Folk(scene, CAST[k]); f.g.position.x = 4 + i * 0.72; f.g.visible = false; return f; });
  const sl = new Sleigh(scene); sl.g.position.set(-6, 0, -3); const VIEW = { sleigh: [[-1.2, 1.9, 3.2], [-6, 1.0, 1.2], 58], cart: [[-3.0, 2.0, -1.2], [-6, 1.05, -2.9], 40], deer: [[-3.2, 1.9, 7.4], [-6.2, 1.4, 4.2], 36], folk: [[5.1, 1.05, 4.6], [5.1, 0.88, 0], 40], girl: [[4.25, 1.02, 1.55], [4.0, 0.92, 0], 24], folk2: [[5.1, 1.05, -4.6], [5.1, 0.88, 0], 40], full: [[1.6, 1.35, 4.6], [0, 1.02, 0], 27], face: [[0.28, 1.62, 1.75], [0, 1.50, 0.05], 22], back: [[-2.4, 1.7, -3.9], [0, 1.0, 0], 27], side: [[4.6, 1.2, 0.5], [0, 1.0, 0], 27] };
  return { DUR: 5, time: () => 0.4, pose(t, name) { const sv = /sleigh|cart|deer/.test(name); sl.g.visible = sv; sl.pose(0.15, 1, null); const s = VIEW[name] || VIEW.full, fk = /folk|girl/.test(name); santa.g.visible = !fk && !sv; crew.forEach((f, i) => { f.g.visible = fk; f.pose({ t, walk: i === 3 ? 0.1 : undefined, head: [0.1, 0, 0] }); }); cam.position.set(...s[0]); cam.fov = s[2]; cam.up.set(0, 1, 0); cam.lookAt(...s[1]); cam.near = 0.1; cam.far = 300;
    santa.pose({ walk: +(q.get('ph') || 0.12), t, amp: q.has('stand') ? 0 : 1 }); santa.g.updateMatrixWorld(true); santa.light(v); U.uPt.value[0].copy(v); U.uPc.value[0].copy(C3(0xffa04a, fk ? 4 : 1.3 * santa.flick)); if (sv) { U.uPt.value[0].set(-2, 3.2, 2); U.uPc.value[0].copy(C3(0xffb060, 14)); U.uPr.value[0] = 14; } if (fk) v.set(6.4, 1.6, 2.6), U.uPt.value[0].copy(v); U.uPr.value[0] = 7; U.uPt.value[1].set(-1.2, 2.6, -1.6); U.uPc.value[1].copy(C3(0x8fb4ff, 3.2)); U.uPr.value[1] = 6;
    const f = cam.position.distanceTo(new Vector3(...s[1])); return { focus: f - 0.1, aperture: 0.004, shC: [0, 1, 0], shS: 4, vol: 0.02, bloom: 0.08 }; } };
}
