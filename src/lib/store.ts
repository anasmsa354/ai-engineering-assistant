import { newId } from '@/lib/id'
import { openDB, type IDBPDatabase } from 'idb'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Attachment, Conversation, ReviewRecord, StoredFile } from './types'

export type Kind = 'conversations' | 'reviews'
type RecordOf<K extends Kind> = K extends 'conversations' ? Conversation : ReviewRecord

/** Where history is kept: this browser for guests, or the student's own rows in Supabase. */
export interface History {
  list<K extends Kind>(kind: K): Promise<RecordOf<K>[]>
  get<K extends Kind>(kind: K, id: string): Promise<RecordOf<K> | null>
  save<K extends Kind>(kind: K, record: RecordOf<K>): Promise<void>
  remove(kind: Kind, id: string): Promise<void>
}

/* ----------------------------------------------------------- this browser */

type AnyRecord = { id: string }
interface Table {
  all(t: string): Promise<AnyRecord[]>
  get(t: string, id: string): Promise<AnyRecord | undefined>
  put(t: string, v: AnyRecord): Promise<void>
  del(t: string, id: string): Promise<void>
}

/** Private windows can refuse storage. The app then still works, until the tab closes. */
function memoryTable(): Table {
  const data = new Map<string, Map<string, AnyRecord>>()
  const t = (n: string) => data.get(n) ?? data.set(n, new Map()).get(n)!
  return {
    all: async (n) => [...t(n).values()],
    get: async (n, id) => t(n).get(id),
    put: async (n, v) => void t(n).set(v.id, structuredClone(v)),
    del: async (n, id) => void t(n).delete(id),
  }
}

const idbTable = (db: IDBPDatabase): Table => ({
  all: (n) => db.getAll(n),
  get: (n, id) => db.get(n, id),
  put: async (n, v) => void (await db.put(n, v)),
  del: (n, id) => db.delete(n, id),
})

let table: Promise<Table> | null = null
const local = () =>
  (table ??= Promise.resolve()
    .then(() =>
      openDB('ai-engineering-assistant', 1, {
        upgrade(db) {
          for (const n of ['conversations', 'reviews', 'files']) db.createObjectStore(n, { keyPath: 'id' })
        },
      }),
    )
    .then(idbTable)
    .catch(() => memoryTable()))

/** Tells the sidebar that the list changed. */
const HISTORY_EVENT = 'history-changed'
const announce = () => void dispatchEvent(new Event(HISTORY_EVENT))
export const onHistoryChange = (f: () => void) => {
  addEventListener(HISTORY_EVENT, f)
  return () => removeEventListener(HISTORY_EVENT, f)
}

const newestFirst = <T extends { updatedAt: string }>(rows: T[]) => rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

export const guestHistory: History = {
  list: async (kind) => newestFirst((await (await local()).all(kind)) as never[]),
  get: async (kind, id) => ((await (await local()).get(kind, id)) ?? null) as never,
  save: async (kind, record) => {
    await (await local()).put(kind, record)
    announce()
  },
  remove: async (kind, id) => {
    await (await local()).del(kind, id)
    announce()
  },
}

/* --------------------------------------------------------------- Supabase */

/** Text only. Drawings are never uploaded here; row level security limits each student to their own rows. */
export function accountHistory(db: SupabaseClient, userId: string): History {
  const check = <T>(r: { data: T; error: { message: string } | null }) => {
    if (r.error) throw new Error('Your history could not be reached. Check your connection.')
    return r.data
  }
  return {
    list: async (kind) =>
      (check(await db.from(kind).select('data').order('updated_at', { ascending: false }).limit(50)) ?? []).map((r) => r.data as never),
    get: async (kind, id) => (check(await db.from(kind).select('data').eq('id', id).maybeSingle())?.data ?? null) as never,
    save: async (kind, record) => {
      check(await db.from(kind).upsert({ id: record.id, user_id: userId, data: record, updated_at: record.updatedAt }).select('id'))
      announce()
    },
    remove: async (kind, id) => {
      check(await db.from(kind).delete().eq('id', id).select('id'))
      announce()
    },
  }
}

/* ------------------------------------------------- files, always on device */

export const files = {
  async add(blob: Blob, name: string, mediaType: Attachment['mediaType'], owner: string): Promise<Attachment> {
    const id = newId()
    await (await local()).put('files', { id, name, mediaType, blob, owner } as StoredFile)
    return { id, name, mediaType }
  },
  get: async (id: string) => ((await (await local()).get('files', id)) ?? null) as StoredFile | null,
  remove: async (id: string) => (await local()).del('files', id),
  async removeOwnedBy(owner: string) {
    const t = await local()
    for (const f of (await t.all('files')) as StoredFile[]) if (f.owner === owner) await t.del('files', f.id)
  },
}

/** Deletes a record together with the files that belong to it. */
export async function removeWithFiles(history: History, kind: Kind, id: string) {
  const record = await history.get(kind, id)
  if (!record) return
  const attached = 'messages' in record ? record.messages.flatMap((m) => m.attachments) : [record.file]
  await history.remove(kind, id)
  await Promise.all(attached.map((a) => files.remove(a.id)))
}
