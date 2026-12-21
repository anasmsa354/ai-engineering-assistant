import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AppPage } from '@/components/Shell'
import { Notice } from '@/components/ui'
import { useApp } from '@/lib/app'
import { accountsEnabled, supabase } from '@/lib/supabase'

export default function AccountPage() {
  const { account, signOut } = useApp()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [sent, setSent] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const credentials = { email: String(form.get('email')).trim(), password: String(form.get('password')) }
    if (!credentials.email || !credentials.password) return setProblem('Enter your email and password.')
    if (mode === 'up' && credentials.password.length < 8) return setProblem('Use a password with at least 8 characters.')
    setBusy(true)
    setProblem('')
    try {
      const { auth } = await supabase()
      const { data, error } = mode === 'in' ? await auth.signInWithPassword(credentials) : await auth.signUp(credentials)
      if (error) {
        setProblem(
          /not confirmed/i.test(error.message)
            ? 'Open the link in the email we sent you, then sign in.'
            : mode === 'in'
              ? 'That email and password don’t match an account.'
              : 'The account could not be created. Check the email address, or sign in if you already have one.',
        )
      } else if (data.session) navigate('/dashboard')
      else setSent(true)
    } catch {
      setProblem('The account service could not be reached. Try again in a moment.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppPage title={account ? 'Account' : 'Sign in'}>
      <div className="wrap max-w-[520px] py-14">
        {!accountsEnabled ? (
          <>
            <h1 className="text-4xl">Accounts are not set up on this site</h1>
            <p className="mb-6 mt-3">You don’t need one. Your history is kept in this browser.</p>
            <Link to="/dashboard" className="btn btn-primary">
              Go to the dashboard
            </Link>
          </>
        ) : account ? (
          <>
            <h1 className="text-4xl">Account</h1>
            <p className="mt-3 [overflow-wrap:anywhere]">Signed in as {account.email}.</p>
            <p className="mb-6 mt-3 text-slate">Signing out removes your drawings from this device. Your conversations and results stay in your account.</p>
            <button className="btn btn-second" onClick={() => signOut().then(() => navigate('/'))}>
              Sign out
            </button>
          </>
        ) : sent ? (
          <Notice title="Check your email">We sent you a link. Open it to finish creating your account.</Notice>
        ) : (
          <form onSubmit={submit} className="grid gap-5" noValidate>
            <h1 className="text-4xl">{mode === 'in' ? 'Sign in' : 'Create an account'}</h1>
            <p className="text-slate">An account keeps your conversations and results when you change device.</p>
            <label className="grid gap-1.5 font-semibold">
              Email
              <input name="email" type="email" autoComplete="email" className="field font-normal" />
            </label>
            <label className="grid gap-1.5 font-semibold">
              Password
              <input name="password" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} className="field font-normal" />
            </label>
            {problem && <Notice tone="bad">{problem}</Notice>}
            <button className="btn btn-primary" disabled={busy}>
              {mode === 'in' ? 'Sign in' : 'Create account'}
            </button>
            <button type="button" className="btn-text justify-self-start" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
              {mode === 'in' ? 'Create an account instead' : 'I already have an account'}
            </button>
          </form>
        )}
      </div>
    </AppPage>
  )
}
