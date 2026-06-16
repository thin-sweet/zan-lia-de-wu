# 咱俩的屋 · OUR LITTLE PLACE

一个轻量的 3D 房间漫游网页：点开任意区域即可旋转、缩放查看。

## 技术说明

- 纯静态站点，三个文件：`index.html` / `styles.css` / `app.js`
- 3D 查看器使用 [`<model-viewer>`](https://modelviewer.dev/)（自托管在 `vendor/`，不依赖外部 CDN，国内访问更稳）
- 房间模型（`.glb`）托管在腾讯云 COS，由 `app.js` 中的 `COS_BASE` 指定，**不在本仓库内**

## 本地预览

因为用到 ES module，需用本地服务器打开（不能直接双击 `index.html`）：

```bash
python3 -m http.server 8000
# 然后浏览器访问 http://localhost:8000
```

## 部署

托管于 GitHub Pages（用户主页站点），访问地址即仓库对应的 `*.github.io`。
