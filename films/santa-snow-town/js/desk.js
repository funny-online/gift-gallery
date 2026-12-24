// 工作台：单看某个角色或零件。?m=desk，帧名 = 视图名
import { Group } from 'three';
import { sheet, lights, U, C3 } from './paper.js';
import { rect } from './draw.js';
import * as CAST from './cast.js';
import * as ACT from './actors.js';
const V = { santa: [[-0.15, 1.8, 0], 5.0, (p) => CAST.santa(p)], head: [[0.25, 2.55, 0], 1.7, (p) => CAST.santa(p)], deer: [[0, 1.9, 0], 4.2, (p) => ACT.deer(p, { nose: 1 })], sleigh: [[-0.1, 1.8, 0], 5.4, (p) => ACT.sleigh(p)], team: [[3.6, 1.8, 0], 12, (p) => ACT.team(p, 2)], girl: [[-0.2, 1.3, 0], 3.4, (p) => ACT.girl(p, { arms: 'bear' })], bear: [[0, 0.8, 0], 2.4, (p) => ACT.bear(p)], hush: [[0.2, 1.9, 0], 4.6, (p) => { const s = CAST.santa(p, { arm: 'hush' }); s.sack.position.set(-0.6, 1.32, 0); }] };
export async function make(S, q) {
  const L = {}; sheet(S.scene, [-9, -6, 9, 12], -1.6, { color: 0xc07890, top: 0xf6b890, gy: [-1, 6], ppm: 20 }, (g) => rect(g, -9, -6, 18, 18)); sheet(S.scene, [-9, -6, 9, 0], -0.8, { color: 0xe8dcf0, ppm: 20 }, (g) => rect(g, -9, -6, 18, 5.98));
  U.uGp.value.set(1.0, 2.6, -6); U.uGr.value = 3.5; U.uGc.value.copy(C3(0xffd9a0, 1.2)); U.uKeyC.value.copy(C3(0xffe8d8, 0.60)); U.uUp.value.copy(C3(0x98a8f6, 0.45)); U.uDn.value.copy(C3(0x5a5cb8, 0.28));
  return { DUR: 1, time: () => 0, pose(t, n) { const v = V[n] || V.santa; if (!L[n]) { L[n] = new Group(); S.scene.add(L[n]); v[2](L[n]); } for (const k in L) L[k].visible = k === n; const d = v[1] / 2 / Math.tan(20 * Math.PI / 180) ; S.cam.fov = 40; S.cam.position.set(v[0][0] - d * 0.10, v[0][1] + d * 0.02, d); S.cam.lookAt(...v[0]); lights([[1.15, 1.45, 0.45, 4, 0xffa24a, 1.5]]); return { shC: [0, 2, 0], shS: 4, aperture: 0, focus: d, bloom: 0.10, vg: 0.2 }; } };
}
