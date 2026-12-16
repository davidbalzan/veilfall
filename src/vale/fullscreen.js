import { icon } from '../icons.js'

const root = document.documentElement
const active = () => !!(document.fullscreenElement || document.webkitFullscreenElement)
const standalone = () =>
  navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches

function label(setting) {
  return setting ? (active() ? 'On' : 'Off') : icon(active() ? 'Minimize' : 'Maximize')
}

// The HUD and settings are rebuilt during play, so read the browser state on
// creation as well as on fullscreenchange (including native Back and Escape).
export function fullscreenButton(style = '') {
  const setting = style === 'alt'
  const action = active() ? 'Exit fullscreen' : 'Enter fullscreen'
  return `<button type="button" class="${style}" data-fullscreen aria-keyshortcuts="F"
    title="${action} (F)" aria-label="${setting ? 'Fullscreen' : action}"
    ${setting ? `aria-pressed="${active()}"` : ''}>${label(setting)}</button>`
}

function sync() {
  const action = active() ? 'Exit fullscreen' : 'Enter fullscreen'
  for (const button of document.querySelectorAll('[data-fullscreen]')) {
    const setting = button.hasAttribute('aria-pressed')
    button.innerHTML = label(setting)
    button.title = action + ' (F)'
    if (setting) button.setAttribute('aria-pressed', String(active()))
    else button.setAttribute('aria-label', action)
  }
}

function help() {
  if (document.querySelector('#display-help')) return
  const dialog = document.createElement('dialog')
  dialog.id = 'display-help'
  dialog.setAttribute('aria-labelledby', 'display-heading')
  const message = active()
    ? 'Use the browser’s exit control or press Escape to leave fullscreen.'
    : standalone()
      ? 'Veilfall is running from your Home Screen. Your device controls the remaining system bars.'
      : `This browser didn’t allow fullscreen. On a phone, open Veilfall directly in your browser and look for <strong>Add to Home Screen</strong> in the Share or browser menu. Launch it from the new icon for more screen space.
      <br><br>If you already have a campaign, export it from Campaign files first. The Home Screen app may use separate storage.`
  dialog.innerHTML = `<div class="eyebrow">Veilfall</div><h2 id="display-heading">Fullscreen</h2>
    <div class="rule">◆</div><p>${message}</p><button class="primary" autofocus>Done</button>`
  dialog.onclose = () => dialog.remove()
  dialog.querySelector('button').onclick = () => dialog.close()
  dialog.onkeydown = (event) => event.stopPropagation()
  document.body.append(dialog)
  dialog.showModal()
}

async function toggle() {
  if (document.querySelector('#display-help')) return
  try {
    if (active()) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    } else if (document.fullscreenEnabled !== false && root.requestFullscreen) {
      await root.requestFullscreen({ navigationUI: 'hide' })
    } else if (document.webkitFullscreenEnabled !== false && root.webkitRequestFullscreen) {
      await root.webkitRequestFullscreen()
    } else {
      help()
    }
  } catch {
    help()
  }
}

export function setupFullscreen() {
  for (const event of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(event, sync)
  for (const event of ['fullscreenerror', 'webkitfullscreenerror']) document.addEventListener(event, help)
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-fullscreen]')) toggle()
  })
  document.addEventListener('keydown', (event) => {
    // Some browsers deliver Escape to the game. Don't also exit World or skip the intro.
    if (event.key === 'Escape' && active() && !document.querySelector('dialog[open]')) {
      event.stopImmediatePropagation()
      event.preventDefault()
      if (!event.repeat) toggle()
      return
    }
    if (
      event.repeat ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.target.isContentEditable ||
      event.target.matches?.('input, textarea, select')
    )
      return
    if (event.key.toLowerCase() === 'f') {
      event.preventDefault()
      toggle()
    }
  })
}
