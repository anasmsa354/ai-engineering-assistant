import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router'
import { AppPage, Shell } from './components/Shell'
import { Landing } from './features/landing/Landing'
import { AppProvider } from './lib/app'
import { STATIC } from './lib/env'

const Dashboard = lazy(() => import('./features/dashboard/Dashboard'))
const Tutor = lazy(() => import('./features/tutor/TutorPage'))
const Checker = lazy(() => import('./features/checker/CheckerPage'))
const Results = lazy(() => import('./features/results/ResultsPage'))
const Demo = lazy(() => import('./features/demo/DemoPage'))
const Account = lazy(() => import('./features/auth/AccountPage'))

/** Used only for the static build, where the address can carry nothing but a plain #name. */
function HashSync() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const name = pathname.split('/')[1] ?? ''
    if (location.hash.slice(1) !== name) history.replaceState(null, '', name ? `#${name}` : '#')
  }, [pathname])
  useEffect(() => {
    const go = () => navigate(`/${location.hash.slice(1)}`)
    addEventListener('hashchange', go)
    return () => removeEventListener('hashchange', go)
  }, [navigate])
  return null
}

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="wrap grid min-h-dvh content-center justify-items-start gap-4">
        <h1 className="text-4xl">This page stopped working</h1>
        <p>Your saved work is still there. Reload the page to continue.</p>
        <button className="btn btn-primary" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    )
  }
}

function NotFound() {
  return (
    <AppPage title="Page not found">
      <div className="wrap grid justify-items-start gap-4 py-24">
        <h1 className="text-4xl">There is no page here</h1>
        <p>The address may be mistyped, or the page has moved.</p>
        <Link className="btn btn-primary" to="/">
          Start a chat
        </Link>
      </div>
    </AppPage>
  )
}

const pages = (
  <Suspense fallback={<div className="min-h-dvh" />}>
    <Routes>
      <Route path="/about" element={<Landing />} />
      <Route element={<Shell />}>
        {/* A new chat and an open chat are the same screen, so an answer keeps loading when the address changes. */}
        <Route path="/" element={<Tutor />} />
        <Route path="/tutor/:id?" element={<Tutor />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/check" element={<Checker />} />
        <Route path="/results/:id" element={<Results />} />
        <Route path="/demo" element={<Demo />} />
        <Route path="/account" element={<Account />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  </Suspense>
)

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        {STATIC ? (
          <MemoryRouter initialEntries={[`/${location.hash.slice(1)}`]}>
            <HashSync />
            {pages}
          </MemoryRouter>
        ) : (
          <BrowserRouter>{pages}</BrowserRouter>
        )}
      </AppProvider>
    </ErrorBoundary>
  )
}
