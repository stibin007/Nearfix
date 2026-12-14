import { useState, useEffect } from 'react'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';

function initials(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function readToken() {
  try {
    return localStorage.getItem('nearfix_token')
  } catch {
    return null
  }
}

function saveToken(token) {
  try {
    if (token) localStorage.setItem('nearfix_token', token)
    else localStorage.removeItem('nearfix_token')
  } catch {
    // storage unavailable: ignore
  }
}

const EMPTY_FORM = { name: '', email: '', password: '', role: 'customer' }

function App() {
  const [services, setServices] = useState([])
  const [areas, setAreas] = useState([])
  const [providers, setProviders] = useState([])
  const [selectedService, setSelectedService] = useState('')
  const [selectedArea, setSelectedArea] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [user, setUser] = useState(null)
  const [showAuth, setShowAuth] = useState(false)
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(EMPTY_FORM)
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  // Load the dropdown options once, when the page opens
  useEffect(() => {
    async function loadData() {
      try {
        const [servicesRes, areasRes] = await Promise.all([
          fetch(`${API_URL}/services`),
          fetch(`${API_URL}/areas`),
        ])
        if (!servicesRes.ok || !areasRes.ok) throw new Error('Bad response')
        setServices(await servicesRes.json())
        setAreas(await areasRes.json())
      } catch {
        setError('Could not load data. Is the backend running?')
      }
    }
    loadData()
  }, [])

  // Load providers on page open, and again whenever a dropdown changes
  useEffect(() => {
    async function loadProviders() {
      setLoading(true)
      setError('')
      try {
        const params = new URLSearchParams()
        if (selectedService) params.append('service', selectedService)
        if (selectedArea) params.append('area', selectedArea)

        const res = await fetch(`${API_URL}/providers?${params.toString()}`)
        if (!res.ok) throw new Error('Bad response')
        const data = await res.json()
        setProviders(Array.isArray(data) ? data : [])
      } catch {
        setProviders([])
        setError('Could not load providers. Is the backend running?')
      }
      setLoading(false)
    }
    loadProviders()
  }, [selectedService, selectedArea])

  // If a saved login token exists, check it and restore the user
  useEffect(() => {
    const token = readToken()
    if (!token) return
    async function restoreLogin() {
      try {
        const res = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.ok) {
          const data = await res.json()
          setUser(data.user)
        } else if (res.status === 401) {
          saveToken(null)
        }
      } catch {
        // backend asleep: keep the token and try again next visit
      }
    }
    restoreLogin()
  }, [])

  function updateForm(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function openAuth(nextMode) {
    setMode(nextMode)
    setAuthError('')
    setShowAuth(true)
  }

  async function submitAuth(e) {
    e.preventDefault()
    setAuthLoading(true)
    setAuthError('')
    try {
      const body =
        mode === 'register'
          ? form
          : { email: form.email, password: form.password }
      const res = await fetch(`${API_URL}/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        setAuthError(data.error || 'Something went wrong')
      } else {
        saveToken(data.token)
        setUser(data.user)
        setShowAuth(false)
        setForm(EMPTY_FORM)
      }
    } catch {
      setAuthError('Could not reach the server. Wait a minute and try again.')
    }
    setAuthLoading(false)
  }

  function logout() {
    saveToken(null)
    setUser(null)
  }

  const hasFilters = selectedService || selectedArea

  function clearFilters() {
    setSelectedService('')
    setSelectedArea('')
  }

  return (
    <div className="app">
      <header className="hero">
        <div className="auth-bar">
          {user ? (
            <>
              <span className="auth-hello">Hi, {user.name}</span>
              <button className="auth-btn" onClick={logout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <button className="auth-btn" onClick={() => openAuth('login')}>
                Log in
              </button>
              <button
                className="auth-btn solid"
                onClick={() => openAuth('register')}
              >
                Sign up
              </button>
            </>
          )}
        </div>
        <h1>NearFix</h1>
        <p>Find electricians, plumbers and AC technicians in Kerala.</p>
      </header>

      {showAuth && (
        <div className="modal-backdrop" onClick={() => setShowAuth(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{mode === 'login' ? 'Log in' : 'Create your account'}</h2>
            <form onSubmit={submitAuth}>
              {mode === 'register' && (
                <>
                  <label>
                    Name
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => updateForm('name', e.target.value)}
                      required
                      minLength={2}
                      maxLength={100}
                    />
                  </label>
                  <label>
                    I am a
                    <select
                      value={form.role}
                      onChange={(e) => updateForm('role', e.target.value)}
                    >
                      <option value="customer">Customer</option>
                      <option value="provider">Service provider</option>
                    </select>
                  </label>
                </>
              )}
              <label>
                Email
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => updateForm('email', e.target.value)}
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => updateForm('password', e.target.value)}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  maxLength={72}
                />
              </label>
              {mode === 'register' && (
                <p className="hint">At least 8 characters.</p>
              )}
              {authError && <p className="message error">{authError}</p>}
              <button className="submit" type="submit" disabled={authLoading}>
                {authLoading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Log in'
                    : 'Sign up'}
              </button>
            </form>
            <p className="switch">
              {mode === 'login' ? 'New here? ' : 'Already have an account? '}
              <button
                className="link"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login')
                  setAuthError('')
                }}
              >
                {mode === 'login' ? 'Sign up' : 'Log in'}
              </button>
            </p>
          </div>
        </div>
      )}

      <main className="container">
        <div className="filters">
          <select
            aria-label="Filter by service"
            value={selectedService}
            onChange={(e) => setSelectedService(e.target.value)}
          >
            <option value="">All services</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by area"
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
          >
            <option value="">All areas</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.district})
              </option>
            ))}
          </select>

          {hasFilters && (
            <button className="clear" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        {error && <p className="message error">{error}</p>}
        {loading && (
          <p className="message">
            Loading... the free server may take up to a minute to wake up.
          </p>
        )}
        {!loading && !error && providers.length === 0 && (
          <p className="message">No providers found.</p>
        )}
        {!loading && !error && providers.length > 0 && (
          <p className="count">
            {providers.length} provider{providers.length === 1 ? '' : 's'} found
          </p>
        )}

        <div className="grid">
          {providers.map((p) => (
            <article className="card" key={p.id}>
              <div className="card-top">
                <div className="avatar">{initials(p.name)}</div>
                <div>
                  <h3>{p.name}</h3>
                  <p className="meta">
                    <span className={`badge ${p.type === 'company' ? 'company' : ''}`}>
                      {p.type}
                    </span>
                    {p.experience_years} years experience
                  </p>
                </div>
              </div>

              <p className="location">
                {p.area}, {p.district}
              </p>

              <div className="tags">
                {(p.services || []).map((s) => (
                  <span className="tag" key={s.id}>
                    {s.name}
                  </span>
                ))}
              </div>

              <p className="description">{p.description}</p>

              <a className="phone" href={`tel:${p.phone.replace(/\s/g, '')}`}>
                Call {p.phone}
              </a>
            </article>
          ))}
        </div>
      </main>

      <footer className="footer">
        NearFix is a learning project. All providers and phone numbers are sample data.
      </footer>
    </div>
  )
}

export default App