import '@fontsource/cinzel/latin-600.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/alegreya/latin-400.css'
import '@fontsource/alegreya/latin-500.css'
import './style.css'
import { icon } from './icons.js'
import { sound, atmosphere } from './effects.js'
import { sites, fresh, finished, available, attempt, check, heal } from './game.js'

const $ = (q) => document.querySelector(q)
const dialog = $('dialog')
const effects = atmosphere($('canvas'))
const load = (key, initial) => {
  try {
    return JSON.parse(localStorage.getItem('veilfall.' + key)) ?? initial
  } catch {
    return initial
  }
}
let state = load('chapter1', fresh())
let prefs = load('settings', {
  sound: true,
  motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
})
let selected,
  focus,
  gold,
  rolling = false,
  noticeTimer
function notify(message) {
  $('#notice').textContent = message
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => ($('#notice').textContent = ''), 2400)
}
function save() {
  try {
    localStorage.setItem('veilfall.chapter1', JSON.stringify(state))
    localStorage.setItem('veilfall.settings', JSON.stringify(prefs))
  } catch {
    notify('Browser storage unavailable. Progress lasts until you reload.')
  }
}
const play = (type) => {
  if (prefs.sound) sound(type)
}
const sprite = (name) => `<i class="sprite ${name}" aria-hidden="true"></i>`
const button = (action, label, cls = '') =>
  `<button data-action="${action}" class="${cls}">${label}</button>`
const circle = (action, label, glyph) =>
  `<button class="circle" title="${label}" aria-label="${label}" data-action="${action}">${icon(glyph)}</button>`
const mark = '<i class="mark"></i>'
const paths = [
  [0, 1, 'C245 628 293 634 335 540'],
  [0, 2, 'C134 534 201 531 231 405'],
  [1, 3, 'C391 477 396 497 487 467'],
  [2, 3, 'C310 411 336 536 487 467'],
  [3, 5, 'C543 449 596 441 634 407'],
  [3, 4, 'C571 480 586 677 771 559'],
  [4, 5, 'C775 445 723 455 634 407'],
  [5, 6, 'C696 345 555 345 660 242'],
]
const glyphs = ['Tent', 'swords', 'rune', 'Skull', 'chest', 'Flame', 'gate']
function renderMap() {
  const visited = [0, ...state.history.filter((v) => v.success).map((v) => v.id)]
  const open = available(state)
  $('#roads').innerHTML = paths
    .map(([a, b, d]) => {
      const active = state.at === a && open.includes(b)
      const travelled = visited.includes(a) && visited[visited.indexOf(a) + 1] === b
      return `<path class="${active ? 'open' : travelled ? 'past' : ''}" d="M${sites[a].x} ${sites[a].y} ${d}"/>`
    })
    .join('')
  $('#places').innerHTML = sites
    .map(({ name, x, y }, id) => {
      const current = id === state.at
      const status = current
        ? 'current'
        : visited.includes(id)
          ? 'visited'
          : open.includes(id)
            ? 'available'
            : 'locked'
      return `<button style="left:${x / 10}%;top:${y / 10}%" class="place ${status} site${id}" data-action="site" data-id="${id}" aria-label="${name}, ${status}">
      ${current ? '' : `<span class="token">${icon(status === 'visited' ? 'Check' : glyphs[id])}</span>`}
      <span class="label">${name}</span></button>`
    })
    .join('')
  const here = sites[state.at]
  $('#piece').classList.toggle('ascent', state.at === 5)
  $('#piece').style.left = here.x / 10 + '%'
  $('#piece').style.top = here.y / 10 + '%'
}
function centerMap(smooth = false) {
  const target = available(state)[0] ?? state.at
  const scene = $('#landscape')
  const x = (sites[state.at].x + sites[target].x) / 2000
  scene.scrollTo({
    left: scene.scrollWidth * x - scene.clientWidth / 2,
    behavior: smooth && prefs.motion ? 'smooth' : 'instant',
  })
}
function hud() {
  $('#objective').innerHTML =
    mark + (state.at === 6 ? 'The gate is sealed' : !state.hp ? 'Journey ended' : 'Seal the Cinder Gate')
  $('#tools').innerHTML =
    button(
      'inventory',
      `${sprite('coins')}${state.gold}<em></em>${sprite('potion')}${state.potions}`,
      'wealth',
    ) +
    circle('sound', prefs.sound ? 'Mute sound' : 'Enable sound', prefs.sound ? 'Volume2' : 'VolumeX') +
    circle('settings', 'Settings', 'Settings')
  $('.wealth').setAttribute('aria-label', `Inventory, ${state.gold} gold and ${state.potions} potions`)
  $('#hero').innerHTML = `<span class="portrait"></span><span class="stats">
    <span class="name">Aelira <small>Ranger</small></span>
    ${[
      ['Heart', 'hp', 20],
      ['focus', 'focus', 3],
    ]
      .map(
        ([glyph, key, max]) =>
          `<span class="meter ${key}">${icon(glyph)}<i style="width:${(state[key] / max) * 100}%"></i><b>${state[key]} / ${max}</b></span>`,
      )
      .join('')}
  </span>`
  $('nav').innerHTML = [
    ['inventory', 'Backpack', 'Inventory'],
    ['journal', 'BookOpen', 'Journal'],
    ['rules', 'ScrollText', 'Rules'],
  ]
    .map(([a, i, l]) => button(a, `<span class="circle">${icon(i)}</span>${l}`))
    .join('')
  $('#go').innerHTML =
    sprite('die') +
    `<span>${finished(state) ? 'View Ending' : state.history.length ? 'Continue' : 'Begin Journey'}</span>${icon('ChevronRight')}`
}
function render() {
  document.body.classList.toggle('still', !prefs.motion)
  effects(prefs.motion && !dialog.open)
  hud()
  renderMap()
}
function panel(title, body, sub = 'Veilfall', art = 0) {
  dialog.innerHTML = `${circle('close', 'Close', 'X')}
    ${art ? `<div class="art" style="background-position:${((art - 1) % 2) * 100}% ${Math.floor((art - 1) / 2) * 50}%"></div>` : ''}
    <section><div class="small">${sub}</div><h2 id="heading">${title}</h2><div class="divider">${mark}</div>${body}</section>`
  if (!dialog.open) {
    dialog.showModal()
    effects(false)
  }
  dialog.scrollTop = 0
  dialog.focus()
}
const credit = `This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noopener">https://www.dndbeyond.com/srd</a>. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">https://creativecommons.org/licenses/by/4.0/legalcode</a>. The d20 check and advantage rules have been adapted for this game.`
function rules() {
  panel(
    'How to Play',
    `<div class="copy">
    <h3>Choose a path</h3><p>Select a glowing destination or use the journey button for the main route. Reach the gate and free the dragon. Once you pass a fork, the other route closes.</p>
    <h3>Meet the target</h3><p>Roll a twenty-sided die and add Aelira’s skill bonus. Match or beat the target to move. A miss costs health and leaves you in place. At zero health, the journey ends.</p>
    <h3>Tip the odds</h3><p>Spend 1 focus to roll twice and keep the higher die, or 12 gold for +3. You can use both. Each lasts one attempt. Drink potions in your inventory to recover 8 health.</p>
    <details><summary>Rules attribution</summary>${credit}</details>
  </div>${button('close', 'Back to map', 'action')}`,
  )
}
function journal() {
  panel(
    'Journey Journal',
    `<div class="copy">
  <h3>The Cinder Gate</h3><p>${state.at === 6 ? 'The gate lies silent under a blanket of snow.' : !state.hp ? 'Your journey has ended. The gate still burns.' : 'The breach above Hollow Vale grows wider every night. Cross the river, climb Ashen Rise and release the dragon bound to the gate.'}</p>
  <h3>Travel log</h3>${state.history
    .slice()
    .reverse()
    .map(
      (e) =>
        `<div class="row"><span>${sites[e.id].name}<small>${e.dice.join(' or ')} + ${e.bonus} = ${e.total} · Target ${sites[e.id].target}</small></span><strong class="${e.success ? '' : 'red'}">${e.success ? 'Passed' : 'Missed'}</strong></div>`,
    )
    .join('')}
  <div class="row">Left Ember Camp</div></div>${button('close', 'Back to map', 'action')}`,
    'Chapter I',
  )
}
function inventory(message = '') {
  const disabled = !state.potions || state.hp === 20 || finished(state)
  panel(
    'Inventory',
    `<div class="copy">
  <div class="row">${sprite('coins')}<span>${state.gold} gold<small>Spend 12 for +3 on a check.</small></span></div>
  <div class="row">${sprite('potion')}<span>Health potion × ${state.potions}<small>Restores 8 health · ${state.hp}/20 HP</small></span><button class="secondary" data-action="drink" ${disabled ? 'disabled' : ''}>Drink</button></div>
  ${state.blessing ? '<div class="row">' + icon('rune') + 'Rune blessing · +2 at the gate</div>' : ''}
  </div><p role="status">${message}</p>${button('close', 'Back to map', 'action')}`,
    'Aelira',
  )
}
function hero() {
  panel(
    'Aelira',
    `<div class="portrait"></div><p>Last ranger of Ember Camp, keeper of the dragon’s true name.</p><div class="copy">${[
      ['Health', state.hp + ' / 20'],
      ['Focus', state.focus + ' / 3'],
      ['Agility', '+4'],
      ['Spirit', '+3'],
    ]
      .map(([name, value]) => `<div class="row">${name}<strong>${value}</strong></div>`)
      .join('')}</div>${button('inventory', 'Open inventory', 'action')}`,
    'Elven Ranger',
  )
}
function settings() {
  panel(
    'Settings',
    `<div class="copy">${[
      ['sound', 'Sound effects'],
      ['motion', 'Animations'],
    ]
      .map(
        ([key, name]) =>
          `<div class="row">${name}${button(key, prefs[key] ? 'On' : 'Off', 'secondary')}</div>`,
      )
      .join(
        '',
      )}</div><p>Progress saves automatically in this browser.</p>${button('restart', 'Restart journey', 'secondary')}${button('close', 'Resume', 'action')}`,
  )
}
function ending() {
  const win = state.at === 6
  panel(
    win ? 'The Vale Endures' : 'The Vale Falls',
    `<p>${win ? sites[6].win : 'Your light fades on the road to the gate. The watchfires of Ember Camp burn through the long night.'}</p>
    <p>${state.history.length} rolls · ${state.hp} health · ${state.gold} gold</p>
    ${button('reset', 'New journey', 'action')}${button('journal', 'Read journal', 'plain')}`,
    win ? 'Chapter complete' : 'Journey ended',
    win ? 6 : state.history.at(-1).id,
  )
}
function visit(id) {
  if (finished(state)) return ending()
  if (!available(state).includes(id)) {
    const visited = id === 0 || state.history.some((e) => e.id === id && e.success)
    const message = visited
      ? id === state.at
        ? 'You are here.'
        : 'You’ve already passed this stop.'
      : id < state.at || (id === 2 && state.at === 1)
        ? 'That path closed when you chose another route.'
        : 'Reach ' +
          ['', '', '', 'Thorn Pass or Rune Circle', 'Hollow Bridge', 'Hollow Bridge', 'Ashen Rise'][id] +
          ' to unlock this stop.'
    panel(
      sites[id].name,
      `<p>${message}</p><p>Next stop · ${available(state)
        .map((i) => sites[i].name)
        .join(' or ')}</p>${button('next', 'Continue journey', 'action')}`,
      visited ? 'Travel log' : 'Path locked',
      id,
    )
    return
  }
  selected = id
  focus = false
  gold = false
  const s = sites[id]
  panel(
    s.name,
    `<p>${s.story}</p>
    <div class="roll-info"></div>
    <div class="boosts">
    <button data-action="focus" aria-pressed="false" ${state.focus ? '' : 'disabled'}>${icon('focus')}1 focus<small>Best of two · ${state.focus} left</small></button>
    <button data-action="gold" aria-pressed="false" ${state.gold >= 12 ? '' : 'disabled'}>${sprite('coins')}12 gold<small>+3 to roll · ${state.gold} left</small></button>
    </div>
    <div class="stakes"><strong>${s.prize}</strong> on success<br><span class="red">−${s.damage} HP</span> on failure · ${state.hp} HP left</div>
    <button data-action="roll" class="action"></button>
    ${state.hp < 20 && state.potions ? button('prepare', 'Drink potion (+8 HP)', 'plain') : ''}
    ${available(state).length > 1 ? button('alternate', 'Other route · ' + sites[available(state).find((i) => i !== id)].name, 'plain') : ''}`,
    'Encounter',
    id,
  )
  preview()
}
function preview() {
  const { bonus, odds } = check(state, selected, focus, gold)
  const s = sites[selected]
  $('.roll-info').innerHTML = `<span>${s.skill} +${bonus}</span> ${mark} <span>Target ${s.target}</span>`
  $('[data-action="focus"]').setAttribute('aria-pressed', focus)
  $('[data-action="gold"]').setAttribute('aria-pressed', gold)
  $('[data-action="roll"]').innerHTML = `${sprite('die')} Roll ${focus ? '2d20' : 'd20'} · ${odds}% chance`
}
function roll() {
  if (rolling) return
  const before = state
  state = attempt(state, selected, focus, gold)
  if (before === state) return
  rolling = true
  save()
  play('roll')
  const s = sites[selected]
  panel(
    s.name,
    `<div class="tumble">${sprite('die')}${focus ? sprite('die') : ''}</div>`,
    'Rolling',
    selected,
  )
  dialog.querySelector('button').disabled = true
  setTimeout(
    () => {
      rolling = false
      const { dice, bonus, total, success } = state.history.at(-1)
      play(success ? 'win' : 'loss')
      hud()
      renderMap()
      centerMap(true)
      const caption = finished(state) ? 'View ending' : success ? 'Return to map' : 'Try again'
      panel(
        success ? 'Success' : 'Check failed',
        `<div class="outcome">${dice.map((d) => `<b class="${d < Math.max(...dice) ? 'low' : ''}">${d}</b>`).join('')} + ${bonus} = ${total} · Target ${s.target}</div>
    <p>${success ? s.win : s.loss}</p>
    <strong class="${success ? '' : 'red'}">${success ? s.prize : '−' + Math.min(before.hp, s.damage) + ' HP · ' + state.hp + ' health remaining'}</strong>
    ${button(finished(state) ? 'ending' : success ? 'close' : 'retry', caption, 'action')}
    ${!success && !finished(state) ? button('close', 'Back to map', 'plain') : ''}`,
        s.name,
        selected,
      )
    },
    prefs.motion ? 900 : 50,
  )
}

const actions = {
  hero,
  inventory: () => inventory(),
  settings,
  rules,
  journal,
  ending,
  roll,
  close: () => dialog.close(),
  next: () => (finished(state) ? ending() : visit(available(state)[0])),
  retry: () => visit(selected),
  alternate: () => visit(available(state).find((i) => i !== selected)),
  focus: () => {
    focus = !focus
    preview()
  },
  gold: () => {
    gold = !gold
    preview()
  },
  drink: () => {
    state = heal(state)
    save()
    hud()
    inventory('Health restored.')
  },
  prepare: () => {
    state = heal(state)
    save()
    hud()
    visit(selected)
  },
  restart: () =>
    panel(
      'Restart journey?',
      `<p>Your current progress will be erased and Aelira will return to Ember Camp.</p>${button('reset', 'Restart journey', 'action')}${button('settings', 'Cancel', 'plain')}`,
    ),
  reset: () => {
    state = fresh()
    save()
    dialog.close()
    render()
    centerMap()
  },
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('button')
  if (!el || rolling) return
  const key = el.dataset.action
  if (key === 'sound' || key === 'motion') {
    prefs[key] = !prefs[key]
    save()
    render()
    if (dialog.open) settings()
  } else if (key === 'site') visit(Number(el.dataset.id))
  else actions[key]?.()
  if (key !== 'roll') play('click')
})
dialog.addEventListener('close', () => effects(prefs.motion))
dialog.addEventListener('cancel', (e) => {
  if (rolling) e.preventDefault()
})
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog || rolling) return
  const r = dialog.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close()
})
render()
centerMap()
window.addEventListener('resize', () => centerMap())
