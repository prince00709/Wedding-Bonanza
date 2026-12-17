import { useEffect } from 'react'

const BRAND = 'Wedding Bonanza'
const DEFAULT_DESCRIPTION = 'Luxury digital wedding invitations with cinematic 3D openings, RSVPs and one link to share on WhatsApp and Messenger.'

function setMeta(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/** Title, description, canonical and social tags for the current page. */
export function usePageMeta(title?: string, description = DEFAULT_DESCRIPTION, options?: { noindex?: boolean; image?: string }) {
  const noindex = options?.noindex ?? false
  const image = options?.image
  useEffect(() => {
    const full = title ? `${title} · ${BRAND}` : `${BRAND} · Cinematic wedding invitations`
    document.title = full
    setMeta('meta[name="description"]', 'name', 'description', description)
    setMeta('meta[property="og:title"]', 'property', 'og:title', full)
    setMeta('meta[property="og:description"]', 'property', 'og:description', description)
    setMeta('meta[property="og:type"]', 'property', 'og:type', 'website')
    setMeta('meta[property="og:url"]', 'property', 'og:url', window.location.origin + window.location.pathname)
    const img = image || '/invitation/royal/Dreamy-Pink-Palace-Lake-Terrace.webp'
    setMeta('meta[property="og:image"]', 'property', 'og:image', /^https?:\/\//.test(img) ? img : window.location.origin + img)
    setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image')
    setMeta('meta[name="robots"]', 'name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow')

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }
    canonical.href = window.location.origin + window.location.pathname
  }, [title, description, noindex, image])
}
