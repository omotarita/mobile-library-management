import { supabase } from './supabase'

// Letters only, minus I and O (they read as 1 and 0 on a small sticker):
// 24 letters ^ 5 = ~8 million possible codes, e.g. "KMTRB".
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const CODE_LENGTH = 5

// Random letters can occasionally spell something unfortunate; skip these.
const BLOCKED = new Set(['BITCH', 'SLUTS', 'WHORE', 'PENIS', 'PUSSY', 'NIGGA', 'DYKES', 'CUNTS'])

function randomCode(): string {
  let code = ''
  while (code.length < CODE_LENGTH) {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 2))
    for (const byte of bytes) {
      // 240 = 24 * 10: discard the top few values so every letter is
      // equally likely (no modulo bias).
      if (byte < 240 && code.length < CODE_LENGTH) code += LETTERS[byte % 24]
    }
  }
  return BLOCKED.has(code) ? randomCode() : code
}

async function isCodeTaken(code: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('books')
    .select('id')
    .ilike('unique_code', code)
    .limit(1)

  if (error) throw error
  return (data?.length ?? 0) > 0
}

/** Generates a unique physical-sticker code for a new book. */
export async function generateUniqueBookCode(): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = randomCode()
    if (!(await isCodeTaken(candidate))) {
      return candidate
    }
  }
  throw new Error('Could not generate a unique book code. Please try again.')
}
