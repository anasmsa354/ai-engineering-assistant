import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'

/** Runs the real migration on a real Postgres engine, with the parts Supabase normally provides. */
const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
let db: PGlite

const as = async (user: string | null, sql: string) =>
  db.transaction(async (tx) => {
    await tx.exec(`select set_config('request.uid', '${user ?? ''}', true); set local role ${user ? 'authenticated' : 'anon'};`)
    return (await tx.query(sql)).rows
  })

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    insert into auth.users values ('${A}'), ('${B}');
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `)
  await db.exec(readFileSync('supabase/migrations/0001_init.sql', 'utf8'))
  await as(A, `insert into conversations (id, data) values ('${A}', '{"title":"mine"}')`)
  await as(A, `insert into reviews (id, data) values ('${A}', '{}')`)
})

describe('row level security', () => {
  it('lets a student read their own rows', async () => {
    expect(await as(A, 'select * from conversations')).toHaveLength(1)
  })
  it.each(['conversations', 'reviews'])('hides %s from other students', async (t) => {
    expect(await as(B, `select * from ${t}`)).toHaveLength(0)
    expect(await as(B, `delete from ${t} returning id`)).toHaveLength(0)
    expect(await as(B, `update ${t} set data = '{}' returning id`)).toHaveLength(0)
  })
  it('stops a student from writing rows for someone else', async () => {
    await expect(as(B, `insert into reviews (id, user_id, data) values (gen_random_uuid(), '${A}', '{}')`)).rejects.toThrow(/row-level security/)
    await expect(as(A, `update reviews set user_id = '${B}'`)).rejects.toThrow(/row-level security/)
  })
  it('gives visitors who are not signed in nothing', async () => {
    await expect(as(null, 'select * from conversations')).rejects.toThrow(/permission denied/)
  })
})
