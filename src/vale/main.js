import { fullscreenButton, setupFullscreen } from './fullscreen.js'
import { campLabel, campScreen, finale } from './camp.js'
import { returnHome } from './expeditions.js'
import { chapters, gear, wearing } from './story.js'
import { questText, returnFromPatrol } from './reedford.js'
import { campaignStore, key, generator } from './saves.js'
import { manageCampaign } from './files.js'
import { journeyFor, geography } from './expanse.js'
import { atlas, localPoint } from './atlas.js'
import { styles, newSeed, generate, col, row as tileRow, dist } from './terrain.js'
import '@fontsource/cinzel/latin-600.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/alegreya/latin-400.css'
import '@fontsource/alegreya/latin-500.css'
import './style.css'
import { titleScreen } from './title.js'
import './dialogs.css'
import './graphics.css'
import { graphicsController, modes } from './graphics.js'
import { icon } from '../icons.js'
import { soundscape } from './audio.js'
import { board } from './board.js'
import {
  fresh,
  deploy,
  retryWithBlessing,
  mission,
  objective,
  acts,
  battles,
  allies,
  occupant,
  targets,
  act,
  endTurn,
  enemyStep,
  profiles,
  skills,
  train,
  buy,
  damageProfile,
  healing,
} from './campaign.js'
const $ = (q) => document.querySelector(q)
const dialog = $('dialog')
setupFullscreen()
const storage = campaignStore(() => localStorage)
function read(name, fallback) {
  try {
    return JSON.parse(localStorage.getItem(name)) ?? fallback
  } catch {
    return fallback
  }
}
let saved = storage.load()
let s = saved ?? fresh()
const inset = $('#inset')
inset.onclick = (e) => {
  if (!busy && !dialog.open) world.centerAt(localPoint(e, s.map))
}
function camera(x, z) {
  const reticle = inset.querySelector('i')
  if (!reticle) return
  reticle.style.left = (100 * x) / s.map.width + '%'
  reticle.style.top = (100 * z) / s.map.height + '%'
}
const prefs = {
  miniature: true,
  motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  sound: true,
  fps: false,
}
const graphicsKey = key + '.graphics.v1'
const graphics = graphicsController(read(graphicsKey, {}), (data) => {
  try {
    localStorage.setItem(graphicsKey, JSON.stringify(data))
  } catch {}
})
const preferences = read(key + '.prefs', {})
for (const name of [
  'miniature',
  'motion',
  'sound',
  'music',
  'travelMusic',
  'fps',
  'guide',
  'narration',
  'ambience',
  'effects',
])
  if (typeof preferences[name] === 'boolean') prefs[name] = preferences[name]
if (Number.isInteger(preferences.heardMission)) prefs.heardMission = preferences.heardMission
prefs.guide ??= true
prefs.narration ??= true
prefs.music ??= true
prefs.travelMusic ??= true
prefs.ambience ??= true
prefs.effects ??= true
let busy = true,
  id = 0,
  mode = 'auto',
  allowed = [],
  targetIndex = 0,
  world,
  tipTimer,
  trainee = 0
const saveAlert = document.createElement('button')
saveAlert.id = 'save-alert'
saveAlert.hidden = true
saveAlert.textContent = 'Not saved · Export campaign'
saveAlert.onclick = () => {
  if (!busy || leaveTravel) files()
}
document.body.append(saveAlert)
function save() {
  saved = s
  saveAlert.hidden = storage.write(s)
  saveAlert.title = storage.error
  savePrefs()
}
function savePrefs() {
  document.body.classList.toggle('still', !prefs.motion)
  try {
    localStorage.setItem(key + '.prefs', JSON.stringify(prefs))
  } catch {}
}
function files() {
  manageCampaign(title.open ? saved : s, storage, (next) => {
    trainee = 0
    delete prefs.heardMission
    start(next)
  })
}
const audio = soundscape(prefs, (playing) => {
  const control = $('[data-action="readStory"]')
  if (control) control.textContent = playing ? 'Stop narration' : 'Play narration'
})
function listen() {
  if (!prefs.sound) return
  audio.unlock()
  if (
    !s.reserve &&
    !busy &&
    !dialog.open &&
    s.phase === 'party' &&
    prefs.narration &&
    prefs.heardMission !== s.index
  ) {
    prefs.heardMission = s.index
    audio.narrate(s.index)
    save()
  }
}
const unit = () => s.units[id]
const option = (action, label, cls = '', disabled = false) =>
  `<button class="${cls}" data-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`
const tool = (action, glyph, label) =>
  `<button data-action="${action}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`
const badge = (u) => `<img alt="" src="/portraits/${u.type}.png">`
const actions = ['move', 'attack', 'skill', 'guard', 'potion']
const glyphs = ['Footprints', 'Swords', 'Sparkles', 'Shield', 'FlaskRound']
function hint(message, duration = 0) {
  clearTimeout(tipTimer)
  $('#hint').textContent = message || ''
  if (duration) tipTimer = setTimeout(() => hint(instruction()), duration)
}
function instruction() {
  if (s.phase === 'enemy') return 'Enemy turn'
  if (s.phase !== 'party') return ''
  if ($('#guide').hidden && !allies(s).some((v) => v.ap)) return 'No actions left · End your turn'
  return ''
}
function guideTurn(ready) {
  const guide = $('#guide')
  guide.hidden = !ready || !prefs.guide || s.index !== 0 || s.round !== 1 || mode !== 'auto'
  if (guide.hidden) return
  const u = unit()
  const remaining = allies(s).reduce((sum, hero) => sum + hero.ap, 0)
  let tip
  if (!remaining) tip = 'Choose End turn. The enemy will act, then each hero gets two new actions.'
  else if (!u.ap) tip = 'Select a portrait with a gold diamond. Each diamond gives that hero one action.'
  else if (u.ap === 1)
    tip = u.guard
      ? 'Guard is active. Spend your last action or switch heroes with a portrait.'
      : 'One action left for ' + u.name + '. Guard blocks 4 damage per hit until next round.'
  else if (u.type === 'guard' && targets(s, u, 'skill').length)
    tip = 'Preview Shield rush to close the gap and stun a foe. Use × to cancel.'
  else if (targets(s, u, 'attack').length)
    tip = 'Choose Strike to preview damage, or Move to seek higher ground. Each costs one action.'
  else tip = 'Choose Move and compare tiles with the arrows. Confirm with Move or cancel with ×.'
  $('#guide b').textContent = 'First turn · ' + u.name + ' · ' + u.ap + (u.ap === 1 ? ' action' : ' actions')
  $('#guide p').textContent = tip
}
function damageText(v, action) {
  const { min, max, modifiers } = damageProfile(s, unit(), v, action)
  const range = min === max ? min : min + '–' + max
  return [range + ' damage', ...modifiers].join(' · ')
}
function targetSummary(pos) {
  const u = unit()
  if (mode === 'move') {
    const tile = String.fromCharCode(65 + col(pos)) + (tileRow(pos) + 1)
    const notes = ['Height ' + s.map.level[pos]]
    if (s.map.springs.includes(pos) && !s.spent.includes(pos))
      notes.push('Spring +' + Math.min(u.max - u.hp, 6) + ' HP')
    if (s.runes.includes(pos)) notes.push(s.lit.includes(pos) ? 'Lit' : 'Objective')
    return ['Tile ' + tile, notes.join(' · ')]
  }
  const v = occupant(s, pos)
  const name = v.name + ' · ' + v.hp + ' HP'
  if (v.ally) {
    const healed = allies(s).filter((w) => dist(w.pos, pos) <= 2)
    const total = healed.reduce((sum, w) => sum + Math.min(w.max - w.hp, healing(s)), 0)
    return [name, '+' + total + ' HP across ' + healed.length + (healed.length === 1 ? ' ally' : ' allies')]
  }
  let detail = damageText(v, mode)
  if (mode === 'skill' && u.type === 'guard') detail += ' · Stun'
  if (mode === 'skill' && u.type === 'ranger') {
    const nearby = s.units.filter((w) => !w.ally && w.hp && w !== v && dist(w.pos, pos) <= 1)
    if (nearby.length) detail += ' · Hits ' + nearby.length + ' more'
  }
  return [name, detail]
}
function previewTarget(index, reveal = false) {
  if (!allowed.length) return
  targetIndex = (index + allowed.length) % allowed.length
  const pos = allowed[targetIndex]
  const [title, detail] = targetSummary(pos)
  $('#forecast b').textContent = title
  $('#forecast span').textContent = detail
  $('#forecast small').textContent = targetIndex + 1 + ' / ' + allowed.length + ' · 1 action'
  world.highlight(id, mode, allowed, pos)
  if (reveal) world.reveal(pos)
}
function hover(pos) {
  if (busy || dialog.open || s.phase !== 'party') return
  if (allowed.length) {
    // Keep the selected destination fixed while the pointer travels to the confirm button.
    return
  }
  const v = occupant(s, pos)
  if (v && !v.ally && targets(s, unit(), 'attack').includes(pos)) {
    return hint(v.name + ' · ' + v.hp + ' HP · ' + damageText(v, mode) + ' · 1 action')
  }
  if (v)
    hint(
      v.name +
        ' · ' +
        v.hp +
        '/' +
        v.max +
        ' HP · ' +
        v.damage +
        ' damage · Range ' +
        v.range +
        (v.stunned ? ' · Stunned' : '') +
        (v.guard ? ' · Guarding' : ''),
    )
  else if (pos !== undefined) {
    const kind = s.map.terrain[pos]
    if (s.map.springs.includes(pos) && !s.spent.includes(pos)) hint('Spring · End a move here for +6 HP')
    else if (s.runes.includes(pos)) hint(objective(s))
    else if (kind === 'water' || kind === 'rock' || kind === 'ruin') hint('Impassable terrain')
    else if (s.map.level[pos])
      hint('Terrace ' + s.map.level[pos] + ' · +2 ranged damage against lower targets')
    else hint(instruction())
  } else hint(instruction())
}
function hud() {
  const m = mission(s),
    u = unit()
  const ready = s.phase === 'party' && !busy
  $('header').innerHTML = `<img class="crest" src="/art/vale-banner.webp" alt="Veilfall" draggable="false">
    <div><button class="eyebrow" data-action="campaign">Act ${['I', 'II', 'III'][m.act]} <em>◆</em> ${s.reserve ? 'Side quest' : 'Battle ' + (s.index + 1) + ' / 18'}</button>
    <h1>${m.name}</h1><button class="objective" data-action="journal">${icon('Diamond')}${objective(s)}</button></div>`
  $('#round').innerHTML =
    `<span class="eyebrow">Round ${s.round}</span><b>${{ party: 'Your turn', enemy: 'Enemy turn', won: 'Victory', lost: 'Defeat' }[s.phase]}</b>`
  $('nav').innerHTML =
    (s.reserve
      ? tool('retreat?', 'RotateCcw', s.sideId ? 'Return to camp' : 'Retreat to Reedford')
      : '<button data-action="explore"  aria-label="Explore world" title="Explore world (M)">' +
        icon('Globe') +
        ' <span>World</span></button>') +
    tool('map', 'Map', 'Battlefield generator') +
    tool('journal', 'BookOpen', 'Journal') +
    tool('rules', 'CircleHelp', 'How to play') +
    tool('settings', 'Settings', 'Settings')
  $('aside').innerHTML =
    tool('overhead', 'Scan', 'Overhead view') +
    tool('focus', 'Eye', 'Inspect selected hero') +
    tool('resetCam', 'Compass', 'Reset camera') + fullscreenButton()
  $('#party').innerHTML = s.units
    .slice(0, 3)
    .map(
      (
        v,
      ) => `<button data-action="hero-${v.id}" class="hero ${id === v.id ? 'chosen' : ''} ${!v.hp ? 'fallen' : ''}" aria-label="${v.name}, ${v.hp} health, ${v.ap} actions" ${!v.hp || !ready ? 'disabled' : ''}>
    <span class="face">${badge(v)}<b>${v.hp} / ${v.max}</b></span>
    <span class="hp"><i style="width:${(v.hp / v.max) * 100}%"></i></span>
    <span class="ap">${[1, 2].map((n) => '<i class="' + (v.ap >= n && v.hp ? 'full' : '') + '"></i>').join('')}</span>
    </button>`,
    )
    .join('')
  const names = ['Move', 'Strike', profiles[u.type][6], 'Guard', 'Potion']
  const notes = [
    'Move up to ' + u.speed + ' tiles',
    'Strike within ' + u.range + ' tiles · ' + u.damage + ' base damage',
    profiles[u.type][7],
    'Block 4 damage per hit until next round',
    wearing(s, u, 'charm') ? 'Spend one potion to heal 15 HP' : 'Spend one potion to heal 10 HP',
  ]
  $('#actions').innerHTML =
    `<div class="actor">${u.name} <i>◆</i> ${u.role}</div><div class="abilities">${actions
      .map((a, n) => {
        const special = a === 'skill'
        const disabled =
          !ready ||
          !u.ap ||
          !u.hp ||
          (special && u.cd) ||
          (a === 'guard' && u.guard) ||
          (a === 'potion' && (!s.potions || u.hp === u.max))
        return `<button data-action="${a}" class="ability ${mode === a ? 'chosen' : ''}" title="${notes[n]}" aria-disabled="${!!disabled}" ${!ready ? 'disabled' : ''}>
      <span class="square">${icon(special ? ['Sparkles', 'ShieldHalf', 'ShieldPlus'][id] : glyphs[n])}<kbd>${n + 1}</kbd>${a === 'potion' || (special && u.cd) ? '<b>' + (special ? u.cd : s.potions) + '</b>' : ''}</span>${names[n]}</button>`
      })
      .join('')}</div>`
  $('#turn').innerHTML =
    option('end', 'End turn ' + icon('ChevronRight'), 'primary', !ready) +
    '<div class="turnnote">' +
    (s.phase === 'enemy' ? 'Resolving actions' : allies(s).reduce((n, v) => n + v.ap, 0) + ' actions left') +
    '</div>'
  allowed = mode === 'auto' ? [] : targets(s, u, mode)
  inset.innerHTML = atlas(s.map, m.act, s.units, s.spent, s.lit) + '<i></i>'
  inset.style.aspectRatio = s.map.width + '/' + s.map.height
  $('#picker').hidden = !allowed.length
  if (allowed.length) {
    $('#picker .primary').textContent = names[actions.indexOf(mode)]
    for (const button of document.querySelectorAll('#picker .cycle')) button.disabled = allowed.length === 1
    previewTarget(0, true)
  } else world.highlight(ready ? id : -1, mode)
  guideTurn(ready)
  hint(instruction())
}

function panel(title, body, sub = 'Veilfall', locked = false) {
  dialog.innerHTML =
    (locked ? '' : tool('close', 'X', 'Close')) +
    `<div class="eyebrow">${sub}</div><h2 id="heading">${title}</h2><div class="rule">◆</div>` +
    body
  dialog.dataset.locked = String(locked)
  dialog.dataset.view = title
  dialog.classList.toggle('long-form', ['How to play', 'Campaign', 'Victory'].includes(title))
  if (!dialog.open) {
    world?.pause(true)
    dialog.showModal()
  }
  dialog.scrollTop = 0
  dialog.focus()
}
const row = (a, b) => `<div class="row"><span>${a}</span><span>${b}</span></div>`
function journal() {
  panel(
    mission(s).name,
    `<div class="chronicle">
    <div class="chapter"><h3>Objective</h3><strong>${objective(s)}</strong>
    <p>${mission(s).story}</p>
    ${s.reserve ? '' : option('readStory', !prefs.sound ? 'Sound off in Settings' : audio.speaking ? 'Stop narration' : 'Play narration', 'alt', !prefs.sound)}
    ${!s.reserve ? option('camp', campLabel(s), 'alt') : ''}
    ${s.index === 5 && !s.reserve ? '<p>Break Osric’s crown, then spread out. His echo hits heroes next to his target for 4 damage. The Dunmere bell can silence it.</p>' : ''}
    <h3>${s.sideId ? 'Expedition' : 'The Bell at Reedford'}</h3><p>${s.sideId ? 'Win or retreat to return to camp.' : s.reserve ? 'Finish the patrol or retreat to the ferry. Your campaign is safe.' : questText(s)}</p>
    ${!s.reserve && (s.index < 6 || s.journey?.reedford) ? option('visit', 'Open world', 'alt') : ''}
    </div>
    <div class="list"><h3>Party</h3>${s.units.map((v, i) => (i === 3 ? '<h3>Enemies</h3>' : '') + row((v.ally ? badge(v) : icon(v.boss ? 'Skull' : 'Swords')) + v.name + (v.boss ? ' ♛' : ''), v.hp ? v.hp + '/' + v.max + ' HP · ' + v.damage + ' damage' : 'Fallen')).join('')}</div>
    <div class="book-actions">${option('campaign', 'Campaign', 'alt')} ${option('history', 'Battle log', 'alt')}
    ${option('close', 'Back to battle', 'primary')}</div></div>`,
    acts[mission(s).act],
  )
}
function campaign() {
  panel(
    'Campaign',
    acts
      .map(
        (a, i) =>
          '<h3>' +
          a +
          '</h3>' +
          battles
            .map((b, j) =>
              b.act === i
                ? row(j + 1 + ' · ' + b.name, j < s.wins ? 'Cleared' : j === s.index ? 'Current' : 'Locked')
                : '',
            )
            .join(''),
      )
      .join('') + option('journal', 'Journal', 'alt'),
  )
}
function rules() {
  panel(
    'How to play',
    `<div class="copy">
  <h3>Command the party</h3><p>Select a portrait or a friendly figure. Each diamond grants one action. Click a nearby tile to move or an enemy to strike. Choose a command first to preview its range. Diagonals count as one step. Rocks, pillars and open water block movement. Cross at bridges or stepping stones. Ranged hits from higher ground deal +2 damage. Green springs restore 6 HP once when you end a move on them.</p>
  <h3>Preview a target</h3><p>Select Move, Strike or a skill. Use the arrows to compare legal targets and the named button to confirm. On a keyboard use ← and →, then Enter. Cancel with × or Escape. Selecting a highlighted figure or tile directly acts immediately.</p>
  <h3>Spend your actions</h3><p>Each hero gets two actions per round. Strike damage varies by a d20 roll. A roll of 1–3 deals one less, 18–20 adds three. Guard blocks four damage from each hit. Potions restore 10 HP. Skills recharge after three rounds.</p>
  ${s.units
    .slice(0, 3)
    .map(
      (u) =>
        '<p><strong>' + u.name + ' · ' + profiles[u.type][6] + '</strong><br>' + profiles[u.type][7] + '</p>',
    )
    .join('')}
  <h3>Win the battle</h3><p>End your turn to let enemies move and attack. Complete the journal objective even after the last foe falls. Hold a rune by ending three rounds on it. Tap a golden shrine tile to move onto it. Heroes return at full health each battle. Earn one upgrade after each victory.</p>
  <h3>Visit camp</h3><p>Open camp from Victory or press C before your first action after training. Shop, equip your heroes and pursue companion quests. Wolves attack in packs for +2 damage. On even rounds, a grave cantor can heal a wounded ally within four tiles for 5 HP.</p>
  <h3>Explore the world</h3><p>Press M or choose World to travel the campaign road. Tap the terrain or use WASD. Discover ruins to earn two gold each. Resume battle returns you to this turn.</p>
  <h3>Look around</h3><p>Drag to orbit. Zoom with the wheel or pinch. Pan with right drag or tap the minimap. Select the map icon to preview other battlefield layouts. Use the eye to inspect your hero and the compass to reset. Keys 1–5 select actions, H cycles heroes, Tab moves focus, Space ends the turn and Escape cancels targeting.</p></div>
  ${option('close', title.open ? 'Main menu' : 'Back to battle', 'primary')}`,
  )
}
function mapPanel(layout = { index: s.index, kind: s.map.kind, seed: s.seed }) {
  const idx = layout.index,
    battle = s.reserve ? mission(s) : battles[idx]
  const canApply = idx === s.index

  panel(
    'Battlefield',
    `
    <div id="map-preview"></div>
    <div class="legend"><span>Party</span><span>Enemies</span><span>Objectives</span><span>Springs</span></div>
    <label class="row">Terrain<select id="layout">${styles.map((name, i) => '<option value="' + i + '" ' + (i === layout.kind ? 'selected' : '') + '>' + name + '</option>').join('')}</select></label>
    <label class="row">Seed<input type="text" id="seed" inputmode="numeric" maxlength="10" value="${layout.seed}"></label>
    <p id="dimensions"></p>
    ${option('rollMap', 'Randomize', 'alt')} ${option('viewMap', 'View current map', 'alt')}
    ${s.reserve ? '' : option('shareMap', 'Share layout', 'alt')}
    <input id="map-url" hidden readonly aria-label="Battlefield link">
    <p>${canApply ? 'Generating replaces your current battle. Campaign upgrades and discoveries carry over.' : 'Preview only. Reach this mission to use the layout.'}</p>
    ${option('applyMap', 'Generate and restart', 'primary')}`,
    battle.name,
  )
  function preview() {
    const val = $('#seed').value
    const valid = /^\d{1,10}$/.test(val) && Number(val) <= 4294967295
    $('[data-action="applyMap"]').disabled = !valid || !canApply
    $('#map-url').hidden = true
    const share = $('[data-action="shareMap"]')
    if (share) share.disabled = !valid
    if (!valid) {
      $('#dimensions').textContent = 'Enter a seed from 0 to 4294967295.'
      return
    }
    const m = generate(+val, idx, battle, +$('#layout').value)
    const previewUnits = m.starts.map((pos, i) => ({
      hp: 1,
      pos,
      ally: i < 3,
      boss: i === 3 && battle.mode === 'hunt',
    }))
    $('#map-preview').innerHTML = atlas(m, battle.act, previewUnits)
    $('#dimensions').textContent = m.width + ' × ' + m.height + ' · ' + m.cells.length + ' tiles'
  }
  $('#seed').oninput = preview
  $('#layout').onchange = preview
  const share = $('[data-action="shareMap"]')
  if (share)
    share.onclick = async () => {
      const field = $('#map-url')
      field.value =
        location.origin +
        location.pathname +
        '#board=' +
        [generator, idx + 1, $('#layout').value, +$('#seed').value].join('-')
      field.hidden = false
      field.select()
      try {
        await navigator.clipboard.writeText(field.value)
        share.textContent = 'Link copied'
      } catch {
        share.textContent = 'Select link to copy'
      }
    }
  preview()
}
function sharedMap() {
  const match = /^#board=(\d+)-(\d{1,2})-(\d)-(\d{1,10})$/.exec(location.hash)
  if (!match || busy || dialog.open || s.reserve || s.phase !== 'party' || $('#files')) return
  const [, format, battle, kind, seed] = match.map(Number)
  if (format !== generator || !battles[battle - 1] || !styles[kind] || seed > 0xffffffff)
    return hint('This layout link is unsupported.', 3500)
  history.replaceState(null, '', location.pathname + location.search)
  mapPanel({ index: battle - 1, kind, seed })
}
window.addEventListener('hashchange', sharedMap)

function settings() {
  const signs = {
    sound: 'Volume2',
    narration: 'BookOpen',
    music: 'Volume2',
    travelMusic: 'Volume2',
    ambience: 'Wind',
    effects: 'Zap',
    motion: 'Sparkles',
    miniature: 'Scan',
    fps: 'Eye',
    guide: 'CircleHelp',
  }
  panel(
    'Settings',
    `${[
      ['sound', 'All sound'],
      ['narration', 'Auto narration'],
      ...(audio.hasTheme ? [['music', 'Title music']] : []),
      ...(audio.hasValeTheme ? [['travelMusic', 'Travel music']] : []),
      ['ambience', 'Ambience'],
      ['effects', 'Sound effects'],
      ['motion', 'Animations'],
      ['miniature', 'Tilt-shift lens'],
      ['fps', 'Show FPS'],
      ['guide', 'First turn guide'],
    ]
      .map(
        ([name, label]) =>
          (name === 'sound' ? '<h3>Audio</h3>' : name === 'motion' ? '<h3>Display &amp; play</h3>' : '') +
          row(
            icon(signs[name]) + label,
            `<button class="alt" data-action="${name}" aria-label="${label}" aria-pressed="${prefs[name]}">${prefs[name] ? 'On' : 'Off'}</button>`,
          ),
      )
      .join('')}
    ${row(
      icon('Eye') + '<label for="graphics-mode">Graphics</label>',
      `<select id="graphics-mode">${modes.map((mode) => `<option>${mode}</option>`).join('')}</select>`,
    )}
    <div id="graphics-calibration">
      <small role="status"></small>
      <button class="alt" data-action="recalibrate">Recalibrate graphics</button>
    </div>
    ${row(icon('Maximize') + 'Fullscreen', fullscreenButton('alt'))}
    ${
      title.open
        ? ''
        : `<p>${storage.error || 'Progress saves automatically in this browser.'}</p>
    <div class="settings-actions">${option('files', 'Campaign files', 'alt')}
    ${option('retry?', 'Retry battle', 'alt')} ${option('home', 'Main menu', 'alt')}</div>`
    }
    ${option('close', title.open ? 'Done' : 'Resume', 'primary')}
    <small class="audio-credit"><a href="/licenses/assets.txt" target="_blank" rel="noopener">Credits</a> · Narration and effects by <a href="https://elevenlabs.io/" target="_blank" rel="noopener noreferrer">elevenlabs.io</a></small>`,
  )
  graphicsStatus()
}
function graphicsStatus() {
  $('#graphics-mode').value = graphics.mode
  $('#graphics-calibration small').textContent = graphics.calibrating
    ? 'Auto calibrates during play'
    : graphics.mode === 'Auto'
      ? 'Auto · ' + graphics.profile.name
      : graphics.profile.fps + ' FPS target'
  $('[data-action="recalibrate"]').disabled = graphics.calibrating
}
function finish() {
  if (s.reserve) {
    const won = s.phase === 'won'
    if (s.sideId) {
      const quest = mission(s)
      return panel(
        won ? 'Quest complete' : 'The party fell',
        '<p>' +
          (won
            ? quest.reward + ' gold' + (quest.item ? ' · ' + gear[quest.item].name : '')
            : 'Your campaign is safe. Retry or return to camp.') +
          '</p>' +
          (won ? '' : option('retry', 'Retry', 'alt') + option('blessing', 'Retry with blessing', 'alt')) +
          option('returnRoad', won ? 'Collect and return' : 'Return to camp', 'primary') +
          option('files', 'Campaign files', 'alt'),
        quest.name,
        true,
      )
    }
    return panel(
      won ? 'The bell rings again' : 'The watch holds',
      `<p>${won ? 'Mara opens the ferry. Collect ' + mission(s).reward + ' gold and return to your journey.' : 'Your main campaign is untouched. Retry this patrol or return to the road.'}</p>
      ${won ? '' : option('retry', 'Retry patrol', 'alt')}
      ${option('returnRoad', won ? 'Collect and return' : 'Retreat', 'primary')}
      ${option('files', 'Campaign files', 'alt')}`,
      mission(s).name,
      true,
    )
  }
  if (s.phase === 'lost')
    return panel(
      'The party fell',
      `<p>The gate still burns. Your upgrades are safe. Retry with full health and potions.</p>${option('retry', 'Retry battle', 'primary')}<p>Or take the abbey’s blessing for this battle. Each hero gains 8 health and 1 damage.</p>${option('blessing', 'Retry with blessing', 'alt')} ${option('files', 'Campaign files', 'alt')}`,
      mission(s).name,
      true,
    )
  if (s.index === battles.length - 1) return finale(s, option, panel)
  const v = s.units[trainee],
    perk = s.perks[trainee]
  panel(
    'Victory',
    `<p>${mission(s).name} cleared · ${s.gold} gold</p>
  <p class="memory">${chapters[s.index]}</p>
  ${option('camp', campLabel(s), 'alt')}
  ${s.index === 5 ? '<p>Training now closes unfinished Vale quests.</p>' : ''}
  <h3>Choose a hero to train</h3>
  <div class="training">${s.units
    .slice(0, 3)
    .map((u) => option('train-' + u.id, badge(u) + u.name, trainee === u.id ? 'selected' : ''))
    .join('')}</div>
  ${Object.entries(skills)
    .map(([k, [name, label]]) =>
      option(
        'learn-' + k,
        '<span>' + name + ' · ' + perk[k] + '</span><small>' + label + '</small>',
        'perk',
        perk[k] >= { power: 4, vigor: 4, ward: 2, reach: 2 }[k],
      ),
    )
    .join('')}
  <p>Choose one upgrade for ${v.name} to continue.</p>
  <label class="row"><span>Travel after training</span><input type="checkbox" id="after-training" ${s.journey?.between ? 'checked' : ''}></label>
  ${s.index < 5 ? '<p>Visit Reedford on the road to face the watch before your next battle.</p>' : ''}
  ${option('buy', 'Extra potion each battle · 30 gold', 'alt', s.gold < 30 || s.stock >= 4)}
  ${option('files', 'Campaign files', 'alt')}
  <h3>Next · ${battles[s.index + 1].name}</h3><p>${battles[s.index + 1].story}</p>`,
    'Battle ' + (s.index + 1) + ' / 18',
    true,
  )
}
function choose(next) {
  if (!s.units[next]?.hp) return
  id = next
  world.reveal(unit().pos)
  mode = 'auto'
  hud()
}
function cycle() {
  const ready = allies(s).filter((u) => u.ap)
  const list = ready.length ? ready : allies(s)
  choose((list.find((u) => u.id > id) || list[0]).id)
}
async function animate(ev) {
  save()
  $('#picker').hidden = true
  $('#guide').hidden = true
  world.highlight(-1, 'auto', [], undefined, ev.changes)
  await world.effect(ev)
}
function outcome() {
  audio.stopVoice()
  audio.cue(s.phase === 'lost' ? 'loss' : 'win')
}
async function perform(action, pos) {
  const ev = act(s, id, action, pos)
  if (!ev) return
  busy = true
  mode = 'auto'
  await animate(ev)
  busy = false
  if (s.phase === 'won') {
    hud()
    outcome()
    trainee = 0
    return finish()
  }
  if (!unit().ap) cycle()
  else hud()
  if (ev.rolls) hint('d20 · ' + ev.rolls.map((r) => r.roll).join(' / '), 1250)
}
async function enemies() {
  busy = true
  mode = 'auto'
  hud()
  while (s.phase === 'enemy') {
    const ev = enemyStep(s)
    if (ev) await animate(ev)
    hud()
  }
  save()
  busy = false
  choose(allies(s)[0]?.id ?? 0)
  if (s.phase === 'lost' || s.phase === 'won') {
    outcome()
    finish()
  } else hint('Round ' + s.round + ' · Your turn', 1200)
}
function click(pos) {
  if (busy || s.phase !== 'party' || dialog.open) return
  listen()
  const target = occupant(s, pos)
  if (mode !== 'auto' && allowed.includes(pos)) return perform(mode, pos)
  if (target?.ally) {
    audio.cue('click')
    choose(target.id)
    return
  }
  if (pos === undefined) {
    mode = 'auto'
    hud()
    return
  }
  if (!unit().ap) return hint('Select a hero with actions or end your turn.', 2100)
  const action = mode === 'auto' ? (target ? 'attack' : 'move') : mode
  if (targets(s, unit(), action).includes(pos)) return perform(action, pos)
  hint(target ? 'Target out of reach · Move closer' : 'Choose a reachable, unoccupied tile', 1800)
}
function command(key) {
  if (!key || (busy && !title.open)) return
  if (key === 'recalibrate') {
    graphics.choose('Auto', true)
    return graphicsStatus()
  }
  if (key === 'home') return home()
  if (key === 'prologue') {
    dialog.close()
    return title.intro()
  }
  if (key === 'visit') {
    dialog.close()
    return explore()
  }
  if ((key === 'camp' || key.startsWith('camp-')) && !s.reserve)
    return campScreen(s, key, { option, panel, start, save, finish })
  if (key === 'returnRoad' && s.reserve) {
    if (!s.sideId) return start(returnFromPatrol(s))
    return start(returnHome(s)).then(() => command('camp'))
  }
  if (key === 'retreat?' && s.reserve)
    return panel(
      s.sideId ? 'Return to camp?' : 'Retreat to Reedford?',
      `<p>Leave this battle without a reward. The main campaign keeps its progress.</p>${option('returnRoad', 'Retreat', 'primary')}${option('close', 'Stay', 'alt')}`,
    )
  if (key === 'readStory') {
    if (audio.speaking) return audio.stopVoice()
    audio.unlock()
    return audio.narrate(s.index)
  }
  if (key === 'skipGuide') {
    prefs.guide = false
    save()
    guideTurn(true)
    return
  }
  if (key === 'previousTarget') return previewTarget(targetIndex - 1, true)
  if (key === 'nextTarget') return previewTarget(targetIndex + 1, true)
  if (key === 'commit' && allowed.length) return perform(mode, allowed[targetIndex])
  if (key === 'cancelTarget') {
    mode = 'auto'
    return hud()
  }
  if (key.startsWith('hero-')) return choose(+key.slice(-1))
  if (key.startsWith('train-')) {
    trainee = +key.slice(-1)
    return finish()
  }
  if (key.startsWith('learn-')) {
    const next = train(s, trainee, key.slice(6))
    if (next?.journey?.between) {
      const j = next.journey,
        land = geography(j.seed)
      j.z = land.missions[next.index - 1].z + 4
      j.x = land.road(j.z)
      j.active = true
    }
    if (next) start(next)
    return
  }
  if (actions.includes(key)) {
    if (!unit().ap) return hint('No actions left for this hero. Select another portrait.', 2200)
    if (key === 'skill' && unit().cd) return hint('Recharging · ' + unit().cd + ' rounds remaining', 1800)
    if (key === 'guard' && unit().guard) return hint('Already guarding until next round.', 1800)
    if (key === 'potion' && (!s.potions || unit().hp === unit().max))
      return hint(s.potions ? 'Health is full.' : 'No potions left this battle.', 1800)
    const options = targets(s, unit(), key)
    if (!options.length) return hint('No targets in range · Move closer', 1800)
    if (key === 'guard' || key === 'potion') return perform(key, unit().pos)
    mode = key === mode ? 'auto' : key
    hud()
    return
  }
  if (key === 'end') {
    endTurn(s)
    save()
    return enemies()
  }
  if (key === 'close') {
    dialog.close()
    return
  }
  if (key === 'explore') return explore()
  if (key === 'map') return mapPanel()
  if (key === 'rollMap') {
    $('#seed').value = newSeed()
    $('#seed').oninput()
    return
  }
  if (key === 'viewMap') {
    dialog.close()
    world.overhead()
    return
  }
  if (key === 'applyMap') {
    const layout = { index: s.index, seed: +$('#seed').value, kind: +$('#layout').value }
    panel(
      'Restart on this map?',
      `<p>${styles[layout.kind]} · Seed ${layout.seed}</p><p>Lose the current turn, health changes and objective progress. Your upgrades and discoveries stay. ${s.reserve ? 'The main battlefield stays unchanged.' : 'Later battles use this seed.'}</p>
      ${option('confirmMap', 'Restart battle', 'primary')}${option('backMap', 'Cancel', 'alt')}`,
      mission(s).name,
      true,
    )
    $('[data-action=confirmMap]').onclick = () => start(deploy(s, layout.seed, layout.kind))
    $('[data-action=backMap]').onclick = () => mapPanel(layout)
    return
  }
  if (key === 'buy') {
    buy(s)
    save()
    return finish()
  }
  if (key === 'blessing' && s.phase === 'lost') return start(retryWithBlessing(s))
  if (key === 'restart') {
    delete prefs.heardMission
    return start(fresh())
  }
  if (key === 'retry') return start(deploy(s))
  if (key.endsWith('?')) {
    const reset = key === 'restart?'
    return panel(
      reset ? 'New campaign?' : 'Retry battle?',
      `<p>${reset ? 'Your current campaign and upgrades will be erased.' : 'This battle will start over with your current upgrades.'}</p>
    ${option(key.slice(0, -1), 'Confirm', 'primary')}${option(s.phase === 'won' ? 'finish' : 'settings', 'Cancel', 'alt')}`,
      'Veilfall',
      true,
    )
  }
  if (Object.hasOwn(prefs, key)) {
    prefs[key] = !prefs[key]
    if (title.open) {
      savePrefs()
    } else save()
    if (['sound', 'music', 'travelMusic', 'narration', 'ambience', 'effects'].includes(key)) audio.refresh()
    if (title.open) title.refresh()
    else world.settings(prefs)
    if (!title.open && key === 'guide') {
      guideTurn(s.phase === 'party')
      hint(instruction())
    }
    const pos = dialog.scrollTop
    settings()
    dialog.querySelector('[data-action="' + key + '"]')?.focus({ preventScroll: true })
    dialog.scrollTop = pos
    return
  }
  const commands = {
    journal,
    files,
    campaign,
    rules,
    settings,
    finish,
    overhead: world.overhead,
    focus: world.focus,
    resetCam: world.reset,
    history: () => {
      panel('Battle log', '<div class="copy"></div>' + option('journal', 'Journal', 'alt'))
      for (const line of s.log) {
        const p = document.createElement('p')
        p.textContent = line
        $('dialog .copy').append(p)
      }
    },
  }
  commands[key]?.()
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]')
  if (!button || (busy && !title.open)) return
  if (!dialog.open && button.dataset.action !== 'settings') listen()
  if (button.dataset.action !== 'sound') audio.cue('click')
  command(button.dataset.action)
})
document.addEventListener('keydown', (e) => {
  if (busy || dialog.open || $('#files') || e.repeat) return
  if (['KeyG', 'KeyM', 'Space', 'KeyH'].includes(e.code)) listen()
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (e.code === 'KeyG' && !$('#guide').hidden) return command('skipGuide')
  if (e.key === 'Enter' && e.target.matches('button:focus-visible')) return
  if (allowed.length && ['ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) {
    e.preventDefault()
    if (e.key === 'Enter') return command('commit')
    return command(e.key === 'ArrowLeft' ? 'previousTarget' : 'nextTarget')
  }
  if (e.code === 'KeyC' && !s.reserve && s.phase === 'party') return command('camp')
  if (e.code === 'KeyM' && s.phase === 'party') return explore()
  if (e.code === 'Escape') {
    mode = 'auto'
    hud()
  } else if (e.code === 'KeyH') {
    e.preventDefault()
    cycle()
  } else if (e.code === 'Space' && !e.target.matches('button:focus-visible')) {
    e.preventDefault()
    command('end')
  } else if (actions[+e.key - 1]) document.querySelectorAll('.ability')[+e.key - 1]?.click()
})
dialog.addEventListener('change', (e) => {
  if (e.target.id === 'graphics-mode') {
    graphics.choose(e.target.value)
    return graphicsStatus()
  }
  if (e.target.id !== 'after-training') return
  s.journey ??= journeyFor(s)
  s.journey.between = e.target.checked
  save()
})
dialog.oncancel = (e) => {
  if (dialog.dataset.locked === 'true') e.preventDefault()
}
dialog.onclose = () => {
  if (!title.open && !traveling && !dialog.open) world?.pause(false)
}
let leaveTravel,
  traveling = false
async function explore() {
  if (busy || s.reserve || s.phase !== 'party' || dialog.open) return
  busy = true
  traveling = true
  clearTimeout(tipTimer)
  world.pause(true)
  s.journey ??= journeyFor(s)
  const container = $('#roam')
  document.body.classList.remove('ready')
  $('#loading p').textContent = 'Opening the world'
  $('progress').value = 0
  function exit() {
    leaveTravel?.()
    traveling = false
    leaveTravel = undefined
    s.journey.active = false
    save()
    container.hidden = true
    document.body.classList.remove('roaming')
    busy = false
    audio.landscape(mission(s).act)
    world.pause(false)
    hud()
    sharedMap()
  }
  try {
    const { travel } = await import('./travel.js')
    container.hidden = false
    document.body.classList.add('roaming')
    leaveTravel = await travel({
      renderer: world.renderer,
      draw: world.draw,
      prepare: world.prepare,
      graphics,
      container,
      state: s,
      prefs,
      audio,
      files,
      fight: start,
      exit,
      save,
      progress: (n) => ($('progress').value = n),
    })
    s.journey.active = true
    save()
  } catch (error) {
    console.error(error)
    exit()
    hint('The world could not load. Your battle is still available.', 4200)
  } finally {
    document.body.classList.add('ready')
  }
}
async function start(next) {
  busy = true
  if (title.open) {
    title.close()
    world?.pause(false)
  }
  if (leaveTravel) {
    leaveTravel()
    traveling = false
    leaveTravel = undefined
    $('#roam').hidden = true
    document.body.classList.remove('roaming')
    world.pause(false)
  }
  if (dialog.open) dialog.close()
  audio.stopVoice()
  s = next
  audio.landscape(mission(s).act)
  save()
  mode = 'auto'
  id = allies(s)[0]?.id ?? 0
  document.body.classList.remove('ready')
  $('#loading p').textContent = mission(s).name
  $('progress').value = 0
  try {
    world ??= board($('canvas'), $('#labels'), { click, hover, camera, cue: audio.cue }, graphics)
    world.settings(prefs)
    await world.load(s, (n) => ($('progress').value = n))
    if (s.phase === 'enemy') {
      document.body.classList.add('ready')
      return enemies()
    }
    busy = false
    hud()
    document.body.classList.add('ready')
    if (s.phase !== 'party') finish()
    else if (s.journey?.active) await explore()
    else sharedMap()
  } catch (error) {
    console.error(error)
    $('#loading p').textContent = 'The 3D scene could not load. Check WebGL 2 and reload.'
    $('#loading').insertAdjacentHTML(
      'beforeend',
      '<a href="/">Reload game</a> <button id="recover">Campaign files</button>',
    )
    $('#recover').onclick = () => manageCampaign(s, storage, () => location.reload())
  }
}
document.body.classList.toggle('still', !prefs.motion)
const title = titleScreen({
  audio,
  prefs,
  rules,
  settings,
  files,
  music() {
    prefs.music = !prefs.music
    audio.refresh()
    savePrefs()
  },
  mute() {
    prefs.sound = !prefs.sound
    audio.refresh()
    savePrefs()
  },
  play(next) {
    if (!next) {
      trainee = 0
      next = fresh()
      if (saved && !storage.error && !storage.write(next, true)) {
        return panel('Campaign protected', `<p>${storage.error}</p>${option('close', 'Back', 'primary')}`)
      }
      prefs.heardMission = 0
    }
    start(next)
  },
  confirmNew() {
    panel(
      'New campaign?',
      `<p>Starting the first battle will replace your progress at <strong>${mission(s).name}</strong>. You can return to this menu during the introduction to keep playing your current campaign.</p>
    ${option('prologue', 'Watch introduction', 'primary')}
    ${option('files', 'Campaign files', 'alt')} ${option('close', 'Cancel', 'alt')}`,
      'The Hollow Vale',
    )
  },
  credits() {
    panel(
      'Credits',
      `<h3>Veilfall</h3><p>David Balzan</p>
      <h3>Art &amp; sound</h3><p>Base models by Mint · Materials by Poly Haven<br>Illustrations generated with ImageGen<br>Narration and effects by <a href="https://elevenlabs.io/" target="_blank" rel="noopener">ElevenLabs</a></p>
      <p><a href="/scripts/characters/studio.html" target="_blank" rel="noopener">Character studio</a> · <a href="/previews/hero-motion.mp4" target="_blank" rel="noopener">Watch the heroes</a></p>
      ${audio.hasTheme ? '<h3>Main theme</h3><p>Those We Have Forgotten · Suno</p>' : ''}
      ${audio.hasValeTheme ? '<h3>Exploration theme</h3><p>The Hollow Vale · Suno</p>' : ''}
      <h3>Built with</h3><p>Three.js · Lucide · Alegreya · Cinzel</p>
      <a href="/licenses/assets.txt" target="_blank" rel="noopener">Asset credits and licenses</a>
      ${option('close', 'Main menu', 'primary')}`,
      'The Hollow Vale',
    )
  },
})
function home() {
  busy = true
  clearTimeout(tipTimer)
  if (dialog.open) dialog.close()
  world?.pause(true)
  audio.landscape(0)
  title.show(saved)
}
// Shared layout links go directly to their non-destructive preview.
if (location.hash.startsWith('#board=')) start(s)
else home()
