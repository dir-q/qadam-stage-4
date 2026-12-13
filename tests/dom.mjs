// Запускаем собранный интерфейс в DOM. Для геометрии и скорости нужен отдельный тест на телефоне.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { JSDOM, VirtualConsole } from 'jsdom'
import { demoKey } from '../src/domain/work.ts'
import { storageKey } from '../src/domain/storage.ts'

export function mount(t, { hash = '', saved, work, setup, bundle, blocked = false } = {}) {
  const folder = process.env.OFFLINE === '1' ? 'offline' : 'dist'
  const documentText = bundle?.html ?? readFileSync(folder + '/index.html', 'utf8')
  const errors = []
  const console = new VirtualConsole()
  console.on('jsdomError', (error) => errors.push(error.message))
  console.on('error', (...args) => errors.push(String(args[0])))
  const dom = new JSDOM(documentText, {
    url: 'https://qadam.test/' + hash,
    runScripts: 'outside-only',
    virtualConsole: console,
  })
  const { window } = dom
  const { document } = window
  window.scrollTo = () => {}
  window.HTMLElement.prototype.scrollIntoView = () => {}
  if (work) window.localStorage.setItem(demoKey, work)
  if (saved) window.localStorage.setItem(storageKey, saved)
  if (blocked)
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked')
      },
    })
  const script = document.querySelector('script[type=module]')
  setup?.(window)
  const code =
    bundle?.code ??
    (script.src ? readFileSync(folder + script.getAttribute('src'), 'utf8') : script.textContent)
  window.eval(code)
  t.after(async () => {
    await sleep(15)
    dom.window.close()
    assert.deepEqual(errors, [])
  })
  const pick = (selector) => document.querySelector(selector)
  const all = (selector) => [...document.querySelectorAll(selector)]
  const click = async (selector) => {
    const button = pick(selector)
    assert.ok(button, 'Не найден элемент ' + selector)
    button.click()
    await sleep(24)
  }
  const ready = async () => {
    for (let i = 0; i < 100 && !pick('main h1'); i++) await sleep(10)
    assert.ok(pick('main h1'))
    await sleep(25)
  }
  async function input(selector, value) {
    const target = pick(selector)
    assert.ok(target, selector)
    const proto =
      target instanceof window.HTMLInputElement
        ? window.HTMLInputElement.prototype
        : target instanceof window.HTMLTextAreaElement
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLSelectElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(target, value)
    target.dispatchEvent(
      new window.Event(target.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    )
    await sleep(25)
  }
  return { pick, all, click, window, ready, input }
}
