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
const EMPTY_LISTING = {
  name: '',
  type: 'individual',
  phone: '',
  description: '',
  experience_years: '',
  area_id: '',
  service_ids: [],
}

function App() {
  const [services, setServices] = useState([])
  const [areas, setAreas] = useState([])
  const [providers, setProviders] = useState([])
  const [selectedService, setSelectedService] = useState('')
  const [selectedArea, setSelectedArea] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [user, setUser] = useState(null)
  const [showAuth, setShowAuth] = useState(false)
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(EMPTY_FORM)
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  const [showListing, setShowListing] = useState(false)
  const [hasListing, setHasListing] = useState(false)
  const [listingForm, setListingForm] = useState(EMPTY_LISTING)
  const [listingError, setListingError] = useState('')
  const [listingMsg, setListingMsg] = useState('')
  const [listingLoading, setListingLoading] = useState(false)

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

  // Load providers on page open, when a dropdown changes, or after a listing is saved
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
  }, [selectedService, selectedArea, refreshKey])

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
    setShowListing(false)
    setListingForm(EMPTY_LISTING)
    setHasListing(false)
  }

  function updateListing(field, value) {
    setListingForm((prev) => ({ ...prev, [field]: value }))
  }

  function toggleService(id) {
    setListingForm((prev) => {
      const has = prev.service_ids.includes(id)
      if (has) {
        return { ...prev, service_ids: prev.service_ids.filter((s) => s !== id) }
      }
      if (prev.service_ids.length >= 5) return prev
      return { ...prev, service_ids: [...prev.service_ids, id] }
    })
  }

  async function openListing() {
    setListingError('')
    setListingMsg('')
    setListingLoading(true)
    setShowListing(true)
    try {
      const res = await fetch(`${API_URL}/providers/mine`, {
        headers: { Authorization: `Bearer ${readToken()}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not load your listing')
      if (data.listing) {
        const l = data.listing
        setHasListing(true)
        setListingForm({
          name: l.name,
          type: l.type,
          phone: l.phone,
          description: l.description || '',
          experience_years: String(l.experience_years ?? ''),
          area_id: String(l.area_id ?? ''),
          service_ids: (l.services || []).map((s) => s.id),
        })
      } else {
        setHasListing(false)
        setListingForm(EMPTY_LISTING)
      }
    } catch (err) {
      setListingError(err.message)
    }
    setListingLoading(false)
  }

  async function submitListing(e) {
    e.preventDefault()
    setListingLoading(true)
    setListingError('')
    setListingMsg('')
    try {
      const res = await fetch(`${API_URL}/providers${hasListing ? '/mine' : ''}`, {
        method: hasListing ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${readToken()}`,
        },
        body: JSON.stringify(listingForm),
      })
      const data = await res.json()
      if (res.status === 401) {
        logout()
        setAuthError('Your session expired. Please log in again.')
        setMode('login')
        setShowAuth(true)
      } else if (!res.ok) {
        setListingError(data.error || 'Something went wrong')
      } else {
        setListingMsg(
          hasListing
            ? 'Listing updated.'
            : 'Listing created. It now shows on the site.'
        )
        setHasListing(true)
        setRefreshKey((k) => k + 1)
      }
    } catch {
      setListingError('Could not reach the server. Wait a minute and try again.')
    }
    setListingLoading(false)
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
              {user.role === 'provider' && (
                <button className="auth-btn solid" onClick={openListing}>
                  My listing
                </button>
              )}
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

      {showListing && (
        <div className="modal-backdrop" onClick={() => setShowListing(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{hasListing ? 'Edit your listing' : 'Create your listing'}</h2>
            <p className="hint">
              Listings are public. Use a sample phone number while this is a demo.
            </p>
            <form onSubmit={submitListing}>
              <label>
                Name
                <input
                  type="text"
                  value={listingForm.name}
                  onChange={(e) => updateListing('name', e.target.value)}
                  required
                  minLength={2}
                  maxLength={100}
                />
              </label>
              <label>
                Type
                <select
                  value={listingForm.type}
                  onChange={(e) => updateListing('type', e.target.value)}
                >
                  <option value="individual">Individual</option>
                  <option value="company">Company</option>
                </select>
              </label>
              <label>
                Phone
                <input
                  type="tel"
                  value={listingForm.phone}
                  onChange={(e) => updateListing('phone', e.target.value)}
                  required
                  maxLength={20}
                />
              </label>
              <label>
                Years of experience
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={listingForm.experience_years}
                  onChange={(e) => updateListing('experience_years', e.target.value)}
                  required
                />
              </label>
              <label>
                Area
                <select
                  value={listingForm.area_id}
                  onChange={(e) => updateListing('area_id', e.target.value)}
                  required
                >
                  <option value="">Choose an area</option>
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.district})
                    </option>
                  ))}
                </select>
              </label>
              <span className="group-label">Services (choose up to 5)</span>
              <div className="checks">
                {services.map((s) => (
                  <label className="check" key={s.id}>
                    <input
                      type="checkbox"
                      checked={listingForm.service_ids.includes(s.id)}
                      onChange={() => toggleService(s.id)}
                    />
                    {s.name}
                  </label>
                ))}
              </div>
              <label>
                Description
                <textarea
                  value={listingForm.description}
                  onChange={(e) => updateListing('description', e.target.value)}
                  maxLength={500}
                />
              </label>
              {listingError && <p className="message error">{listingError}</p>}
              {listingMsg && <p className="message success">{listingMsg}</p>}
              <button className="submit" type="submit" disabled={listingLoading}>
                {listingLoading
                  ? 'Please wait...'
                  : hasListing
                    ? 'Save changes'
                    : 'Create listing'}
              </button>
            </form>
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