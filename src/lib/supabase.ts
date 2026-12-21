import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Accounts are optional. Without these two values the app runs in guest mode. */
export const accountsEnabled = Boolean(url && key)

let client: Promise<SupabaseClient> | null = null
export const supabase = () => {
  if (!accountsEnabled) throw new Error('Accounts are not set up.')
  return (client ??= import('@supabase/supabase-js').then((m) => m.createClient(url!, key!)))
}

export async function accessToken(): Promise<string | null> {
  if (!accountsEnabled) return null
  const { data } = await (await supabase()).auth.getSession()
  return data.session?.access_token ?? null
}
