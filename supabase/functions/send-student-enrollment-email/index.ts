const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" }
const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" }

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: jsonHeaders })

  const supabaseUrl = Deno.env.get("SUPABASE_URL")
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  const brevoKey = Deno.env.get("BREVO_API_KEY")
  const senderEmail = Deno.env.get("BREVO_SENDER_EMAIL") || "adekunlee994@gmail.com"
  const senderName = Deno.env.get("BREVO_SENDER_NAME") || "ADEK Studio Academy"
  if (!supabaseUrl || !anonKey || !serviceKey || !brevoKey) return Response.json({ error: "Student email service is not fully configured." }, { status: 503, headers: jsonHeaders })

  const authorization = req.headers.get("Authorization")
  if (!authorization?.startsWith("Bearer ")) return Response.json({ error: "Authentication required." }, { status: 401, headers: jsonHeaders })
  const apiHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }

  try {
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: authorization } })
    if (!userResponse.ok) return Response.json({ error: "Your session is invalid. Please sign in again." }, { status: 401, headers: jsonHeaders })
    const user = await userResponse.json()
    const rolesResponse = await fetch(`${supabaseUrl}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(user.id)}&select=role`, { headers: apiHeaders })
    const roles = rolesResponse.ok ? await rolesResponse.json() : []
    if (!roles.some((role: { role: string }) => role.role === "admin")) return Response.json({ error: "Only administrators can send enrolment notifications." }, { status: 403, headers: jsonHeaders })

    const body = await req.json().catch(() => ({}))
    const enrollmentId = typeof body.enrollment_id === "string" ? body.enrollment_id : ""
    const eventType = body.event_type
    if (!enrollmentId || !["payment_confirmed", "account_activated"].includes(eventType)) return Response.json({ error: "A valid enrolment ID and notification event are required." }, { status: 400, headers: jsonHeaders })

    const enrollmentResponse = await fetch(`${supabaseUrl}/rest/v1/enrollments?id=eq.${encodeURIComponent(enrollmentId)}&select=id,student_id,course_id,status,payment_status,learning_path,courses(title)`, { headers: apiHeaders })
    if (!enrollmentResponse.ok) throw new Error("Could not load the enrolment.")
    const enrollmentRows = await enrollmentResponse.json()
    const enrollment = enrollmentRows[0]
    if (!enrollment) return Response.json({ error: "Enrolment not found." }, { status: 404, headers: jsonHeaders })
    if (eventType === "payment_confirmed" && enrollment.payment_status !== "paid") return Response.json({ error: "Payment has not been marked as paid." }, { status: 409, headers: jsonHeaders })
    if (eventType === "account_activated" && enrollment.status !== "active") return Response.json({ error: "The enrolment is not active yet." }, { status: 409, headers: jsonHeaders })

    const existingResponse = await fetch(`${supabaseUrl}/rest/v1/lms_enrollment_email_events?enrollment_id=eq.${encodeURIComponent(enrollmentId)}&event_type=eq.${eventType}&select=id`, { headers: apiHeaders })
    if (existingResponse.ok && (await existingResponse.json()).length) return Response.json({ success: true, already_sent: true }, { headers: jsonHeaders })

    const accountResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(enrollment.student_id)}`, { headers: apiHeaders })
    if (!accountResponse.ok) throw new Error("Could not retrieve the learner's email address.")
    const account = await accountResponse.json()
    if (!account.email) throw new Error("The learner account does not have an email address.")
    const profileResponse = await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(enrollment.student_id)}&select=full_name`, { headers: apiHeaders })
    const profiles = profileResponse.ok ? await profileResponse.json() : []
    const name = String(profiles[0]?.full_name || account.user_metadata?.full_name || "there").replace(/[<>]/g, "")
    const course = String(enrollment.courses?.title || "your selected course").replace(/[<>]/g, "")
    const portalUrl = Deno.env.get("STUDENT_PORTAL_URL") || "https://academy.adekstudioacademy.workers.dev/lms"
    const premium = enrollment.learning_path === "premium_one_on_one"
    const isPayment = eventType === "payment_confirmed"
    const subject = isPayment ? "Payment received — welcome to ADEK Studio Academy" : "Congratulations! Your ADEK Studio Academy account is active"
    const heading = isPayment ? "Congratulations, your payment is confirmed!" : "Welcome to ADEK Studio Academy!"
    const detail = isPayment
      ? `We have confirmed your payment for <strong>${course}</strong>. Your enrolment is now recorded. ${premium ? "Our team will coordinate your dedicated tutor and private session schedule." : "The academy will activate your learning access and share any next steps."}`
      : `Your student account and enrolment for <strong>${course}</strong> are now active. You can sign in to access your learning dashboard and begin your training.`
    const htmlContent = `<div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#24344d;line-height:1.65"><div style="background:#123b78;padding:26px 30px;color:#fff;border-radius:12px 12px 0 0"><h1 style="margin:0;font-size:24px">ADEK Studio Academy</h1><p style="margin:6px 0 0;color:#dce8ff">Student learning portal</p></div><div style="padding:30px;border:1px solid #e1e7f0;border-top:0;border-radius:0 0 12px 12px"><h2 style="color:#123b78;margin-top:0">${heading}</h2><p>Dear ${name},</p><p>${detail}</p><p>We are delighted to have you learning with us. We look forward to supporting your growth and progress.</p><p style="margin:28px 0"><a href="${portalUrl}" style="background:#1764c0;color:#fff;text-decoration:none;padding:13px 22px;border-radius:8px;display:inline-block;font-weight:bold">Open my student portal</a></p><p>If you need assistance, simply reply to this email or contact the academy.</p><p>Warm regards,<br/><strong>ADEK Studio Academy</strong></p></div></div>`
    const mailResponse = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": brevoKey, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ sender: { name: senderName, email: senderEmail }, to: [{ email: account.email, name }], subject, htmlContent, textContent: `${heading} Dear ${name}, ${isPayment ? "Your payment" : "Your student account"} for ${course} ${isPayment ? "has been confirmed" : "is now active"}. Sign in at ${portalUrl}. ADEK Studio Academy.` }) })
    const mailData = await mailResponse.json().catch(() => ({}))
    if (!mailResponse.ok) {
      console.error("Brevo student email failed", mailResponse.status, mailData)
      throw new Error("Brevo could not send the student notification. Check the API key and verified sender.")
    }

    const logResponse = await fetch(`${supabaseUrl}/rest/v1/lms_enrollment_email_events`, { method: "POST", headers: { ...apiHeaders, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ enrollment_id: enrollmentId, event_type: eventType }) })
    if (!logResponse.ok && logResponse.status !== 409) console.error("Could not log student email event", await logResponse.text())
    return Response.json({ success: true, message: "Student notification email sent.", messageId: mailData.messageId }, { headers: jsonHeaders })
  } catch (error) {
    console.error("Student enrolment email error", error)
    return Response.json({ error: error instanceof Error ? error.message : "Could not send the student notification." }, { status: 500, headers: jsonHeaders })
  }
})
