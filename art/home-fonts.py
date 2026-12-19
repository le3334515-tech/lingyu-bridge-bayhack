"""Run after fonts.py with fonttools and brotli. Reuse the shipped glyph outlines."""
from pathlib import Path
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

art = Path(__file__).resolve().parents[1] / 'public' / 'art'
texts = {
    'brush': '灵语桥先读懂自己，再读懂彼此。单人灵语双人灵语',
    'song': ('一座两个人之间不用猜的桥写给自己桃花共读新手指南'
             '小满云舟正在入园跳到正文本机演示如何一起用两台手机怎么用'
             '登录自己的园子与同行邀请另一人入园同步中'
             '在园子里，想让对方怎么叫你？跳过改名'),
}
for family, extra in [('brush', 'ink'), ('song', 'body')]:
    # fonts.py splits each family into a UI subset and a common-character subset.
    # The new labels need 单、双、猜 from the latter. Ship only the landing-page text.
    text = texts[family]
    sources = [art / (name + '.woff2') for name in (family, extra)]
    font = Merger().merge(sources)
    font.recalcTimestamp = False
    with TTFont(sources[0]) as original:
        font['head'].created = original['head'].created
        font['head'].modified = original['head'].modified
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
