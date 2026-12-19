import { useMemo, useSyncExternalStore } from 'react'
import {live,putMemory,useLive} from './connected'
import type { Role } from './shared'

export type CardName = '赠玉' | '围炉' | '归舟' | '重逢'
export type Letter = {
  id: string
  from: Role
  sent: number
  note: string
  card?: CardName
  reply?: string
  opened?: boolean
  openedAt?: number
  signedBy?: string
  demo?: boolean
}
export type Entry = { caption: string; image?: string; updated: number }
export type Leaf = {
  id: string
  author: Role
  title: string
  date: string
  entries: Partial<Record<Role, Entry>>
  demo?: boolean
}
type Book = { mail: Letter[]; album: Leaf[] }
const KEY = 'lingyu.memories.v1'
const CHANGE = 'lingyu:memory'
const example: Book = {
  mail: [
    {
      id: 'rain', from: 'b', sent: new Date(2026, 11, 14, 19, 42).getTime(),
      note: '回去的路上又下雨了。想起你把伞往我这边挪，自己的袖口却湿了一半。下次换我来撑伞吧。',
      card: '赠玉', demo: true,
    },
    {
      id: 'tea', from: 'a', sent: new Date(2026, 11, 13, 17, 8).getTime(),
      note: '今天路过那家茶铺，桂花又香起来了。下回一起坐窗边，好吗？',
      opened: true, demo: true,
    },
  ],
  album: [
    {
      id: 'bridge', author: 'a', title: '桥上的第一盏灯', date: '2026-12-13', demo: true,
      entries: {
        a: {
          caption: '走到桥心，天刚好暗下来。你指着水里的倒影，说那里也藏着一座园子。',
          image: './art/garden.webp', updated: new Date(2026, 11, 13, 20).getTime(),
        },
      },
    },
  ],
}

function snapshot() {
  try { return localStorage.getItem(KEY) }
  catch { return null }
}
function decode(raw: string | null): Book {
  if (!raw) return example
  try {
    const data = JSON.parse(raw)
    if (Array.isArray(data.mail) && Array.isArray(data.album)) return data
  } catch { /* The UI can still show examples when no readable book exists. */ }
  return example
}
function subscribe(notify: () => void) {
  window.addEventListener('storage', notify)
  window.addEventListener(CHANGE, notify)
  return () => {
    window.removeEventListener('storage', notify)
    window.removeEventListener(CHANGE, notify)
  }
}
export function useBook() {
  const online=useLive()
  const raw = useSyncExternalStore(subscribe, snapshot, () => null)
  return useMemo(() => online.member ? {mail:online.mail,album:online.album}:decode(raw), [raw,online])
}
export function unread(role: Role) {
  return (live().member?live().mail:decode(snapshot()).mail).filter(letter => letter.from !== role && !letter.opened).length
}
// Re-read before each change so a reply from another tab is retained.
export function change(transform: (current: Book) => Book, toast: (msg: string) => void) {
  if(live().member)return putMemory(transform({mail:live().mail,album:live().album}))
  const next = transform(decode(snapshot()))
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
    window.dispatchEvent(new Event(CHANGE))
    return true
  } catch {
    toast('本机未能保存。请检查浏览器存储空间，或移除照片后重试。')
    return false
  }
}

export async function compressPhoto(file: File) {
  if (!/^image\/(jpe?g|png|webp|avif|gif)$/i.test(file.type))
    throw new Error('请选择 JPG、PNG、WebP、AVIF 或 GIF 图片。')
  if (file.size > 20 * 1024 * 1024) throw new Error('请选择 20 MB 以内的照片。')
  const src = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error()
    // Resizing strips metadata and keeps several illustrated pages within localStorage limits.
    for (const edge of [1200, 960, 720, 540]) {
      const ratio = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight))
      canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
      ctx.fillStyle = '#fffbf3'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      const data = canvas.toDataURL('image/jpeg', edge > 800 ? .82 : .72)
      if (data.startsWith('data:image/jpeg;') && data.length <= 210000) return data
    }
    throw new Error()
  } catch {
    throw new Error('这张照片没能读出来，请换一张较小的照片。')
  } finally {
    URL.revokeObjectURL(src)
  }
}
