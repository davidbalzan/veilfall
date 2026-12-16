import { fullscreenButton } from './fullscreen.js'
import { hooks } from './story.js'
import { version } from '../../package.json'
import { icon } from '../icons.js'
import { battles, mission, profiles, fresh } from './campaign.js'
import { assets } from './scenery.js'
import './title.css'

const mark = `<div class="sigil" aria-hidden="true">
  <svg viewBox="0 0 360 112" fill="none" stroke="currentColor">
    <defs>
      <g id="vine"><path d="M1 62h123l12 5 10 1M20 62h90l20-5 10 1M109 62l17 4 14 12M72 62l11-3 11 3-11 3z"/>
      <path fill="currentColor" d="M20 62l30-1 5-2 4 3-4 3-5-2zM118 62l6-3 5 3-5 3Z"/>
      <path d="M155 93a43 43 0 0 1-3-69M171 11l-9 10-13 6 1 11-9 11M166 99l-20-10-6-12"/>
      </g>
    </defs>
    <use href="#vine"/><use href="#vine" transform="translate(360 0) scale(-1 1)"/>
    <circle cx="180" cy="58" r="47" stroke-width=".6" opacity=".8" />
    <circle cx="180" cy="58" r="38" stroke-width=".5" stroke-dasharray="1 3" />
    <path d="M180 1l4 10-4 10-4-10zM180 94l4 9-4 8-4-8z" fill="#ffe5a7"/>
  </svg>
  <img src="/crest.svg" alt="">
</div>`
const frame = `<svg class="filigree" viewBox="0 0 420 68" preserveAspectRatio="none" aria-hidden="true" fill="none" stroke="currentColor">
<defs><g id="tip">
<path d="M210 6H69L51 13H40L20 34l20 21h11l18 7h141M210 10H80l-22 8H40L24 34l16 16h18l22 8h130" stroke-width=".75"/>
<path d="M99 6H48L20 34M99 62H48L20 34M2 34h54M26 30L42 9h12M26 38l16 21h12"/>
<path d="M7 34l13-6 13 6-13 6Zm31 0 5-4 5 4-5 4Z" fill="#101c23"/>
<path d="M15 34l5-3 5 3-5 3ZM68 6l12-2 14 2-14 2ZM68 62l12-2 14 2-14 2Z" fill="currentColor"/></g></defs>
<use href="#tip"/><use href="#tip" transform="translate(420 0) scale(-1 1)"/></svg>`

export function titleScreen({
  audio,
  prefs,
  play,
  settings,
  files,
  rules,
  credits,
  confirmNew,
  mute,
  music,
}) {
  const title = document.querySelector('#welcome')
  const main = document.querySelector('main')
  const screen = title.querySelector('.screen')
  const sound = title.querySelector('#title-sound')
  sound.insertAdjacentHTML('beforebegin', fullscreenButton('title-fullscreen'))
  let stage, saved
  const embers = title.querySelector('.embers')
  for (let i = 0; i < 42; i++) {
    const spark = document.createElement('i')
    spark.style.cssText = `left:${(i * 37.7) % 100}%;bottom:${(i * 29) % 65}%;animation-delay:-${i * 1.72}s;animation-duration:${6 + (i % 9)}s`
    embers.append(spark)
  }
  function refresh() {
    sound.innerHTML = icon(prefs.sound ? 'Volume2' : 'VolumeX')
    sound.setAttribute('aria-label', prefs.sound ? 'Mute sound' : 'Enable sound')
    sound.title = sound.getAttribute('aria-label')
    title.classList.toggle('still', !prefs.motion)
    const theme = screen.querySelector('[data-menu=music]')
    if (theme) {
      theme.disabled = !prefs.sound
      theme.textContent = audio.themePlaying ? 'Pause theme' : 'Play theme'
      theme.title = prefs.sound ? 'Those We Have Forgotten' : 'Enable sound first'
    }
  }
  function change(name, html) {
    stage = title.dataset.stage = name
    screen.innerHTML = html
    screen.querySelector('[data-focus]')?.focus({ preventScroll: true })
    screen.scrollTop = 0
    refresh()
  }
  function menu() {
    audio.stopVoice()
    const where = saved?.journey?.active
      ? 'World'
      : saved?.phase === 'won'
        ? 'Victory'
        : saved?.phase === 'lost'
          ? 'Defeat'
          : 'Round ' + saved?.round
    const entries = [
      ...(saved ? [['resume', 'Continue']] : []),
      ['new', 'New Campaign'],
      ['load', 'Load Campaign'],
      ['rules', 'How to Play'],
      ['settings', 'Settings'],
    ]
    change(
      'menu',
      `<div class="home-stack">
      <div class="wordmark">${mark}<h1>Veilfall</h1>
      <div class="subtitle">The Hollow Vale</div></div>
      <div class="choices" aria-label="Main menu">
      ${entries
        .map(
          (
            [key, label],
            i,
          ) => `<button data-menu="${key}" ${i ? '' : 'data-focus'}>${i ? '' : frame}<span>${label}</span>
      ${!i && saved ? `<small>${mission(saved).name} · ${where}</small>` : ''}</button>`,
        )
        .join('')}
      </div></div>
      ${audio.hasTheme ? '<button class="theme-control" data-menu="music">Play theme</button>' : ''}
      <div class="edition">
        <a class="repository" href="https://github.com/davidbalzan/veilfall" target="_blank" rel="noopener noreferrer"
          title="View Veilfall on GitHub" aria-label="View Veilfall on GitHub (opens in a new tab)"></a>
        <button data-menu="credits">Credits</button><span aria-hidden="true">◆</span> v${version}
      </div>`,
    )
  }
  function intro() {
    audio.landscape(0)
    audio.unlock()
    if (prefs.narration && prefs.sound) audio.narrate(0)
    // Warm the actual battlefield during the story, without starting a save.
    assets(fresh(0), () => {})
      .then((bundle) => bundle.release())
      .catch(() => {})
    change(
      'story',
      `<div class="overture">
      <div class="subtitle">Act I · The Hollow Vale</div>
      <h2>${battles[0].name}</h2><p>A thousand years ago, the Vale sealed death behind a veil. Every generation since has paid in forgotten memories. This morning, no one remembers you.</p><p>${battles[0].story}</p>
      <button class="advance" data-menu="party" data-focus>Meet the party ${icon('ChevronRight')}</button>
      </div><button class="return-menu" data-menu="back">‹ Main menu</button>
      <button class="skip" data-menu="begin">Skip intro ${icon('ChevronRight')}</button>`,
    )
  }
  function party() {
    audio.stopVoice()
    change(
      'party',
      `<div class="overture">
      <div class="subtitle">The Fellowship</div><h2>Three against the dark</h2>
      <div class="company">${['ranger', 'guard', 'seer']
        .map((type) => {
          const [name, role, , , , , skill, info] = profiles[type]
          return `<div><img src="/portraits/${type}.png" alt=""><b>${name}</b><em>${role}</em><p>${hooks[type]}</p><p><strong>${skill}</strong><br>${info}</p></div>`
        })
        .join('')}</div>
      <button class="advance" data-menu="begin" data-focus>Enter battle ${icon('ChevronRight')}</button></div>
      <button class="return-menu" data-menu="back">‹ Main menu</button>`,
    )
  }
  const actions = {
    resume: () => play(saved),
    new: () => (saved ? confirmNew() : intro()),
    rules,
    load: files,
    settings,
    credits,
    party,
    back: menu,
    begin: () => play(null),
    music: () => {
      if (audio.themePlaying || !prefs.music) music()
      else audio.unlock()
    },
    mute,
  }
  title.onclick = (e) => {
    const action = e.target.closest('button')?.dataset.menu
    if (!action) return
    // Continuing directly into the game should skip the title track download.
    if (action === 'resume') audio.titleMusic(false)
    if (!['mute', 'settings', 'music'].includes(action)) {
      audio.unlock()
      audio.cue('click')
    }
    actions[action]()
    if (!title.hidden) refresh()
  }
  document.addEventListener('keydown', (e) => {
    if (title.hidden || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape' && stage !== 'menu') {
      e.preventDefault()
      menu()
      return
    }
    if (stage !== 'menu' || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const buttons = [...title.querySelectorAll('.choices button')]
    buttons[
      (buttons.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) %
        buttons.length
    ].focus()
  })
  return {
    get open() {
      return !title.hidden
    },
    show(state) {
      saved = state
      audio.titleMusic(true)
      title.hidden = false
      main.inert = true
      document.body.classList.add('at-title')
      menu()
    },
    close() {
      audio.titleMusic(false)
      title.hidden = true
      main.inert = false
      screen.replaceChildren()
      document.body.classList.remove('at-title')
    },
    intro,
    refresh,
  }
}
