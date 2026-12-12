#!/usr/bin/env node
/**
 * Rebuilds a pack of GO's built-in custom characters
 * (`libs/gi/consts/src/builtinCustom/<pack>.json`) from a gi.nanoka.cc
 * character JSON and its preset in `buffs/<id>.json`.
 *
 * Usage:
 *   node tools/custom-characters/build-builtin.mjs <pack> <character.json> [weapon.json]
 *
 * e.g. `node tools/custom-characters/build-builtin.mjs anastasya-silverdawn 10000149.json`.
 * The character replaces the pack's character. Without a weapon JSON the pack's
 * weapon is kept, with its buffs taken again from its preset.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { convertNanokaCharacter, convertNanokaWeapon } from './nanoka-to-go.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))
const preset = (id) => {
  const file = join(here, 'buffs', `${id}.json`)
  return existsSync(file) ? readJson(file) : {}
}
const idOf = (file) => Number(file.match(/(\d{5,8})[^\\/]*\.json$/)?.[1])

const [packName, charFile, weaponFile] = process.argv.slice(2)
if (!packName || !charFile) {
  console.error(
    'Usage: node build-builtin.mjs <pack> <character.json> [weapon.json]'
  )
  process.exit(1)
}
const packFile = join(
  here,
  '../../libs/gi/consts/src/builtinCustom',
  `${packName}.json`
)
const pack = readJson(packFile)

const charId = idOf(charFile)
const char = convertNanokaCharacter(readJson(charFile), charId, preset(charId))
pack.characters = [char]

let weapon = pack.weapons[0]
if (weaponFile)
  weapon = convertNanokaWeapon(readJson(weaponFile), idOf(weaponFile))
const weaponBuffs = preset(weapon.sourceId).buffs
if (weaponBuffs)
  weapon.buffs = weaponBuffs.map(({ param, ...b }) =>
    param === undefined
      ? b
      : { ...b, values: weapon.passiveParams.map((p) => p?.[param] ?? 0) }
  )
pack.weapons = [weapon]
pack.exportedAt = new Date().toISOString()

writeFileSync(packFile, `${JSON.stringify(pack, null, 2)}\n`)
console.error(
  `Wrote ${char.name} and ${weapon.name} to ${packFile} (${char.buffs?.length ?? 0} buffs, ${char.glossary?.length ?? 0} glossary terms)`
)
