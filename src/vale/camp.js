import { battles } from './campaign.js'
import { depart } from './expeditions.js'
import {
  answer,
  available,
  chapters,
  decide,
  endings,
  entries,
  equip,
  gear,
  inVale,
  inventory,
  known,
  purchase,
  resting,
  result,
  scenes,
  settle,
  talents,
  visible,
} from './story.js'
import './camp.css'

export const campLabel = (s) => {
  const count = entries.filter((n) => available(s, n)).length
  return 'Visit camp' + (count ? ' · ' + count + ' new' : ' · Equipment & stories')
}
const reward = (c) =>
  [c.gold && c.gold + ' gold', c.item && gear[c.item].name, c.talent && talents[c.talent]]
    .filter(Boolean)
    .join(' · ')
const portrait = (node) =>
  node.hero ? '<img class="companion" src="/portraits/' + node.hero + '.png" alt="">' : ''
const list = (items, render) => items.map(render).join('')
const hint =
  'Help all three companions, open the Reedford ferry in World, then explore the crypt and make a promise in camp before leaving Act I.'

export function campScreen(s, action, { option, panel, start, save, finish }) {
  const won = s.phase === 'won'
  const back = option(won ? 'finish' : 'close', won ? 'Back to training' : 'Back to battle', 'alt')
  const link = (key, label, note = '', disabled = false) =>
    option(
      'camp-' + key,
      '<b>' + label + '</b>' + (note ? '<small>' + note + '</small>' : ''),
      'thread',
      disabled,
    )
  const open = (title, body, sub = 'The Hollow Vale', footer = option('camp', 'Return to camp', 'alt')) =>
    panel(
      title,
      '<div class="fireside">' + body + '<div class="camp-foot">' + footer + '</div></div>',
      sub,
      won,
    )
  const [verb, id, param] = action.split('-').slice(1)
  if (verb === 'depart') {
    const next = depart(s, id)
    if (next) return start(next)
  }
  if (verb === 'read' || verb === 'choose') {
    const node = entries.find((n) => n.id === id)
    if (!node || (!result(s, node) && !available(s, node))) return
    if (verb === 'choose' && node.choices && settle(s, node, param)) save()
    const reply = answer(s, node)
    const ready = entries.filter((n) => available(s, n) && n.requires?.includes(id))
    const text = portrait(node) + '<p>' + (node.text ?? node.story) + '</p>'
    if (node.choices)
      return open(
        node.title,
        text +
          (reply
            ? '<div class="response"><b>' +
              reply.label +
              '</b><p>' +
              reply.reply +
              '</p><strong>' +
              reward(reply) +
              '</strong></div>' +
              list(ready, (n) => link('read-' + n.id, n.title ?? n.name, 'New · ' + n.place))
            : '<h3>Choose your answer</h3>' +
              list(node.choices, (c) => link('choose-' + id + '-' + c.id, c.label, reward(c))) +
              '<small>Choices are permanent in this campaign.</small>'),
        node.place + ' · ' + node.speaker,
      )
    return open(
      node.name,
      text +
        '<p>' +
        node.reward +
        ' gold' +
        (node.item ? ' · ' + gear[node.item].name : '') +
        '</p>' +
        (result(s, node)
          ? '<strong>Completed</strong>'
          : link('depart-' + node.id, 'Set out', 'Return to this camp after the battle')),
      node.place + ' · Side quest',
    )
  }
  if (['pack', 'buy', 'wear'].includes(verb)) {
    const hero = Number(verb === 'pack' ? id : param)
    const u = s.units[hero]
    if (!u?.ally) return
    if (verb === 'buy' && purchase(s, id)) save()
    if (verb === 'wear' && equip(s, id, hero)) save()
    const items = inventory(s)
    const tabs =
      '<div class="training">' +
      list(s.units.slice(0, 3), (v) =>
        option(
          'camp-pack-' + v.id,
          '<img alt="" src="/portraits/' + v.type + '.png">' + v.name,
          v === u ? 'selected' : '',
        ),
      ) +
      '</div>'
    const slots = ['Weapon', 'Armor', 'Relic'].map((slot) =>
      items.find((k) => s.camp.worn[k] === hero && gear[k].slot === slot),
    )
    const kit =
      '<p>' +
      slots.map((k, i) => (k ? gear[k].name : ['No weapon', 'No armor', 'No relic'][i])).join(' · ') +
      '</p>'
    const talent = scenes.find((n) => n.hero === u.type && answer(s, n)?.talent)
    const pack = list(items, (key) => {
      const item = gear[key],
        owner = s.units[s.camp.worn[key]]
      return link(
        'wear-' + key + '-' + hero,
        item.name + ' · ' + (owner === u ? 'Unequip' : owner ? 'Take from ' + owner.name : 'Equip'),
        item.slot + ' · ' + item.effect,
        !resting(s),
      )
    })
    const shop = ['Ashwick', 'Dunmere']
      .map((place, i) => {
        if (i && s.wins < 3) return '<p>Dunmere opens after Whispering Stones.</p>'
        return (
          '<h3>' +
          (i ? 'Senn · Dunmere forge' : 'Nessa · Ashwick market') +
          '</h3>' +
          (list(
            Object.keys(gear).filter((k) => gear[k].place === place && !items.includes(k)),
            (key) => {
              const item = gear[key]
              return link(
                'buy-' + key + '-' + hero,
                'Buy ' + item.name + ' · ' + item.price + ' gold',
                item.slot + ' · ' + item.effect,
                !resting(s) || item.price > s.gold,
              )
            },
          ) || '<p>Sold out</p>')
        )
      })
      .join('')
    return open(
      'Outfit the party',
      tabs +
        kit +
        (talent ? '<strong>' + talents[answer(s, talent).talent] + '</strong>' : '') +
        '<h3>Shared pack</h3>' +
        (pack || '<p>Earn equipment on quests or buy it below.</p>') +
        shop,
      'Caravan · ' + s.gold + ' gold',
    )
  }
  if (verb === 'story') {
    const history = list(
      chapters.slice(0, s.wins),
      (text, i) => '<h3>' + battles[i].name + '</h3><p>' + text + '</p>',
    )
    return open(
      'The book of names',
      history +
        list(
          entries.filter((n) => result(s, n)),
          (n) => link('read-' + n.id, n.title ?? n.name, answer(s, n)?.label ?? 'Completed'),
        ),
      'Journal · ' + s.wins + ' chapters',
    )
  }
  if (verb === 'end') {
    if (decide(s, id)) save()
    return finish()
  }
  const pending = entries.filter((n) => available(s, n))
  const places = [...new Set(pending.map((n) => n.place))]
  const routes = list(
    places,
    (place) =>
      '<h3>' +
      place +
      '</h3>' +
      list(
        pending.filter((n) => n.place === place),
        (n) => link('read-' + n.id, n.title ?? n.name, n.speaker ?? 'Quest · ' + n.reward + ' gold'),
      ),
  )
  let note = ''
  if (!resting(s))
    note = 'Visit after victory or before spending your next battle’s first action to trade and take quests.'
  else if (inVale(s)) {
    note = known(s, 'vow')
      ? 'Three hands have signed the pact.'
      : known(s, 'refuse')
        ? 'The contract has burned.'
        : hint
    if (s.index === 5) note += ' Training after the king closes all Vale quests.'
  } else note = 'The Vale lies behind you. The merchants travel with your company.'
  open(
    'By the fire',
    link('pack-0', 'Equipment & trade', s.gold + ' gold') +
      link('story', 'The book of names', 'Decisions & chapters') +
      routes +
      '<p>' +
      note +
      '</p>',
    'Fellowship · ' + s.wins + ' / 18',
    back,
  )
}

export function finale(s, option, panel) {
  const ending = endings.find((e) => e.id === s.camp?.ending)
  const body = ending
    ? '<p>' +
      ending.text +
      '</p>' +
      list(scenes, (n) => (answer(s, n)?.epilogue ? '<p>' + answer(s, n).epilogue + '</p>' : '')) +
      option('restart?', 'New campaign', 'primary')
    : '<p>' +
      chapters[17] +
      '</p><h3>Choose once for this campaign</h3>' +
      list(endings, (e) => {
        const locked = e.id === 'rewrite' && !known(s, 'vow')
        return option(
          'camp-end-' + e.id,
          '<b>' + e.label + '</b><small>' + (locked ? 'Locked · ' + hint : e.cost) + '</small>',
          'thread',
          locked,
        )
      })
  panel(
    ending?.name ?? 'The last question',
    '<div class="fireside">' + body + option('files', 'Campaign files', 'alt') + '</div>',
    '18 battles won · ' + s.gold + ' gold',
    true,
  )
}
