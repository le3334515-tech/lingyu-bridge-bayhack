// Structural checks in JSDOM. Text contrast and layout require separate visual review.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import axe from 'axe-core'
import {canvasForTests} from './canvas.mjs'
import {runServer} from './http-client.mjs'
import {screen} from './screen.mjs'
test('翻牌首页、旧园子和指南等主要状态的名称、表单关联、对话框与键盘语义',async t=>{
 const {a}=await runServer(t)
 const s=await screen(t,a,'home',{configure:canvasForTests})
 const d=s.w.document
 d.documentElement.lang='zh-CN'
 s.w.eval(axe.source)
 const run=async at=>{
  const result=await s.w.axe.run(d,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']},rules:{'color-contrast':{enabled:false},'region':{enabled:false}}})
  const issues=result.violations.map(m=>m.id+' '+m.nodes.slice(0,2).map(node=>node.target.join(',')).join(' / '))
  assert.equal(issues.length,0,at+' '+issues.join(' | '))
 }
 for(const route of ['home','flip/menu','flip/try','flip/start','flip/rounds','flip/treasures','classic','solo','profile','read','daily','lights','letters','letters/new','album','album/new','visits','connect','settings','lights/old','echoes','guide','guide/voice','guide/sharing','practice/cards','story/cards']){
  await s.go(route)
  await run(route)
 }
 await s.tap(s.q('.j-1'));await run('card')
 await s.go('scroll/cards');await s.tap(s.q('.j-0'));await run('write')
 await s.tap('语音');await run('voice')
})
