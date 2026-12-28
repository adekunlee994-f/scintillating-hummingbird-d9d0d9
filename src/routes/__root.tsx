import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import '../styles.css'
import '../styles.lms.css'
import { AcademyChatbot } from '@/components/AcademyChatbot'

const siteUrl = 'https://academy.adekstudioacademy.workers.dev/'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'ADEK Studio Academy | Practical Digital Skills Training in Lagos' },
      { name: 'description', content: 'Build practical digital and technology skills with ADEK Studio Academy in Ikeja, Lagos, or online. Explore technology, creative, marketing and AI courses.' },
      { name: 'theme-color', content: '#0B2A6F' },
      { property: 'og:title', content: 'ADEK Studio Academy — Build Skills That Create Income' },
      { property: 'og:description', content: 'Practical digital skills training, real projects and guidance for your next step.' },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: siteUrl },
      { property: 'og:image', content: 'https://adekstudioacademysite.netlify.app/Smiling%20Student%20with%20Tech%20Icons.png' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'canonical', href: siteUrl },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Crimson+Text:ital,wght@0,400;0,600;0,700;1,400;1,600&family=Open+Sans:wght@400;500;600;700;800&family=Oswald:wght@400;500;600;700&family=Work+Sans:wght@400;500;600;700;800;900&display=swap' },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  const measurementId = 'G-S1RRXN8K56'
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: 'ADEK Studio Academy',
    slogan: 'Build skills that create income.',
    telephone: '08105935721',
    address: { '@type': 'PostalAddress', streetAddress: 'Tokunbo Ali, Toyin Street', addressLocality: 'Ikeja', addressRegion: 'Lagos State', addressCountry: 'NG' },
    url: siteUrl,
  }
  return <html lang="en"><head><HeadContent /></head><body>
    {measurementId && <><script async src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`} /><script dangerouslySetInnerHTML={{ __html: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} window.gtag = gtag; gtag('js', new Date()); gtag('config', '${measurementId}', { send_page_view: false });` }} /></>}
    <script dangerouslySetInnerHTML={{ __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','1142004768743591');` }} />
    <noscript><img height="1" width="1" style={{display:'none'}} src="https://www.facebook.com/tr?id=1142004768743591&ev=PageView&noscript=1" alt="" /></noscript>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
    {children}<AcademyChatbot /><Scripts />
  </body></html>
}
