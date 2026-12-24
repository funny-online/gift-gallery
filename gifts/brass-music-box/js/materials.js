import { MeshStandardMaterial, MeshPhysicalMaterial, Color, AdditiveBlending, DoubleSide, Vector2, ShaderChunk } from 'three';
const NMAP = ShaderChunk.normal_fragment_maps; // 丝绒用未修补的版本（见 main.js 的轮廓法线修正）

export function makeMaterials(T, tier) {
  T.brass.map.repeat.set(0.62, 0.62); T.brass.orm.repeat.set(0.62, 0.62); T.brass.normal.repeat.set(0.62, 0.62);
  const metal = (t, color, rough = 1, nrm = 1, extra = {}) => new MeshStandardMaterial({
    color, metalness: 1, roughness: rough, map: t.map, roughnessMap: t.orm, metalnessMap: t.orm, aoMap: t.orm, normalMap: t.normal, normalScale: new Vector2(nrm, nrm), ...extra,
  });
  const M = {};
  M.brass = metal(T.brass, 0xdcb26a, 1.0, 1);
  M.brassSatin = metal(T.brass, 0xd2a45c, 1.4, 1.2);
  M.gold = metal(T.brass, 0xecc684, 0.9, 0.7);
  M.copper = metal(T.brass, 0xc98464, 1.1, 1);
  M.steel = metal(T.brass, 0xb9b6b2, 1.0, 1);
  M.blued = metal(T.brass, 0x36478f, 0.95, 0.6);
  M.dark = metal(T.brass, 0x4a3524, 1.8, 1);
  M.lid = metal(T.lid, 0xdcb26a, 1, 1);
  M.side = metal(T.side, 0xdcb26a, 1, 1);
  M.band = metal(T.band, 0xdcb26a, 1, 1);
  T.perlage.map.repeat.set(1, 1);
  M.deck = metal(T.perlage, 0xcfa866, 1, 1);

  for (const t of [T.wood.map, T.wood.orm, T.wood.normal]) t.repeat.set(1, 1);
  M.wood = new MeshStandardMaterial({ map: T.wood.map, roughnessMap: T.wood.orm, aoMap: T.wood.orm, normalMap: T.wood.normal, normalScale: new Vector2(0.8, 0.8), roughness: 1, metalness: 0, envMapIntensity: 0.75 });

  for (const t of [T.velvet.map, T.velvet.normal]) t.repeat.set(4, 4);
  // 丝绒：正对视线处深沉，掠射处因绒毛散射而泛亮；几乎没有镜面高光
  M.velvet = new MeshPhysicalMaterial({ color: 0x0a4a4c, map: T.velvet.map, normalMap: T.velvet.normal, normalScale: new Vector2(0.5, 0.5), roughness: 1, metalness: 0, specularIntensity: 0.12, envMapIntensity: 0.6, side: DoubleSide });
  M.velvet.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', NMAP + '\n { float g=1.-abs(dot(normalize(vViewPosition),normal)); diffuseColor.rgb*=.55+3.0*g*g; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.12,1.0)+vec3(.004,.006,.006),g*g); }'); };

  // 盒内壁的平铺丝绒：同一绒毛散射，压掉大块倒绒色差
  M.velvetWall = new MeshPhysicalMaterial({ color: 0x0c5553, normalMap: T.velvet.normal, normalScale: new Vector2(0.35, 0.35), roughness: 1, metalness: 0, specularIntensity: 0.08, envMapIntensity: 0.55, side: DoubleSide });
  M.velvetWall.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', NMAP + '\n { float g=1.-abs(dot(normalize(vViewPosition),normal)); float nap=fract(sin(dot(floor(vNormalMapUv*420.),vec2(12.9,78.2)))*43758.5); float lay=.5+.5*sin(vNormalMapUv.x*5.+sin(vNormalMapUv.y*7.)*1.6); diffuseColor.rgb*=(.40+2.6*g*g)*(.84+.32*nap)*(.86+.28*lay); diffuseColor.rgb+=vec3(.012,.020,.017)*g*g*g; }'); };
  // 玻璃：只叠加镜面反射，不遮挡后面的机芯，省去透射渲染通道
  M.glass = new MeshStandardMaterial({ color: 0x000000, roughness: 0.06, metalness: 0, transparent: true, blending: AdditiveBlending, depthWrite: false, envMapIntensity: 1.5 });
  M.glass.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float fr=1.-abs(dot(normalize(vViewPosition),normalize(vNormal))); totalEmissiveRadiance+=vec3(.30,.19,.11)*(pow(fr,3.)*.55+.012);'); };
  // 烛台玻璃：杯壁按路径长度变厚，边缘亮、中间几乎不可见，内壁映着火苗
  M.cup = new MeshStandardMaterial({ color: 0x000000, roughness: 0.05, metalness: 0, transparent: true, blending: AdditiveBlending, depthWrite: false, envMapIntensity: 1.9, side: DoubleSide });
  M.cup.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vL,vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vL=position; vF=(modelViewMatrix*vec4(0.,.95,0.,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vL,vF;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float fr=1.-abs(dot(normalize(vViewPosition),normalize(vNormal))); vec3 N0=normalize(vNormal);
      vec3 fl=vF+vViewPosition; vec3 hv=reflect(-normalize(vViewPosition),N0*sign(dot(N0,vViewPosition))); // 火苗在杯壁上的镜像
      float sp=pow(max(0.,dot(hv,normalize(fl))),60.);
      totalEmissiveRadiance+=vec3(1.,.66,.36)*(pow(fr,6.)*.42+pow(fr,1.6)*.035+sp*.14+.008+smoothstep(1.105,1.14,vL.y)*(.14+.42*pow(fr,2.))+smoothstep(.24,.17,vL.y)*.08);`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular*=.0; // 烛光点光源在后壁的镜面点会叠在焰尖上，像火柴头；火苗倒影由上面的 sp 负责');
  };
  M.ruby = new MeshStandardMaterial({ color: 0xa0082c, roughness: 0.08, metalness: 0, emissive: 0x5a0014, emissiveIntensity: 0.5, envMapIntensity: 1.6 });
  M.pearl = new MeshStandardMaterial({ color: 0xf3e4d2, roughness: 0.22, metalness: 0, envMapIntensity: 1.1 });
  return M;
}
