type LmsSession = {
  access_token: string
  refresh_token: string
  expires_at?: number
  user: { id: string; email?: string; user_metadata?: { full_name?: string } }
}

const projectUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
const storageKey = 'adek-lms-session'

export const isLmsConfigured = Boolean(projectUrl && publishableKey)

function headers(token?: string, extra?: Record<string, string>) {
  if (!projectUrl || !publishableKey) throw new Error('The LMS connection is not configured yet. Add the Supabase environment variables to the preview deployment.')
  return {
    apikey: publishableKey,
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  }
}

export function readSession(): LmsSession | null {
  if (typeof window === 'undefined') return null
  try {
    const value = window.localStorage.getItem(storageKey)
    return value ? JSON.parse(value) as LmsSession : null
  } catch {
    return null
  }
}

function normalizedSession(data: Record<string, unknown>): LmsSession {
  const expiresIn = typeof data.expires_in === 'number' ? data.expires_in : 3600
  const expiresAt = typeof data.expires_at === 'number' ? data.expires_at : Math.floor(Date.now() / 1000) + expiresIn
  return { ...(data as unknown as LmsSession), expires_at: expiresAt }
}

function saveSession(session: LmsSession | null) {
  if (typeof window === 'undefined') return
  if (session) window.localStorage.setItem(storageKey, JSON.stringify(session))
  else window.localStorage.removeItem(storageKey)
}

async function authRequest(path: string, body?: unknown) {
  const response = await fetch(`${projectUrl}/auth/v1/${path}`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body ?? {}),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.msg || data.message || data.error_description || data.error || 'Authentication failed.')
  return data
}

export async function signUp(email: string, password: string, fullName: string, phone: string, learningFormat: string) {
  const data = await authRequest('signup', {
    email, password,
    data: { full_name: fullName, phone, learning_format: learningFormat },
  })
  if (data.access_token) saveSession(normalizedSession(data))
  return data as LmsSession
}

export async function signIn(email: string, password: string) {
  const data = await authRequest('token?grant_type=password', { email, password })
  saveSession(normalizedSession(data))
  return normalizedSession(data)
}

export async function signOut() {
  const session = readSession()
  if (session?.access_token && projectUrl && publishableKey) {
    await fetch(`${projectUrl}/auth/v1/logout`, { method: 'POST', headers: headers(session.access_token) })
  }
  saveSession(null)
}

export async function getValidSession(): Promise<LmsSession | null> {
  let session = readSession()
  if (!session) return null
  if (session.expires_at && session.expires_at * 1000 < Date.now() + 60_000) {
    try {
      const data = await authRequest('token?grant_type=refresh_token', { refresh_token: session.refresh_token })
      session = normalizedSession(data)
      saveSession(session)
    } catch {
      saveSession(null)
      return null
    }
  }
  return session
}

export async function currentUser(session: LmsSession) {
  if (!projectUrl) throw new Error('Supabase URL is missing.')
  const response = await fetch(`${projectUrl}/auth/v1/user`, { headers: headers(session.access_token) })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || 'Could not verify your session.')
  return data
}

export async function queryTable<T>(table: string, session: LmsSession, query = 'select=*'): Promise<T> {
  if (!projectUrl) throw new Error('Supabase URL is missing.')
  const response = await fetch(`${projectUrl}/rest/v1/${table}?${query}`, { headers: headers(session.access_token) })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || data.details || 'Could not load LMS data.')
  return data as T
}

export async function insertRow<T>(table: string, session: LmsSession, row: Record<string, unknown>): Promise<T> {
  if (!projectUrl) throw new Error('Supabase URL is missing.')
  const response = await fetch(`${projectUrl}/rest/v1/${table}`, {
    method: 'POST',
    headers: headers(session.access_token, { Prefer: 'return=representation' }),
    body: JSON.stringify(row),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || data.details || 'Could not save this request.')
  return data as T
}

export async function updateRow(table: string, session: LmsSession, id: string, values: Record<string, unknown>) {
  if (!projectUrl) throw new Error('Supabase URL is missing.')
  const response = await fetch(`${projectUrl}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: headers(session.access_token, { Prefer: 'return=minimal' }),
    body: JSON.stringify(values),
  })
  if (!response.ok) {
    const data = await response.json()
    throw new Error(data.message || data.details || 'Could not update this record.')
  }
}
