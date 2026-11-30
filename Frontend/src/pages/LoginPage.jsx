import { useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'

export default function LoginPage() {
  const { login, register } = useAuth()
  const [isNew, setIsNew] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await (isNew ? register : login)(email, password)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white rounded-xl shadow p-6 space-y-4">
        <h1 className="text-2xl font-semibold">{isNew ? 'Create account' : 'Sign in'}</h1>

        {error && (
          <p role="alert" className="rounded bg-red-50 text-red-700 px-3 py-2 text-sm">
            {error}
          </p>
        )}

        <label className="block text-sm">
          <span className="text-slate-600">Email</span>
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
          />
        </label>

        <label className="block text-sm">
          <span className="text-slate-600">Password</span>
          <input
            type="password"
            required
            autoComplete={isNew ? 'new-password' : 'current-password'}
            // Same limits as RegisterRequest on the server.
            minLength={isNew ? 8 : undefined}
            maxLength={isNew ? 100 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
          />
          {isNew && <span className="text-xs text-slate-500">At least 8 characters.</span>}
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded bg-indigo-600 text-white py-2 font-medium hover:bg-indigo-700 disabled:opacity-60"
        >
          {submitting ? 'Please wait…' : isNew ? 'Create account' : 'Sign in'}
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={() => {
            setIsNew(!isNew)
            setError('')
          }}
          className="w-full text-sm text-indigo-600 hover:underline"
        >
          {isNew ? 'Already have an account? Sign in' : 'No account? Create one'}
        </button>
      </form>
    </main>
  )
}
