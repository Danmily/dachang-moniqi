// 小游戏没有 DOM。这里补上 map.js 用到的几个浏览器对象，只在本文件作用域内生效。
const SCREEN = wx.createCanvas(); // 第一个 canvas 必须是上屏画布
const SYS = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
const window = { devicePixelRatio: SYS.pixelRatio || 2 };
const document = { hidden: false, activeElement: null, createElement: () => wx.createCanvas(), addEventListener() {} };
const matchMedia = () => ({ matches: false });
const addEventListener = () => {};
class ResizeObserver { observe() {} }
if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', { value(i) { return this[i < 0 ? this.length + i : i]; } });

// 圆角矩形和椭圆自己画，避免旧版本微信的画布缺接口
function rrPath(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function elPath(c, x, y, rx, ry) { c.save(); c.translate(x, y); c.scale(rx, ry); c.moveTo(1, 0); c.arc(0, 0, 1, 0, Math.PI * 2); c.restore(); }
