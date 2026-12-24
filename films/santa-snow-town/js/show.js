// 《雪夜来客》剪影纸雕：九个镜头。帧名 k1..k9 为各镜头的关键画面
import { Group } from 'three';
import { U } from './paper.js';
import { SHOTS } from './shots.js';

export async function make(St) {
  await Promise.all([document.fonts.load('600 64px "Gift Song"', '圣诞快乐玩具铺'), document.fonts.load('400 48px "Gift Kai"', '愿你也被这个夜晚温柔以待今，')]);
  const L = {}; return { DUR: 10, time: (t) => +t || 0, pose(_, name) {
    const k = SHOTS[name] ? name : 'k3', c = St.cam; if (!L[k]) { const G = new Group(); St.scene.add(G); L[k] = { G, pose: SHOTS[k](G, St) }; } for (const q in L) L[q].G.visible = q === k;
    c.fov = 40; c.up.set(0, 1, 0); c.position.set(0, 8, 24); c.lookAt(0, 8, 0); const g = { focus: 24, aperture: 0.0026, bloom: 0.14, vg: 0.30, ex: 1.0, shC: [0, 8, -8], shS: 15, ...L[k].pose(0, c) };
    L[k].G.traverse((m) => { const u = m.material?.uniforms; if (u?.uPx) u.uPx.value = St.H; if (u?.uFo) { u.uFo.value = g.focus; u.uAp.value = 0.012; } }); return g; } };
}
