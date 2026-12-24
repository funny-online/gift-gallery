# 圣诞八音盒 · 致每一个你

竖屏短片（1080×1920，38.4 秒，30 fps），一镜到底。复用 `gifts/brass-music-box/` 的盒体、机芯、纸带、材质与后期，新写了圣诞树、小镇、雪橇、布景与配乐。

- `js/cues.js` 时间表；`js/camera.js` 运镜关键帧；`js/type.js` 字幕（改祝福语在这里）；`js/world.js` 盒中世界；`js/set.js` 桌面与窗外；`js/film.js` 主控，`window.seek(t)` 画出第 t 秒
- `audio/score.py` 配乐与音效，只依赖 numpy。旋律为《平安夜》（F. X. Gruber，1818，公有领域），编曲与音色为本片自制

## 重新出片

```bash
node tools/serve.mjs
```
```bash
node films/christmas-2026/render.cjs /tmp/frames 30 1080 high 3
```
```bash
python3 films/christmas-2026/audio/score.py /tmp/mix.wav
```
```bash
ffmpeg -framerate 30 -i /tmp/frames/%05d.jpg -i /tmp/mix.wav -af volume=-2.7dB -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p -c:a aac -b:a 256k -shortest -movflags +faststart christmas.mp4
```

`tools/film-shots.cjs` 用来快速抽帧看图。渲染可以中断，已有的帧会跳过。成片与帧文件不入库。
