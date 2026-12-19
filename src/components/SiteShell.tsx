import { useEffect, useState } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { ArrowUpRight, Facebook, Menu, X } from 'lucide-react'
import { academy } from '@/data/academy'
import { getValidSession, queryTable } from '@/lib/lms'

const links = [{ label:'Home', to:'/' },{ label:'About', to:'/about' },{ label:'Online Courses', to:'/online-courses' },{ label:'Onsite Courses', to:'/onsite-courses' },{ label:'Premium One-on-One', to:'/premium-one-on-one' },{ label:'ADEK Marketplace', to:'/marketplace' },{ label:'Blog', to:'/blog' },{ label:'Training', to:'/training' },{ label:'Testimonials', to:'/testimonials' },{ label:'Contact', to:'/contact' },{ label:'Student Portal', to:'/lms' },{ label:'Teach with ADEK', to:'/tutor-apply' }]

export function SiteShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [isTutor, setIsTutor] = useState(false)
  useEffect(() => { let active = true; getValidSession().then(async session => { if (!session) return; try { const roles = await queryTable<{role:string}[]>('user_roles', session, 'select=role&user_id=eq.' + session.user.id + '&limit=1'); if (active) { setIsTutor(roles[0]?.role === 'tutor'); document.body.classList.toggle('adek-tutor-view', roles[0]?.role === 'tutor') } } catch { if (active) document.body.classList.remove('adek-tutor-view') } }); return () => { active = false; document.body.classList.remove('adek-tutor-view') } }, [])
  const location = useLocation({ select: (location) => location.href })
  useEffect(() => {
    const gtag = (window as Window & { gtag?: (...args: any[]) => void }).gtag
    gtag?.('event', 'page_view', { page_path: location, page_location: window.location.href })
    const fbq = (window as Window & { fbq?: (...args: any[]) => void }).fbq
    fbq?.('track', 'PageView')
    if (location.startsWith('/course/')) fbq?.('track', 'ViewContent', { content_category: 'Course', content_name: location.split('/').pop() || 'Course' })
  }, [location])
  function trackWhatsAppClick() {
    const gtag = (window as Window & { gtag?: (...args: any[]) => void }).gtag
    gtag?.('event', 'whatsapp_click', { event_category: 'engagement', event_label: 'ADEK WhatsApp' })
    const fbq = (window as Window & { fbq?: (...args: any[]) => void }).fbq
    fbq?.('track', 'Contact', { content_name: 'ADEK Studio Academy WhatsApp' })
  }
  return <>
    <a className="skip-link" href="#top">Skip to main content</a>
    <header className="site-header"><div className="nav-inner">
      <Link to="/" className="brand" onClick={() => setOpen(false)} aria-label="ADEK Studio Academy home"><img className="brand-logo" src="https://github.com/user-attachments/assets/51af9548-1fe7-43dc-b9d8-cad8c595321c" alt="ADEK Studio Academy logo"/></Link>
      <button className="menu-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
      <nav className={open ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">{links.map(link => <Link key={link.to} to={link.to} onClick={() => setOpen(false)}>{link.label}</Link>)}<Link className="nav-cta" to="/register" onClick={() => setOpen(false)}>Apply now <ArrowUpRight size={16}/></Link></nav>
    </div></header>
    {children}
    <footer className="site-footer"><div className="footer-top">
      <div className="footer-brand"><Link to="/" className="brand"><img className="brand-logo" src="https://github.com/user-attachments/assets/51af9548-1fe7-43dc-b9d8-cad8c595321c" alt="ADEK Studio Academy logo"/></Link><span className="footer-brand-name">ADEK Studio Academy</span><p>Learn. Practice. Become market-ready.</p><a className="footer-whatsapp" href={academy.whatsapp} onClick={trackWhatsAppClick} target="_blank" rel="noreferrer">Chat with the academy ↗</a><a className="footer-social-link" href="https://web.facebook.com/profile.php?id=61591176184952&sk=directory_links" target="_blank" rel="noopener noreferrer" aria-label="ADEK Studio Academy on Facebook"><Facebook size={17} aria-hidden="true"/> <span>@adekstudioacademy</span></a></div>
      <div><h3>Explore</h3><Link to="/about">About the academy</Link><Link to="/online-courses">Online courses</Link><Link to="/onsite-courses">Onsite courses</Link><Link to="/premium-one-on-one">Premium one-on-one training</Link><Link to="/training">Training options</Link><Link to="/marketplace">ADEK Marketplace</Link><Link to="/blog">Blog & insights</Link><Link to="/testimonials">Testimonials</Link><Link to="/register">Registration</Link><Link to="/lms">Student portal</Link></div>
      <div><h3>Get in touch</h3><p>{academy.address}</p><a href={academy.whatsapp} target="_blank" rel="noreferrer">{academy.phone}</a><Link to="/contact">Contact details</Link></div>
    </div><div className="footer-bottom"><span>© {new Date().getFullYear()} ADEK Studio Academy. All rights reserved.</span><Link to="/privacy">Privacy notice</Link><a href="#top">Back to top ↑</a></div></footer>
    <a className="floating-whatsapp" href={academy.whatsapp} onClick={trackWhatsAppClick} target="_blank" rel="noreferrer" aria-label="Chat with ADEK Studio Academy on WhatsApp">WhatsApp ↗</a>
  </>
}