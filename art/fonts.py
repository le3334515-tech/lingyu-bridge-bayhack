"""Rebuild local typographic subsets from the OFL families in .engine. No remote fonts at runtime."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
import re
ROOT=Path(__file__).resolve().parent.parent
DRAW=ROOT/'public'/'art'
CACHE=ROOT/'.engine'
titles="""新手指南 初次入园 练习完成 现在，换你扮演云舟 第一次用灵语桥 先把话写给自己 和对方各说一句 一部手机或两部手机 只让对方看见这一句 用说的，也可以 先答同一道小问题 把愿意留下的收好 看见自己的不同选择 给下一次相见留一页 今天，想怎么相伴 找到篇指南 没有找到相符的内容 一二三四
灵语桥 先读懂自己，再读懂彼此。落子 听潮 寻根 结灯 周五改约 两岸各一句 只给自己看 留给下一次
园子 两人同游 一起入园 自卷 桃花共读 声音与动效 观心 共读 游园 桥灯 拾景 传笺 写一封信 桥边抽题
已亮 收进桥灯 选择分享内容 邀请预览 我的开场白 换个角度 私人手记 手记一页 重新审视 园中回音
我是小满云舟 来信 收到的信 送到对岸的信 已经寄出 寄出前看一看 留一封回信 写给 回信 书信 写信 拆信
拾景相册 放入相册前看一看 新添一页 围炉 归舟 赠玉 重逢 灯下小桌 个人设置 桥上听雨 同机体验
走进园子 管理账号 登录 注册 邀请同行 停一停 茶暖了 两人同题 桃花夜渡 壹贰叁肆 之 事 有一件小事想问你
请把手机交给小满云舟。 两人的园子 微信 往事春雨 那天的桥 一次散步 一页相册 西窗信笺 灯下小桌 桥灯已亮 观心一刻 继续入画 两岸相逢 共赴一约 送一封信 留张画笺
那晚的雨 下次见 见字如晤 寄给 我的园子 进入园子 我的同行 同网入口 私藏 回看 开口之前 留一句话 你收到一句「都行」"""
fixed=''.join(p.read_text(encoding='utf-8') for p in sorted((ROOT/'src').glob('*.ts*')))
additional="""你收到一句都行会觉得对方真的不在意吗 晚饭改到周日周五的晚饭临时改到了周日 我说了都行其实挺期待今晚见你。 我也想见你，想把周日整个晚上留给你。 下次改约时顺手说一下原因再一起定个新时间。收回 同一件小事 两种读法 先读自己的一页 再看对方的一页 两岸各有一句
一人一盏 共读分享 轻点水面落下石子 用声音写下心事 王李赵陈杨黄刘吴周张林张三甲乙男女 准备 好 谢谢你们 各自写下 一句开场白 从自己开始 不急着解释 听对方说完 欣喜 开心 开心感动好奇高兴开心难受生气失落烦躁紧张焦虑孤独渴望惊喜自豪害怕难过不安委屈 发出邀请 发现一段不同的故事 今后见面 亲密关系 期待相遇 那一刻你在想什么 轻轻收回 邀请你到桥边
亲爱的 宝贝 明天 晚安 早上好 说出你的感受 小雨晴天 小舟 约定 一起在家做饭 迟到 电影 推迟 等待 电话 信息 消息 见面 送花 出差 喝茶 食堂 咖啡 生日礼物 路边逛街 这段话 你愿意留下什么 下回再来 一起试试 重要 被理解 陪伴 感受 坦诚 真心 愿意 协商 整理思绪 方式 事实 认同 说说发生了什么还有你的感受 
四张画笺 水面相逢 我说了都行 先把话留给自己 你收到一句 以为他没那么想见我 以为她不在意 小满云舟 私密交接 写下一件小事 两岸的原话 同一次改约 两种读法 听见彼此 一封信笺 两个人的约定 周五的晚饭，临时改到了周日。请把手机交给云舟 我是云舟接过来 下次改约时说一声原因再一起定个时间 每盏灯里都藏着一段共同记忆 轻点水面，落下石子 话说出口之前 选择分享片段 已选择要分享的片段 各自同意后才揭晓
。？！，、……《》“”〔〕「」『』—〈〉·（）～"""
def make(file,out,text,weight=None):
    f=TTFont(CACHE/file)
    chars=''.join(sorted(set(re.findall(r'[\u2e80-\u9fff\uf900-\ufaff\u2000-\u206f\uff00-\uffef\u00b7]',text))))
    sub=subset.Subsetter()
    sub.populate(text=chars)
    sub.subset(f)
    if weight and 'fvar' in f:
        f=instantiateVariableFont(f,{'wght':weight},inplace=True)
    f.recalcTimestamp=False
    if out in ('brush','song'):
        f.save(CACHE/(out+'.ttf'))
        (ROOT/'art'/'fonts').mkdir(exist_ok=True)
        f.save(ROOT/'art'/'fonts'/(out+'.ttf'))
    f.flavor='woff2'
    f.save(DRAW/(out+'.woff2'))
    print(out, len(f.getBestCmap()), (DRAW/(out+'.woff2')).stat().st_size)
titles+='不用猜，一起翻张牌。聊件真事 难得一起空出半天，你想怎么过？沿河走走 小店喝茶 窝着听歌 我们各选一张 桃花共读 你记得哪一刻？那时你没说出口的是什么？以前也有过这种感觉吗？下次，你愿意试试什么？园中旧物 周五改约 我的牌局 个人页 桥边抽题 设置'
make('MaShanZheng-Regular.ttf','brush',titles)
if (CACHE/'NotoSerifSC-VF.ttf').is_file():
    make('NotoSerifSC-VF.ttf','song',titles+fixed+additional,560)


# Load a separate common-character font only when a name, user note or record
# contains a character not already in the small UI subsets above.
if (CACHE/'NotoSerifSC-VF.ttf').is_file():
    gb=''.join(bytes((a,b)).decode('gb2312',errors='ignore')
        for a in range(0xB0,0xD8) for b in range(0xA1,0xFF))
    names='昕宸梓玥祺涵汐熙昊妍珊逸枫汤雅峻瑾瑶曦婉悠暖恬柠芊沐沫晗璇萌霖泽晴柚悦瑜毓霜澄澈熠琦漪兮焱韵曙菲葵菡芮煦梨凛冉栖桐橙晰烨冉缪柏臻倩婧婷瑄黎晓肖岚巷琪舒芸汀熹芷翔舟钰泓绮睿渝希沅薇茗珂骁璐俞淇旭煜硕弦陌熹玺珏鹤峥蕊晖屿羡厦榕粤瑟宁董魏暨'
    regular=gb+names
    make('NotoSerifSC-VF.ttf','body',''.join(sorted(set(regular)-set(titles+fixed+additional))),560)
    make('MaShanZheng-Regular.ttf','ink',''.join(sorted(set(regular)-set(titles))))

