import { styles } from './terrain.js'
import reedford from './encounters/reedford.json' with { type: 'json' }

export function validateEncounter(data) {
  const validText = (text, size) =>
    typeof text === 'string' && text.trim().length && text.length <= size && !/[<>]/.test(text)
  const valid =
    data &&
    typeof data.id === 'string' &&
    /^[a-z][a-z0-9-]{1,39}$/.test(data.id) &&
    validText(data.name, 52) &&
    validText(data.story, 400) &&
    ['clear', 'hold', 'seals', 'hunt'].includes(data.mode) &&
    Array.isArray(data.types) &&
    data.types.length >= 1 &&
    data.types.length <= 5 &&
    data.types.every((t) =>
      ['wolf', 'bone', 'shade', 'troll', 'lich', 'demon', 'dragon', 'golem'].includes(t),
    ) &&
    [0, 1, 2].includes(data.act) &&
    Number.isInteger(data.reward) &&
    data.reward >= 0 &&
    data.reward <= 30 &&
    Number.isInteger(data.terrain) &&
    data.terrain >= 0 &&
    data.terrain < styles.length
  if (!valid)
    throw Error('Invalid encounter. Check the ID, text, objective, roster, act, terrain and gold reward.')
  return data
}
export const patrol = validateEncounter(reedford)
