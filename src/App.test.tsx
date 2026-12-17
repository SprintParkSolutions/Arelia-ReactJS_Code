import { afterEach, expect, it, vi } from 'vitest'
import { AUTH_STORAGE_KEYS, clearStoredAuth } from './context/authStorage'
import { renderPage } from './seo/prerender'

vi.mock('./components/videoBackground/VideoBackground', () => ({ VideoBackground: () => null }))

vi.mock('react-dom', async (importOriginal) => ({
  ...await importOriginal<typeof import('react-dom')>(),
  createPortal: () => null,
}))

afterEach(clearStoredAuth)

it.each([
  '/',
  '/contact-us',
  '/services',
  '/about-us',
  '/services/commercial',
  '/services/residential',
  '/services/hospitality',
  '/interior-designers-hyderabad',
  '/privacy-policy',
  '/terms-of-service',
  '/disclaimer',
  '/cookie-policy',
  '/contact-us/?source=direct',
])('shows the portal welcome screen for a signed-in client opening %s', (path) => {
  localStorage.setItem(AUTH_STORAGE_KEYS.data, JSON.stringify({ contactId: 'contact1' }))
  localStorage.setItem(AUTH_STORAGE_KEYS.token, 'contact1')
  localStorage.setItem(AUTH_STORAGE_KEYS.loginAt, String(Date.now()))

  const html = renderPage(path)
  expect(html).toContain('Continue to Client Portal')
  expect(html).toContain('Log Out')
  expect(html).not.toContain('Get In Touch')
})

it.each([
  ['/contact-us', 'Get In Touch'],
  ['/privacy-policy', 'Information We Collect'],
  ['/terms-of-service', 'Website Availability'],
  ['/disclaimer', 'Any reliance you place on such information'],
  ['/cookie-policy', 'Essential Cookies'],
])('shows the public content for signed-out visitors opening %s', (path, content) => {
  const html = renderPage(path)
  expect(html).toContain(content)
  expect(html).not.toContain('Continue to Client Portal')
})

it.each([
  [false, '/unknown-page', 'Return to Home'],
  [true, '/payment/unknown/path', 'Return to Client Portal'],
])('shows a headerless 404 with the footer (signed in: %s, path: %s)', (isSignedIn, path, action) => {
  if (isSignedIn) {
    localStorage.setItem(AUTH_STORAGE_KEYS.data, JSON.stringify({ contactId: 'contact1' }))
    localStorage.setItem(AUTH_STORAGE_KEYS.token, 'contact1')
    localStorage.setItem(AUTH_STORAGE_KEYS.loginAt, String(Date.now()))
  }

  const html = renderPage(path)
  expect(html).toContain('<h1>Page not found</h1>')
  expect(html).toContain(action)
  expect(html).not.toContain('navigationMenu__bar')
  expect(html).toContain('<footer')
})
