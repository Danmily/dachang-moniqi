#!/usr/bin/env python3
"""把网页版源码和小游戏界面层合成一个 dist/game.js。用法：python3 build.py"""
import pathlib, re
here = pathlib.Path(__file__).resolve().parent
web, src, out = here.parent, here / 'src', here / 'dist'
rd = lambda p: p.read_text(encoding='utf-8')

def swap(s, a, b, at_least=1):
    n = s.count(a)
    assert n >= at_least, f'没找到要替换的内容：{a}'
    return s.replace(a, b)

data, events, engine, mp, ui = [rd(web / f) for f in ('data.js', 'events.js', 'engine.js', 'map.js', 'ui.js')]

# 上架用中性名字，避免影射真实公司和品牌被驳回
for a, b in {'字跳': '快跃', '猫厂': '橘厂', '鹅厂': '南厂', '拼厂': '卷厂'}.items():
    data = swap(data, f"n: '{a}'", f"n: '{b}'")
events = swap(events, '小红书推给你一条', '手机推给你一条')
events = swap(events, '房东发来微信', '房东发来消息')
events = swap(events, '直接发我微信', '直接发我手机上')
for name, s in (('data', data), ('events', events), ('engine', engine)):
    for w in ('字跳', '猫厂', '鹅厂', '拼厂', '微信', '小红书', '字节', '阿里', '腾讯'):
        assert w not in re.sub(r'^\s*//.*$', '', s, flags=re.M), f'{name}.js 里还有“{w}”'

# 旧版本画布可能没有 roundRect / ellipse
mp = swap(mp, 'c.roundRect(x, y, w, h, r)', 'rrPath(c, x, y, w, h, r)')
mp, n = re.subn(r'\b(cx?)\.ellipse\(([^;]*?), 0, 0, 7\)', r'elPath(\1, \2)', mp)
assert n >= 3 and '.ellipse(' not in mp and 'roundRect' not in mp

def between(s, a, b):
    i = s.index(a); return s[i:s.index(b, i)]
shared = '\n'.join([
    between(ui, 'const LOOKS =', '\n'),
    between(ui, 'const dk =', '  const chips ='),
    between(ui, 'function hint()', '  // ————— 右侧面板'),
    between(ui, 'const DESC =', '\n'),
])
shared = swap(shared, "'f' + (++uid)", "'f'")
wx = swap(rd(src / 'wxui.js'), '/*SHARED*/\n', shared + '\n', 1)
js = '(function () {\n' + '\n'.join([rd(src / 'head.js'), data, events, engine, mp, wx]) + '\n})();\n'
out.mkdir(exist_ok=True)
(out / 'game.js').write_text(js, encoding='utf-8')
print('dist/game.js', len(js.encode()) // 1024, 'KB')
