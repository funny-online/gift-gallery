# 礼物橱窗

一组可以亲手打开的电子礼物。纯静态页面，没有构建步骤，可直接部署到 GitHub Pages（含子路径）。

- `index.html`：画廊首页，可填写名字、祝福语、落款并生成链接
- `gifts/brass-music-box/`：第一款「黄铜八音盒」
- `vendor/`：three.js 与字体，全部随仓库分发，不请求任何外部域名
- `QUALITY.md`：视觉质量标准与一票否决项
- `docs/review/`：审查截图与结论

## 自定义一份礼物

改 `gifts/brass-music-box/gift.json`，或直接用网址参数（优先级更高）：

```
gifts/brass-music-box/?to=小满&message=愿你被时光温柔地上弦&from=阿舟
gifts/brass-music-box/?lang=en&to=Theo&message=Happy%20birthday&from=Mia
```

`message` 里可以换行。名字上限 48 字符，祝福语 400，落款 40；铭牌宽度、字号和断行会自动适应。祝福语建议 80 字以内：更长也能完整排下，但字会很小，手机上难以看清。
注意：网址参数会出现在链接里，不要写隐私内容。

## 本地预览

```bash
node tools/serve.mjs
```

然后打开 `http://localhost:8123/gift-gallery/`（刻意挂在子路径下，与 GitHub Pages 一致）。

## 测试接口

页面加载后可用 `window.__gift`：

| 调用 | 作用 |
|---|---|
| `seek('poster' \| 'wind' \| 'open' \| 'bud' \| 'bloom' \| 'plaque' \| 'message' \| 'end')` | 跳到关键画面并停住 |
| `seek(12.5)` | 跳到释放发条后第 12.5 秒 |
| `seek('wind', { wind: 0.7 })` | 上弦到 70% |
| `renderFrame(1/60)` | 推进并渲染单帧，返回统计 |
| `measure()` | 只统计主渲染通道的绘制次数与三角形 |
| `gears()` | 各齿轮齿数、位置、转角 |
| `resume()` / `pause()` | 继续 / 暂停 |

网址参数：`?t=bloom` 直接停在某一刻，`?freeze=1` 不自动播放，`?q=high|mid|low` 固定画质档（同时关闭自动降级）。

脚本（需要 Node 和 Playwright，先启动本地服务）：

```bash
node tools/shoot.mjs shots desktop,phone poster,wind,open,bloom,plaque,end
```

```bash
node tools/play.mjs shots phone wind   # 还有 finish、end 两段
```

```bash
node tools/check-gears.mjs
```

## 性能

启动时按显卡、内存、核心数和指针类型选画质档；运行中若持续低于约 40 帧，依次降低分辨率、关闭环境遮蔽、关闭景深、关闭多重采样。

## 许可

three.js（MIT）、Noto Serif SC / Cormorant Garamond / 霞鹜文楷（SIL OFL 1.1），许可证文件见 `vendor/` 各目录。旋律《上弦》与全部贴图、模型均为代码原创生成。升级依赖用 `tools/build-vendor.sh`。
