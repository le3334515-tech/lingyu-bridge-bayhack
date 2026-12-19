import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lenses,portrait} from '../src/portrait.ts'

const read=(lens,...texts)=>portrait(texts.map((text,i)=>({
 key:'note:'+i,kind:'solo',parts:[{label:'经过',text}]
})),lens)

test('每一条本地线索都有对应的练习，练习本身不生成证据',()=>{
 const steps=new Set()
 for(const lens of lenses){
  const empty=read(lens)
  assert.equal(empty.step,undefined)
  for(const signal of empty.signals){
   assert.ok(signal.step.length>=20,signal.label)
   assert.deepEqual(signal.hits,[])
   steps.add(signal.step)
  }
 }
 assert.equal(steps.size,32)
})

test('相同的短问句分别引导表达感受、分工、对照交谈和辨别观察与解释',()=>{
 const exercises=lenses.map(lens=>read(lens,'你想干嘛？').step)
 for(const [i,pattern] of [/我有点/,/分工/,/开口前和聊完后/,/两种解释/].entries()){
  assert.match(exercises[i],pattern)
 }
 for(const lens of lenses)assert.equal(read(lens,'他说“你想干嘛？”','122').step,undefined)
})

test('把感受和需要放在一起看，引用同一页的两个词，并按需要给出行动',()=>{
 const result=read('心理学','我担心迟到。','我很紧张，我希望改时间。')
 assert.match(result.note,/「紧张」.*「我希望」/)
 assert.doesNotMatch(result.note,/「担心」/)
 assert.match(result.step,/请求/)
 assert.match(read('心理学','我担心迟到。').step,/已经发生/)
 assert.match(read('社会学','我在工作中负责对接。').step,/要求来自谁/)
 assert.match(read('MBTI','我先看具体细节。').step,/换成另一种情况/)
 assert.match(read('荣格八维','我想先理清前提。').step,/例外/)
})
