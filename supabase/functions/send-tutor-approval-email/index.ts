const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" }
const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" }

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: jsonHeaders })

  const supabaseUrl = Deno.env.get("SUPABASE_URL")
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  const brevoApiKey = Deno.env.get("BREVO_API_KEY")
  const senderEmail = Deno.env.get("BREVO_SENDER_EMAIL") || "adekunlee994@gmail.com"
  const senderName = Deno.env.get("BREVO_SENDER_NAME") || "ADEK Studio Academy"

  if (!supabaseUrl || !anonKey || !serviceRoleKey || !brevoApiKey || !senderEmail) {
    return Response.json({ error: "Tutor email service is not fully configured. Contact the academy administrator." }, { status: 503, headers: jsonHeaders })
  }

  const authorization = req.headers.get("Authorization")
  if (!authorization?.startsWith("Bearer ")) {
    return Response.json({ error: "Authentication required." }, { status: 401, headers: jsonHeaders })
  }

  try {
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: authorization },
    })
    if (!userResponse.ok) return Response.json({ error: "Your session is invalid. Please sign in again." }, { status: 401, headers: jsonHeaders })
    const user = await userResponse.json()

    const roleResponse = await fetch(`${supabaseUrl}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(user.id)}&select=role`, {
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
    })
    const roles = roleResponse.ok ? await roleResponse.json() : []
    if (!roles.some((item: { role: string }) => item.role === "admin")) {
      return Response.json({ error: "Only academy administrators can send tutor approval emails." }, { status: 403, headers: jsonHeaders })
    }

    const body = await req.json().catch(() => ({}))
    const applicationId = typeof body.application_id === "string" ? body.application_id : ""
    if (!applicationId) return Response.json({ error: "Application ID is required." }, { status: 400, headers: jsonHeaders })

    const appResponse = await fetch(`${supabaseUrl}/rest/v1/tutor_applications?id=eq.${encodeURIComponent(applicationId)}&select=user_id,full_name,email,status`, {
      headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
    })
    if (!appResponse.ok) throw new Error("Could not load the tutor application.")
    const applications = await appResponse.json()
    const application = applications[0]
    if (!application || application.status !== "approved") {
      return Response.json({ error: "This tutor application has not been approved." }, { status: 409, headers: jsonHeaders })
    }

    const portalUrl = Deno.env.get("TUTOR_PORTAL_URL") || "https://academy.adekstudioacademy.workers.dev/lms"
    const safeName = String(application.full_name || "there").replace(/[<>]/g, "")
    const htmlContent = `
      <div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#24344d;line-height:1.65">
        <div style="background:#123b78;padding:26px 30px;color:#fff;border-radius:12px 12px 0 0">
          <h1 style="margin:0;font-size:24px">ADEK Studio Academy</h1>
          <p style="margin:6px 0 0;color:#dce8ff">Tutor recruitment update</p>
        </div>
        <div style="padding:30px;border:1px solid #e1e7f0;border-top:0;border-radius:0 0 12px 12px">
          <h2 style="color:#123b78;margin-top:0">Congratulations, ${safeName}!</h2>
          <p>We are pleased to let you know that your tutor application with ADEK Studio Academy has been <strong>approved</strong>.</p>
          <p>We look forward to having you share your knowledge and experience with our learners.</p>
          <h3 style="color:#123b78">Your next step: complete your tutor profile</h3>
          <p>Please sign in to your existing academy account and complete your professional biography, qualifications, portfolio and required onboarding acknowledgements. Upload your qualification or certificate, then select <strong>Submit for final clearance</strong>.</p>
          <p><strong>Important:</strong> Your application approval is the first stage. You may begin teaching only after the academy has reviewed and cleared your completed onboarding profile.</p>
          <p style="margin:28px 0"><a href="${portalUrl}" style="background:#1764c0;color:#fff;text-decoration:none;padding:13px 22px;border-radius:8px;display:inline-block;font-weight:bold">Complete my tutor profile</a></p>
          <p>If you have questions, please reply to this email or contact the academy administration.</p>
          <p>Congratulations once again,<br/><strong>ADEK Studio Academy</strong></p>
        </div>
      </div>`

    const mailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": brevoApiKey, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: application.email, name: application.full_name }],
        subject: "Congratulations! Your ADEK Studio Academy tutor application is approved",
        htmlContent,
        textContent: `Congratulations, ${application.full_name}! Your tutor application has been approved. Sign in at ${portalUrl} to complete your tutor profile, upload your qualification and submit your onboarding for final academy clearance. You may begin teaching only after final clearance.`,
      }),
    })
    const mailData = await mailResponse.json().catch(() => ({}))
    if (!mailResponse.ok) {
      console.error("Brevo send failed", mailResponse.status, mailData)
      throw new Error("Brevo could not send the congratulations email. Please check the Brevo API key and sender verification.")
    }

    return Response.json({ success: true, message: "Tutor approval email sent.", messageId: mailData.messageId }, { headers: jsonHeaders })
  } catch (error) {
    console.error("Tutor approval email error", error)
    return Response.json({ error: error instanceof Error ? error.message : "Could not send tutor approval email." }, { status: 500, headers: jsonHeaders })
  }
})
