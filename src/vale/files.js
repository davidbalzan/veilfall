import { decode, encode, maxBytes, generator } from './saves.js'
import { mission } from './campaign.js'
import { version as release } from '../../package.json'

function download(text, name) {
  const link = document.createElement('a')
  link.download = name + '.json'
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export function manageCampaign(state, store, replace) {
  const panel = document.createElement('dialog')
  panel.id = 'files'
  panel.setAttribute('aria-labelledby', 'file-heading')
  panel.innerHTML = `
    <button id="leave-files" aria-label="Close">×</button>
    <div class="eyebrow">Veilfall ${release} · Local saves</div>
    <h2 id="file-heading">Campaign files</h2>
    <div class="rule">◆</div>
    <div id="current-file"></div>
    <p id="file-status" role="status"></p>
    <button class="primary" id="export">Export campaign</button>
    <p>Keep this file to resume on another browser or site. Your device settings stay here.</p>
    <input id="load-file" type="file" accept=".json,application/json" hidden>
    <button class="alt" id="import">Import file</button>
    <button class="alt" id="backup">View backup</button>
    <button class="alt" id="original">Download original</button>
    <section id="replacement" hidden>
      <h3>Replace this campaign?</h3>
      <div id="incoming"></div>
      <p>The existing browser save will become your backup. This replaces any older backup.</p>
      <button class="primary" id="confirm-import">Replace and resume</button>
      <button class="alt" id="cancel-import">Cancel</button>
    </section>
    <p id="file-error" role="alert"></p>`
  const el = (id) => panel.querySelector('#' + id)
  const phase = { party: 'Your turn', enemy: 'Enemy turn', won: 'Victory', lost: 'Defeat' }
  const summary = (s) =>
    `${mission(s).name} · Round ${s.round} · ${phase[s.phase]}\n${s.wins} victories · ${s.gold} gold · ${(s.reserve ?? s).journey?.found.length ?? 0} ruins\nBattle seed ${s.seed} · Generator ${generator}${(s.reserve ?? s).journey ? '\nWorld seed ' + (s.reserve ?? s).journey.seed : ''}`
  if (!state) {
    el('file-heading').textContent = 'Load campaign'
    el('current-file').hidden = true
    el('export').hidden = true
    el('export').nextElementSibling.hidden = true
    el('import').className = 'primary'
    el('replacement').querySelector('h3').textContent = 'Resume this campaign?'
    el('replacement').querySelector('p').hidden = store.original === null
    el('confirm-import').textContent = 'Load and resume'
  } else el('current-file').textContent = summary(state)
  el('file-status').textContent =
    store.error ||
    (state
      ? 'Saved on this site in this browser.'
      : 'Choose a Veilfall JSON file to resume your adventure on this device.')
  el('leave-files').onclick = () => panel.close()
  el('export').onclick = () =>
    download(encode(state), 'veilfall-battle-' + (state.index + 1) + '-round-' + state.round)
  el('original').hidden = store.original === null
  el('original').onclick = () => download(store.original, 'veilfall-original')
  const backup = store.backup()
  el('backup').hidden = !backup
  let serial = 0
  function cancel() {
    serial++
    el('replacement').hidden = true
    el('confirm-import').onclick = null
    el('file-error').textContent = ''
  }
  async function preview(file) {
    cancel()
    const ticket = serial
    try {
      if (file.size > maxBytes) throw new Error('Choose a Veilfall file under 4 MB.')
      const text = typeof file === 'string' ? file : await file.text()
      if (ticket !== serial || !panel.open) return
      const next = decode(text)
      el('incoming').textContent = summary(next)
      el('replacement').hidden = false
      el('cancel-import').focus()
      el('confirm-import').onclick = () => {
        if (!store.write(next, true)) {
          el('file-error').textContent = store.error + ' Import cancelled.'
          return
        }
        panel.close()
        replace(next)
      }
    } catch (e) {
      if (ticket === serial) el('file-error').textContent = e.message
    }
  }
  el('backup').onclick = () => preview(backup)
  el('cancel-import').onclick = cancel
  el('import').onclick = () => {
    cancel()
    el('load-file').click()
  }
  el('load-file').onchange = (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (file) preview(file)
  }
  document.body.append(panel)
  panel.onclose = () => panel.remove()
  panel.showModal()
}
