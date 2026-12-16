import { supabase } from './supabase'

// Usernames are lowercase letters, digits, "_" and "-", 2–20 characters.
export const USERNAME_PATTERN = /^[a-z0-9_-]{2,20}$/

/** Lowercases and removes spaces, so what's typed matches what's stored. */
export function normaliseUsername(input: string): string {
  return input.trim().toLowerCase().replace(/\s+/g, '')
}

/** Lowercase a–z / 0–9 only, with accents stripped (e.g. "Zoë" → "zoe"). */
function cleanNamePart(part: string): string {
  return part
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/** Case-insensitive check against existing members. */
export async function isUsernameTaken(username: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('members')
    .select('id')
    .eq('username_lower', username.toLowerCase())
    .limit(1)

  if (error) throw error
  return (data?.length ?? 0) > 0
}

/**
 * Suggests a username from the child's name: the first name ("Lulu Briggs" →
 * "lulu"). If that's taken, first name + last initial ("lulub"), then a
 * number ("lulu2", "lulu3", …). Returns '' until there's a usable name.
 */
export async function suggestUsername(fullName: string): Promise<string> {
  const words = fullName.trim().split(/\s+/).map(cleanNamePart).filter(Boolean)
  if (words.length === 0) return ''

  const first = words[0].slice(0, 16)
  const last = words.length > 1 ? words[words.length - 1] : ''

  const { data, error } = await supabase
    .from('members')
    .select('username_lower')
    .like('username_lower', `${first}%`)
  if (error) throw error
  const taken = new Set((data ?? []).map((row) => row.username_lower as string))

  const candidates = [first]
  if (last) candidates.push(`${first}${last[0]}`)
  for (let n = 2; n < 100; n++) candidates.push(`${first}${n}`)

  return candidates.find((c) => USERNAME_PATTERN.test(c) && !taken.has(c)) ?? ''
}
