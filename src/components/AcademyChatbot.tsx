import { useMemo, useState } from 'react'
import { Bot, MessageCircle, Send, X, ExternalLink } from 'lucide-react'
import { academy, courses, faqs } from '@/data/academy'

type Message = { role: 'bot' | 'user'; text: string; links?: { label: string; href: string }[] }

const welcome: Message = {
  role: 'bot',
  text: "Hello! Welcome to ADEK Studio Academy. I'm the academy's virtual assistant. Ask me about our courses, fees, learning formats, registration or training location."
}

function answerQuestion(raw: string): Message {
  const q = raw.toLowerCase().trim()
  const course = courses.find((item) =>
    item.title.toLowerCase().split(/\s|&/).filter((word) => word.length > 3).some((word) => q.includes(word)) ||
    q.includes(item.slug.replaceAll('-', ' '))
  )

  if (/\b(hello|hi|hey|good morning|good afternoon|good evening)\b/.test(q)) {
    return { role: 'bot', text: 'Hello! Welcome to ADEK Studio Academy. What would you like to know about our courses or training options?' }
  }
  if (/(list|show|what).*(course|program|training)|courses.*(offer|available)|what courses/.test(q)) {\n    const names = courses.map((item) => item.title).join(', ')\n    return { role: 'bot', text: `ADEK Studio Academy currently lists these programs: ${names}. Tell me which one interests you and I can share its duration, current listed fees and course details.`, links: [{ label: 'Explore all courses', href: '/courses' }] }\n  }\n  if (/(location|address|where.*(academy|you)|ikeja|visit)/.test(q)) {
    return { role: 'bot', text: `Our training location is ${academy.address}. You can open directions using the map link below.`, links: [{ label: 'Get directions', href: academy.maps }] }
  }
  if (/(whatsapp|phone|call|contact|speak|human|person|representative)/.test(q)) {
    return { role: 'bot', text: `You can speak directly with the academy team on WhatsApp or call ${academy.phone}. A team member can help with questions that need personal confirmation.`, links: [{ label: 'Chat on WhatsApp', href: academy.whatsapp }, { label: 'Contact page', href: '/contact' }] }
  }
  if (/(register|registration|enrol|enroll|apply|sign.?up|admission)/.test(q)) {
    return { role: 'bot', text: 'You can start an enquiry or registration through our website. If you are unsure which course or learning format to choose, tell me your goal and I can help narrow it down.', links: [{ label: 'Start registration', href: '/register' }, { label: 'Explore courses', href: '/courses' }] }
  }
  if (/(online|onsite|on.?site|physical|classroom|learning format|mode of learning)/.test(q)) {
    return { role: 'bot', text: 'ADEK offers online and onsite learning options. Onsite training takes place in Ikeja, Lagos. Availability depends on the course and cohort, so please confirm the next schedule with the academy.', links: [{ label: 'Online courses', href: '/online-courses' }, { label: 'Onsite courses', href: '/onsite-courses' }, { label: 'Training options', href: '/training' }] }
  }
  if (/(one.?on.?one|private|personal tutor|individual class|premium)/.test(q)) {
    return { role: 'bot', text: 'ADEK offers Premium One-on-One training with private, tutor-led learning. Share the course you are interested in and your learning goals with the academy so the team can confirm availability and current fees.', links: [{ label: 'Premium One-on-One', href: '/premium-one-on-one' }, { label: 'Contact the academy', href: '/contact' }] }
  }
  if (/(fee|price|cost|how much|payment|pay|tuition)/.test(q)) {
    if (course) return { role: 'bot', text: `${course.title}: ${course.price}. Fees and available formats can change, so please confirm the current fee and payment instructions with the academy before making a transfer.`, links: [{ label: 'View course details', href: `/course/${course.slug}` }, { label: 'Ask the academy', href: academy.whatsapp }] }
    return { role: 'bot', text: 'Course fees vary by program and learning format. Tell me the course you are interested in and I can share the fee information currently listed on our website. Please confirm payment instructions directly with the academy before transferring money.', links: [{ label: 'Browse courses', href: '/courses' }, { label: 'Ask about fees on WhatsApp', href: academy.whatsapp }] }
  }
  if (course) {
    return { role: 'bot', text: `${course.title} — ${course.duration}.\n\n${course.summary}\n\nCurrent listed fees: ${course.price}.\n\nSuitable for: ${course.suitableFor}\n\n${course.format}`, links: [{ label: 'View course details', href: `/course/${course.slug}` }, { label: 'Enquire on WhatsApp', href: academy.whatsapp }] }
  }
  if (/(duration|how long|months|weeks|classes|hours|schedule|timetable|when.*start|start date|cohort)/.test(q)) {
    return { role: 'bot', text: 'Many ADEK programs are structured as four months, 32 classes and 128 learning hours. Actual schedules and next cohort dates vary by course. Digital Marketing is structured for twice-weekly classes of four hours each. Contact the academy to confirm the next start date for your chosen course.', links: [{ label: 'Explore courses', href: '/courses' }, { label: 'Confirm schedule', href: academy.whatsapp }] }
  }
  if (/(certificate|certification|certified)/.test(q)) {
    return { role: 'bot', text: 'Certificates are issued after successful completion, subject to the requirements of the selected course. The academy can confirm the specific completion requirements for your program.' }
  }
  if (/(beginner|experience|prerequisite|requirement|need.*know|qualification)/.test(q)) {
    return { role: 'bot', text: 'Many ADEK programs welcome beginners. Some technical courses may benefit from basic computer knowledge. Tell me which course you are considering and I can help you check its suitability.', links: [{ label: 'Browse courses', href: '/courses' }] }
  }
  if (/(job|employment|internship|work|income|salary|career)/.test(q)) {
    return { role: 'bot', text: 'ADEK focuses on practical skills, guided projects and career awareness. Internship opportunities may be available to eligible students, but employment, client work and income are not guaranteed. The academy can explain the current opportunities for your course.' }
  }
  const faq = faqs.find(([question, response]) => {
    const terms = (question + ' ' + response).toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 4)
    return terms.filter((word) => q.includes(word)).length >= 2
  })
  if (faq) return { role: 'bot', text: faq[1] }
  return { role: 'bot', text: "I don't have a verified answer to that yet, and I don't want to give you incorrect information. The ADEK team can help you directly. You can also ask me about a course, fees, class duration, online or onsite training, registration or our Ikeja location.", links: [{ label: 'Chat with the academy', href: academy.whatsapp }, { label: 'Browse courses', href: '/courses' }] }
}

export function AcademyChatbot() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<Message[]>([welcome])
  const [sending, setSending] = useState(false)
  const suggestions = useMemo(() => ['Which courses do you offer?', 'How much is Digital Marketing?', 'Where is the academy located?'], [])

  function send(text = input) {
    const question = text.trim()
    if (!question || sending) return
    setMessages((current) => [...current, { role: 'user', text: question }])
    setInput('')
    setSending(true)
    window.setTimeout(() => {
      setMessages((current) => [...current, answerQuestion(question)])
      setSending(false)
    }, 250)
  }

  return <div className="adek-chatbot">
    {open && <section className="adek-chat-panel" aria-label="ADEK virtual assistant">
      <header className="adek-chat-header">
        <div className="adek-chat-avatar"><Bot size={21}/></div>
        <div><strong>ADEK Assistant</strong><span>Course & admissions support</span></div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close chat"><X size={20}/></button>
      </header>
      <div className="adek-chat-messages" aria-live="polite">
        {messages.map((message, index) => <div className={message.role === 'user' ? 'adek-chat-message user' : 'adek-chat-message bot'} key={index}>
          <p>{message.text}</p>
          {message.links?.map((link) => <a key={link.href + link.label} href={link.href} target={link.href.startsWith('http') ? '_blank' : undefined} rel={link.href.startsWith('http') ? 'noreferrer' : undefined}>{link.label} <ExternalLink size={12}/></a>)}
        </div>)}
        {sending && <div className="adek-chat-message bot"><p>Checking the academy information…</p></div>}
      </div>
      {messages.length === 1 && <div className="adek-chat-suggestions">{suggestions.map((item) => <button key={item} type="button" onClick={() => send(item)}>{item}</button>)}</div>}
      <form className="adek-chat-input" onSubmit={(event) => { event.preventDefault(); send() }}>
        <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask about courses, fees…" aria-label="Type your question"/>
        <button type="submit" disabled={!input.trim() || sending} aria-label="Send message"><Send size={18}/></button>
      </form>
      <p className="adek-chat-note">Answers are based on ADEK's published information. Confirm current fees and schedules with the academy.</p>
    </section>}
    <button className="adek-chat-launcher" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={open ? 'Close ADEK assistant' : 'Chat with ADEK assistant'}>
      {open ? <X size={22}/> : <><MessageCircle size={20}/><span>Ask ADEK</span></>}
    </button>
  </div>
}
