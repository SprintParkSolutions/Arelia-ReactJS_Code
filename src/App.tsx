import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { matchPath, Route, Routes, useLocation } from 'react-router-dom'

import './App.css'
import { PageMetadata } from './seo/PageMetadata'

import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { ResumePortal } from './components/auth/ResumePortal'
import { InactivityMonitor } from './components/auth/InactivityMonitor'
import { Loader } from './components/loader/Loader'
import NavigationMenu from './components/navigationMenu/navigationMenu'
import { SocialSidebar } from './components/socialsidebar/SocialSidebar'
import { VideoBackground } from './components/videoBackground/VideoBackground'
import { ToastProvider } from './components/toast/ToastContext'
import { CookieConsent } from './components/cookieConsent/CookieConsent'
import { useAuth } from './context/AuthContext'
import { trackPageView } from './utils/analytics'

import { Footer } from './pages/Footer'
import { NotFoundPage } from './pages/NotFoundPage'
import { HomePage } from './pages/HomePage'
import { AboutPage } from './pages/AboutPage'
import { HyderabadInteriorDesignPage } from './pages/HyderabadInteriorDesignPage'
import ServicesSection from './pages/ServicesSection'
import { ServiceCategoryPage } from './pages/ServiceCategoryPage'
import { serviceCategories, type ServiceCategory } from './pages/serviceCategories'
import { ContactUsPage } from './pages/ContactUsPage'
import { Login as LoginPage } from './pages/Login'
import { DashboardPage } from './pages/DashboardPage'
import { PaymentGatewayPage } from './pages/PaymentGatewayPage'
import { PaymentResultPage } from './pages/PaymentResultPage'
import { PaymentHistoryPage } from './pages/PaymentHistoryPage'
import { PaymentReceiptPage } from './pages/PaymentReceiptPage'
import { LegalPage } from './pages/LegalPage'
import { legalPages } from './pages/legalContent'

// FIX: Added `.then()` to handle the named export for your ConsultationModal
const ConsultationModal = lazy(() =>
  import('./components/consultation/ConsultationModal').then((module) => ({
    default: module.ConsultationModal,
  })),
)

const portalEntryPaths = [
  '/',
  '/contact-us',
  '/services',
  '/about-us',
  '/interior-designers-hyderabad',
  '/privacy-policy',
  '/terms-of-service',
  '/disclaimer',
  '/cookie-policy',
  ...Object.keys(serviceCategories).map((category) => `/services/${category}`),
]

const paymentPaths = {
  history: '/payment/history',
  success: '/payment/success/:paymentTermId',
  failed: '/payment/failed/:paymentTermId',
  receipt: '/payment/receipt/:paymentTermId',
  gateway: '/payment/:paymentTermId',
}

function ScrollToTop() {
  const location = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname])

  return null
}

export default function App({ prerenderStartupLoader = false }: { prerenderStartupLoader?: boolean }) {
  const [isLoading, setIsLoading] = useState(
    () => prerenderStartupLoader || typeof window !== 'undefined',
  )

  const [isConsultationOpen, setIsConsultationOpen] = useState(false)
  const openConsultation = useCallback(() => setIsConsultationOpen(true), [])
  const closeConsultation = useCallback(() => setIsConsultationOpen(false), [])

  const { isAuthenticated } = useAuth()
  const location = useLocation()

  const isPublicPage = portalEntryPaths.some((path) => matchPath(path, location.pathname))
  const showsPortalEntry = isAuthenticated && isPublicPage
  const isHomeLoading = isLoading && location.pathname === '/' && !showsPortalEntry
  const isLoginPage = Boolean(matchPath('/login', location.pathname))
  const isPortalPage = Boolean(
    matchPath('/dashboard', location.pathname) ||
    Object.values(paymentPaths).some((path) => matchPath(path, location.pathname)),
  )
  const isNotFoundPage = !isPublicPage && !isLoginPage && !isPortalPage
  const usesStandaloneLayout = showsPortalEntry || isLoginPage || isPortalPage

  useEffect(() => {
    trackPageView(location.pathname)
  }, [location.pathname])

  const handleLoaderComplete = useCallback(() => {
    setIsLoading(false)
  }, [])

  return (
    <>
      {isLoading ? (
        <Loader
          onComplete={handleLoaderComplete}
          title={isHomeLoading ? 'Loading Arelia Space' : 'Preparing your private client portal'}
        />
      ) : null}

      <ToastProvider>
      <div className={`app-shell${isLoginPage ? ' app-shell--login' : ''}${isHomeLoading ? ' app-shell--booting' : ''}`}>
        <ScrollToTop />
        <PageMetadata />
        <InactivityMonitor />

        {/* FIX: Changed 'videoSrc' to 'src' to match your interface */}
        <VideoBackground
          src="/videos/arelia-global-background-lite.mp4"
          posterSrc="/videos/arelia-global-background-poster.webp"
          deferMs={2500}
        />

        {!usesStandaloneLayout && !isNotFoundPage ? (
          <NavigationMenu
            onOpenConsultation={openConsultation}
          />
        ) : null}

        <div className="app-shell__content">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              className="app-shell__routeStage"
              initial={{
                opacity: 0,
                y: 18,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              exit={{
                opacity: 0,
                y: -12,
                transition: {
                  duration: 0.16,
                  ease: 'easeIn',
                },
              }}
              transition={{
                duration: 0.42,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {showsPortalEntry ? <ResumePortal /> : <Routes location={location}>
                <Route path="*" element={<NotFoundPage isAuthenticated={isAuthenticated} />} />
                <Route
                  path="/"
                  element={
                    <HomePage
                      onOpenConsultation={openConsultation}
                    />
                  }
                />

                <Route
                  path="/about-us"
                  element={
                    <AboutPage
                      onOpenConsultation={openConsultation}
                    />
                  }
                />

                <Route
                  path="/interior-designers-hyderabad"
                  element={
                    <HyderabadInteriorDesignPage
                      onOpenConsultation={openConsultation}
                    />
                  }
                />

                <Route
                  path="/services"
                  element={
                    <ServicesSection
                      onOpenConsultation={openConsultation}
                    />
                  }
                />

                <Route
                  path="/contact-us"
                  element={<ContactUsPage onOpenConsultation={openConsultation} />}
                />

                {(Object.keys(serviceCategories) as ServiceCategory[]).map(category => (
                  <Route key={category} path={`/services/${category}`} element={
                    <ServiceCategoryPage category={category} onOpenConsultation={openConsultation} />
                  } />
                ))}

                <Route path="/privacy-policy" element={<LegalPage content={legalPages.privacy} />} />
                <Route path="/terms-of-service" element={<LegalPage content={legalPages.terms} />} />
                <Route path="/disclaimer" element={<LegalPage content={legalPages.disclaimer} />} />
                <Route path="/cookie-policy" element={<LegalPage content={legalPages.cookies} />} />

                <Route
                  path="/login"
                  element={<LoginPage />}
                />

                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <DashboardPage bootLoading={isLoading} />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path={paymentPaths.history}
                  element={
                    <ProtectedRoute>
                      <PaymentHistoryPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path={paymentPaths.success}
                  element={
                    <ProtectedRoute>
                      <PaymentResultPage status="success" />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path={paymentPaths.failed}
                  element={
                    <ProtectedRoute>
                      <PaymentResultPage status="failed" />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path={paymentPaths.receipt}
                  element={
                    <ProtectedRoute>
                      <PaymentReceiptPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path={paymentPaths.gateway}
                  element={
                    <ProtectedRoute>
                      <PaymentGatewayPage />
                    </ProtectedRoute>
                  }
                />
              </Routes>}
            </motion.div>
          </AnimatePresence>

          {!usesStandaloneLayout ? (
            <Footer />
          ) : null}
        </div>

        {!isAuthenticated && !usesStandaloneLayout && !isNotFoundPage ? (
          <SocialSidebar />
        ) : null}

        {/* FIX: Kept the modal mounted and passed isOpen prop for Framer Motion exit animations */}
        <Suspense fallback={null}>
          <ConsultationModal 
            isOpen={isConsultationOpen} 
            onClose={closeConsultation}
          />
        </Suspense>

        <CookieConsent />
      </div>
      </ToastProvider>
    </>
  )
}
