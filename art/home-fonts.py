"""Run after fonts.py with fonttools and brotli. Reuse the shipped glyph outlines."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

art = Path(__file__).resolve().parents[1] / 'public' / 'art'
texts = {
    'brush': '灵语桥先读懂自己，再读懂彼此。桥边抽题桃花共读桥灯园不用猜，一起翻张牌。聊件真事',
    'song': ('有件小事放在心上？说一句就好。观心入画共读新手指南'
             '园子共读游园桥灯自卷传笺拾景两人同游园中回音声音与动效四幕长卷'
             '交给小满云舟正在入园跳到正文本机演示如何一起用两台手机怎么用'
             '登录自己的园子与同行邀请另一人入园同步中'
             '有一道题，等你来答选同一道题接着读上次的事邀请对方一起读'
             '一部手机，两人体验重温「周五改约」有盏灯亮着留下共同的一页'),
}
for family, text in texts.items():
    original = art.parents[1] / '.engine' / 'MaShanZheng-Regular.ttf'
    source = original if family == 'brush' and original.is_file() else art / (family + '.woff2')
    font = TTFont(source, recalcTimestamp=False)
    font.flavor = 'woff2'
    missing = set(map(ord, text)) - font.getBestCmap().keys()
    if missing:
        raise ValueError('Missing glyphs: ' + ''.join(map(chr, sorted(missing))))
    sub = subset.Subsetter()
    sub.populate(text=text)
    sub.subset(font)
    target = art / ('home-' + family + '.woff2')
    font.save(target)
    print(target.name, len(set(text)), 'glyphs,', target.stat().st_size, 'bytes')
