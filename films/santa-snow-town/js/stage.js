// 舞台：渲染器、主光阴影、一帧的完整流程（可多次子帧累积）
import { WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, WebGLRenderTarget, DepthTexture, FloatType, NearestFilter, ShaderMaterial, NoToneMapping, Matrix4, Vector3, LinearSRGBColorSpace } from 'three';
import { U, noiseTex, paperTex } from './paper.js';
import { Post } from './post.js';
const HAL = (i, b) => { let f = 1, r = 0; i++; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const TIER = { high: { msaa: 4, ao: 9, dof: 56, sh: 4096 }, mid: { msaa: 4, ao: 7, dof: 40, sh: 3072 }, draft: { msaa: 0, ao: 4, dof: 20, sh: 2048 } };
export class Stage {
  constructor(canvas, W, H, q) {
    const T = this.T = TIER[q], R = this.R = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }); R.toneMapping = NoToneMapping; R.outputColorSpace = LinearSRGBColorSpace; R.setPixelRatio(1); R.setSize(W, H, false); R.setClearColor(0x000000, 1); R.info.autoReset = false; R.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id); // 由近到远画，被挡住的像素不再着色
    this.W = W; this.H = H; this.scene = new Scene(); this.cam = new PerspectiveCamera(35, W / H, 0.5, 120); this.scene.matrixWorldAutoUpdate = true; U.tN3.value = noiseTex(); U.tP.value = paperTex();
    const d = new DepthTexture(T.sh, T.sh, FloatType); d.minFilter = d.magFilter = NearestFilter; this.shRT = new WebGLRenderTarget(T.sh, T.sh, { depthTexture: d }); this.shCam = new OrthographicCamera(-1, 1, 1, -1, 1, 400); this.shCam.layers.set(1); this.shMat = new ShaderMaterial({ vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }', side: 2 }); U.tSh.value = d;
    this.post = new Post(R, T); this.post.size(W, H);
  }
  shadow(c, s) { // 以 c 为中心、半宽 s 的主光阴影；层与层隔得越远，影子越柔
    const k = this.shCam, d = U.uKey.value; k.left = k.bottom = -s; k.right = k.top = s; k.near = 1; k.far = 81; k.position.set(c[0], c[1], c[2]).addScaledVector(d, 40); k.up.set(0, 1, 0); k.lookAt(c[0], c[1], c[2]); k.updateProjectionMatrix(); k.updateMatrixWorld();
    U.uShM.value.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); U.uShK.value.set(0.17 / (2 * s), 0.012 / 80, 80);
    this.scene.overrideMaterial = this.shMat; this.R.setRenderTarget(this.shRT); this.R.autoClear = true; this.R.render(this.scene, k); this.scene.overrideMaterial = null;
  }
  /** pose(t) 摆好第 t 秒的一切并返回画面参数；n 次子帧，shutter 为快门时长（秒） */
  frame(t, pose, n = 1, shutter = 1 / 60) {
    this.R.info.reset(); let g; const { W, H, cam } = this;
    for (let i = 0; i < n; i++) {
      const ts = n > 1 ? t + (i + 0.5) / n * shutter - shutter / 2 : t; g = pose(ts); U.uTime.value = ts; cam.aspect = W / H; cam.updateProjectionMatrix(); const jx = n > 1 ? HAL(i, 2) - 0.5 : 0, jy = n > 1 ? HAL(i, 3) - 0.5 : 0; cam.projectionMatrix.elements[8] += 2 * jx / W; cam.projectionMatrix.elements[9] += 2 * jy / H; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
      this.shadow(g.shC ?? [0, 8, -5], g.shS ?? 13); this.post.sub(this.scene, cam, g, i, n);
    }
    this.post.finish({ ...g, t }); const r = this.R.info.render; return { calls: r.calls, tris: r.triangles };
  }
}
