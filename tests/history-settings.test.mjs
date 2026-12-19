import assert from 'node:assert/strict'
import {test} from 'node:test'
import {patterns, seedBook} from '../src/self-book.ts'
import {screen} from './screen.mjs'

const setting = '.sy-setting button[role="switch"]'
const summary = '.sy-samples > summary'
const key = role => 'lingyu.self.v1.' + role
const stored = (s, role) => JSON.parse(s.w.localStorage.getItem(key(role)))

async function profile(t, role, book) {
  const s = await screen(t, {
    base: 'https://profile.invalid',
    async send() { throw Error('离线自卷') }
  }, 'profile', {configure(w) {
    w.document.documentElement.dataset.edition = 'visit'
    w.sessionStorage.setItem('lingyu.role', role)
    w.localStorage.setItem(key(role), JSON.stringify(book))
  }})
  await s.until(() => s.q(setting), '观心可引用历史')
  return s
}

async function readSimilar(s) {
  await s.go('solo')
  await s.set('午餐改到周六。')
  await s.tap('再想一想')
  for (let i = 0; i < 3; i++) await s.tap('跳过')
  assert.equal(s.q('.sy-accent').textContent, '相似经历')
}

test('观心历史开关按角色保存，关闭和重新开启后在相似经历中实际生效', async t => {
  const book = seedBook('a')
  book.pages.push(...book.pages.map(e => ({...e, demo: false, id: 'own-' + e.id})))
  const confirmed = '我愿意先问清楚具体的见面时间。'
  const sample = '只属于示例的观察。'
  for (const p of patterns(book)) {
    book.reviews[p.key] = {status: 'accepted', confirmed: 1234, sources: p.sources,
      text: p.support[0].demo ? sample : confirmed}
  }
  const s = await profile(t, 'a', book)
  await s.tap(s.q('.sy-setting strong'))
  assert.equal(s.q(setting).getAttribute('aria-checked'), 'false')
  assert.match(s.q(setting).textContent, /已关闭/)
  const off = stored(s, 'a')
  assert.deepEqual(off, {...book, history: false})
  assert.equal(stored(s, 'b'), null)
  await readSimilar(s)
  assert.doesNotMatch(s.body(), /来自你确认过的自卷/)
  assert.ok(!s.body().includes(confirmed))
  const next = await profile(t, 'a', off)
  assert.equal(next.q(setting).getAttribute('aria-checked'), 'false')
  await next.tap(next.q('.sy-track'))
  assert.equal(next.q(setting).getAttribute('aria-checked'), 'true')
  assert.match(next.q(setting).textContent, /已开启/)
  assert.deepEqual(stored(next, 'a'), book)
  await readSimilar(next)
  assert.match(next.body(), /来自你确认过的自卷/)
  assert.ok(next.body().includes(confirmed))
  assert.ok(!next.body().includes(sample))
})

test('周五改约示例可核对原记录和例外，返回后保持展开和焦点，删页后不回填', async t => {
  const s = await profile(t, 'a', seedBook('a'))
  await s.tap(s.q(summary))
  assert.equal(s.all('.sy-samples .sy-index').length, 3)
  await s.tap(s.q('.sy-samples .sy-different'))
  assert.match(s.body(), /同事要改会议时间/)
  await s.tap('查看自卷')
  assert.equal(s.q('.sy-samples').open, true)
  assert.equal(s.w.document.activeElement, s.q(summary))
  await s.tap(s.q('.sy-samples .sy-index'))
  await s.tap('删除这页')
  await s.tap('确认删除')
  const after = stored(s, 'a')
  assert.equal(after.pages.length, 2)
  assert.equal(s.q('.sy-samples').open, false)
  await s.tap(s.q(summary))
  assert.match(s.q('.sy-samples').textContent, /示例 · 只读/)
  assert.deepEqual(stored(s, 'a'), after)
})

test('空手记角色也能展开只读示例，查看依据和返回不会创建私人数据', async t => {
  const book = seedBook('b')
  const s = await profile(t, 'b', book)
  await s.tap(s.q(summary))
  assert.equal(s.all('.sy-samples .sy-index').length, 3)
  assert.equal(s.btn('修改或确认'), undefined)
  await s.tap(s.all('.sy-samples .sy-index')[1])
  assert.match(s.body(), /周五晚饭要改到周日/)
  for (const text of ['修改或补记', '邀请一起聊', '删除这页']) assert.equal(s.btn(text), undefined)
  await s.tap('返回示例画像')
  assert.equal(s.q('.sy-samples').open, true)
  assert.equal(s.w.document.activeElement, s.q(summary))
  await s.tap(s.q(summary))
  assert.equal(s.q('.sy-samples').open, false)
  assert.deepEqual(stored(s, 'b'), book)
  assert.equal(stored(s, 'a'), null)
})
