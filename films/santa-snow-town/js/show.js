import { Vector3 } from 'three';
import { U, C3 } from './mat.js';
import { LightField } from './light.js';
import { Town, cx, ground } from './town.js';
import { Sky, snowfall } from './sky.js';
import { Santa } from './santa.js';
export async function make(S, q) {
  const T0 = performance.now(), lap = (s) => console.log('>', s, Math.round(performance.now() - T0), 'ms'); await Promise.all([document.fonts.load('600 80px "Gift Song"', '姜饼屋玩具铺旧书店圣诞快乐'), document.fonts.load('600 60px "Gift Latin"', 'XVI')]);
  const { scene, cam } = S, L = new LightField(); const town = new Town(scene, L); lap('town'); L.bake([-14, -0.6, -74], [28, 9.6, 106], 0.4, 'F'); lap('fine'); L.bake([-190, -4, -220], [380, 40, 380], 2.5, 'G'); lap('coarse ' + L.src.length);
  const sky = new Sky(scene), snow = snowfall(scene, 5000, [26, 18, 26]), santa = new Santa(scene), v = new Vector3();
  const D = { A: [[2.4, 9, 40], [0, 5.5, 0], 38], B: [[0.6, 1.5, 27], [0.2, 2.6, 0], 38], C: [[4.2, 2.0, 9], [-6, 2.4, 3], 40], D: [[30, 42, 70], [0, 0, -30], 36], E: [[2, 1.7, -24], [0, 7, -50], 45] };
  return { DUR: 48, time: () => 1, pose(t, n) { const s = D[n] || D.A; cam.position.set(...s[0]); cam.fov = s[2]; cam.up.set(0, 1, 0); cam.lookAt(...s[1]); cam.near = 0.15; cam.far = 1200; santa.g.position.set(0.3, 0, 21); santa.g.rotation.y = Math.PI; santa.pose({ walk: 0.12, t }); santa.g.updateMatrixWorld(true); santa.light(v); U.uPt.value[0].copy(v); U.uPc.value[0].copy(C3(0xffa04a, 1.6)); U.uPr.value[0] = 9; snow.material.uniforms.uPx.value = S.H;
    U.uMoonDir.value.set(-0.45, 0.62, -0.5).normalize(); sky.u.uMd.value.set(-0.25, 0.42, -1).normalize(); return { focus: 12, aperture: 0.0, shC: n === 'D' ? [0, 0, -30] : [0, 2, s[0][2] - 12], shS: n === 'D' ? 70 : 24, vol: 0.02, bloom: 0.07 }; } };
}
