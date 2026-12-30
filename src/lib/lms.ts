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

export async function signUp(email: string, password: string, fullName: string, phone: string, learningFormat: string, learningPath: string) {
  const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/lms` : undefined
  const signupPath = redirectTo ? `signup?redirect_to=${encodeURIComponent(redirectTo)}` : 'signup'
  const data = await authRequest(signupPath, {
    email, password,
    data: { full_name: fullName, phone, learning_format: learningFormat, learning_path: learningPath },
  })
  if (data.access_token) saveSession(normalizedSession(data))
  return data as LmsSession
}

export async function requestPasswordReset(email: string) {
  const redirectTo = typeof window !== 'undefined' ? window.location.origin + '/lms?reset-password=true' : undefined
  const path = redirectTo ? 'recover?redirect_to=' + encodeURIComponent(redirectTo) : 'recover'
  await authRequest(path, { email })
}

export async function updatePasswordFromRecovery(accessToken: string, password: string) {
  if (!projectUrl) throw new Error('Supabase URL is missing.')
  const response = await fetch(projectUrl + '/auth/v1/user', { method: 'PUT', headers: headers(accessToken), body: JSON.stringify({ password }) })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || data.msg || data.error_description || 'Could not update your password.')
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

export async function updateQuizAnswerKey(session: LmsSession, questionId: string, correctOption: number) {
  if (!projectUrl) throw new Error('Supabase URL is missing.')
  const url = projectUrl + '/rest/v1/quiz_answer_keys?question_id=eq.' + encodeURIComponent(questionId)
  const response = await fetch(url, { method: 'PATCH', headers: headers(session.access_token, { Prefer: 'return=minimal' }), body: JSON.stringify({ correct_option: correctOption }) })
  if (!response.ok) { const data = await response.json(); throw new Error(data.message || data.details || 'Could not update the correct answer.') }
}


const storageBucket = 'lms-course-files'

export async function uploadLmsFile(session: LmsSession, file: File, courseId: string, moduleId: string) {
  if (!projectUrl || !publishableKey) throw new Error('Supabase is not configured.')
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
  const path = courseId + '/' + moduleId + '/' + crypto.randomUUID() + '-' + safeName
  const response = await fetch(projectUrl + '/storage/v1/object/' + storageBucket + '/' + path, {
    method: 'POST',
    headers: { apikey: publishableKey, Authorization: 'Bearer ' + session.access_token, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'false' },
    body: file,
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.message || data.error || 'File upload failed.')
  }
  return 'storage://' + path
}

export async function signedLmsFileUrl(session: LmsSession, storedPath: string) {
  if (!projectUrl || !publishableKey) throw new Error('Supabase is not configured.')
  const path = storedPath.replace(/^storage:\/\//, '')
  const response = await fetch(projectUrl + '/storage/v1/object/sign/' + storageBucket + '/' + path, {
    method: 'POST',
    headers: { apikey: publishableKey, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: 3600 }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || data.error || 'Could not open the course file.')
  return projectUrl + '/storage/v1' + data.signedURL
}

export async function deleteLmsFile(session: LmsSession, storedPath: string) {
  if (!projectUrl || !publishableKey || !storedPath.startsWith('storage://')) return
  const path = storedPath.replace(/^storage:\/\//, '')
  const response = await fetch(projectUrl + '/storage/v1/object/' + storageBucket, {
    method: 'DELETE',
    headers: { apikey: publishableKey, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: [path] }),
  })
  if (!response.ok) throw new Error('Could not remove the stored course file.')
}


export async function deleteRow(table: string, session: LmsSession, id: string) {
  if (!projectUrl) throw new Error('Supabase URL is missing.')
  const response = await fetch(projectUrl + '/rest/v1/' + table + '?id=eq.' + encodeURIComponent(id) + '&select=id', {
    method: 'DELETE',
    headers: headers(session.access_token, { Prefer: 'return=representation' }),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.message || data.details || 'Could not delete this record.')
  }
  const deleted = await response.json().catch(() => [])
  if (!Array.isArray(deleted) || deleted.length === 0) {
    throw new Error('No record was deleted. Check that you are signed in with the administrator account and that your admin role is active.')
  }
}


export async function callLmsRpc<T>(functionName: string, session: LmsSession, args: Record<string, unknown>): Promise<T> {
  if (!projectUrl) throw new Error('Supabase URL is missing.')
  const response = await fetch(projectUrl + '/rest/v1/rpc/' + functionName, {
    method: 'POST',
    headers: headers(session.access_token),
    body: JSON.stringify(args),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || data.details || 'The requested LMS action could not be completed.')
  return data as T
}

const tutorCredentialBucket = 'tutor-credentials'
export async function uploadTutorCredential(session: LmsSession, file: File) {
 if (!projectUrl || !publishableKey) throw new Error('Supabase is not configured.')
 const path=session.user.id+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'-')
 const r=await fetch(projectUrl+'/storage/v1/object/'+tutorCredentialBucket+'/'+path,{method:'POST',headers:{apikey:publishableKey,Authorization:'Bearer '+session.access_token,'Content-Type':file.type||'application/octet-stream','x-upsert':'false'},body:file})
 if(!r.ok){const d=await r.json().catch(()=>({}));throw new Error(d.message||d.error||'Credential upload failed.')} return path
}
export async function signedTutorCredentialUrl(session:LmsSession,path:string){
 if(!projectUrl||!publishableKey)throw new Error('Supabase is not configured.')
 const r=await fetch(projectUrl+'/storage/v1/object/sign/'+tutorCredentialBucket+'/'+path,{method:'POST',headers:{apikey:publishableKey,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:3600})})
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.message||d.error||'Could not open credential.')
 return projectUrl+'/storage/v1'+d.signedURL
}


export async function sendTutorApprovalEmail(session: LmsSession, applicationId: string) {
  if (!projectUrl || !publishableKey) throw new Error('Supabase is not configured.')
  const response = await fetch(projectUrl + '/functions/v1/send-tutor-approval-email', {
    method: 'POST',
    headers: headers(session.access_token),
    body: JSON.stringify({ application_id: applicationId }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Could not send the tutor approval email.')
  return data as { success: boolean; message: string; messageId?: string }
}

export async function sendStudentEnrollmentEmail(session: LmsSession, enrollmentId: string, eventType: 'payment_confirmed' | 'account_activated') {
  if (!projectUrl || !publishableKey) throw new Error('Supabase is not configured.')
  const response = await fetch(projectUrl + '/functions/v1/send-student-enrollment-email', {
    method: 'POST',
    headers: headers(session.access_token),
    body: JSON.stringify({ enrollment_id: enrollmentId, event_type: eventType }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Could not send the student notification email.')
  return data as { success: boolean; message?: string; already_sent?: boolean; messageId?: string }
}
