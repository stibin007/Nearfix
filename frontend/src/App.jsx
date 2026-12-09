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

function App() {
  const [services, setServices] = useState([])
  const [areas, setAreas] = useState([])
  const [providers, setProviders] = useState([])
  const [selectedService, setSelectedService] = useState('')
  const [selectedArea, setSelectedArea] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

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

  const hasFilters = selectedService || selectedArea

  function clearFilters() {
    setSelectedService('')
    setSelectedArea('')
  }

  return (
    <div className="app">
      <header className="hero">
        <h1>NearFix</h1>
        <p>Find electricians, plumbers and AC technicians in Kerala.</p>
      </header>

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