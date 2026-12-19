import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reading,grounded,opening} from '../api/readings.mjs'
const story={step:0,fact:'周末爬山路上，我穿着新鞋走得慢，她没等我，我说你先走吧。',view:'',ask:'',answers:[]}
const base={anchor:'我穿着新鞋走得慢',one:'我想走得慢一点。',two:'我希望她能等等我。',question:'你最希望她听见什么？'}
test('观心的依据只取原文，过滤多出来的人物、时间、经历和串场问题',()=>{
 const r=reading(story,{...base,anchor:'摘了一朵花',one:'我想明天再约一次。',question:'你希望我在送你花时，听见一句什么话？'})
 assert.deepEqual(r.options,[base.two])
 assert.ok(story.fact.includes(r.anchor))
 assert.equal(r.templateQuestion,true)
 assert.doesNotMatch(r.question,/花/)
 assert.ok(grounded('我希望周日再见面。','晚饭改到了星期天'))
 assert.ok(!grounded('我上次也很担心。','我很担心。'))
 assert.ok(!grounded('我想和朋友一起去吃饭。','我想去吃饭'))
 assert.deepEqual(reading(story,base),{anchor:base.anchor,options:[base.one,base.two],question:base.question,templateQuestion:false})
})
test('观心不会补写过往经历，不重复选项，不把对方的想法写成事实',()=>{
 const past=reading({...story,step:2},{...base,question:'你小时候也这样吗？'})
 assert.deepEqual(past.options,[])
 assert.ok(past.templateQuestion)
 assert.equal(reading(story,{...base,one:'我想她肯定很失望。',two:'我希望她小时候也喜欢爬山。'}),undefined)
 assert.equal(reading(story,{...base,one:base.two}).options.length,1)
})
test('润色能在缺问句时补回原问句，遇到凭空添加的感受与指责时按原话整理',()=>{
 const r={fact:'我发了消息，隔天才收到回复。',ask:'你当时在忙吗？',view:'',selected:[]}
 for(const v of ['我发了消息，隔天才收到回复。感觉你不太在意，我有点被忽视，你觉得呢？','我发了消息，心里很难过，你怎么看？','我明天可以给你发消息吗？','']){
  assert.deepEqual(opening(r,v),{text:r.fact+r.ask,source:'original',engine:''})
 }
 assert.deepEqual(opening(r,r.fact),{text:r.fact+r.ask,appended:true})
 const m='我发完消息，第二天才听到回音。那时你在忙吗？'
 assert.deepEqual(opening(r,m),{text:m})
})
