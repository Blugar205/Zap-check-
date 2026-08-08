import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'
import { MobileTabBar } from './components/MobileTabBar'
import { useStore } from './lib/store'
import Landing from './pages/Landing'
import Home from './pages/Home'
import Discover from './pages/Discover'
import ProfilePage from './pages/ProfilePage'
import Reviews from './pages/Reviews'
import Notifications from './pages/Notifications'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])
  return null
}

function AppLayout({ children }: { children: React.ReactNode }) {
  const { currentUser, signIn } = useStore()
  // Entering an app route always puts you in a session. Signing out returns
  // to the marketing site ("/"); coming back in restores the default persona.
  useEffect(() => {
    if (!currentUser) signIn('biz_steelcity')
  }, [currentUser, signIn])

  if (!currentUser) return null
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <div className="flex-1 overflow-x-hidden">{children}</div>
      <Footer />
      {/* Spacer so the fixed mobile tab bar never covers footer content */}
      <div className="h-16 pb-safe lg:hidden" />
      <MobileTabBar />
    </div>
  )
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/home" element={<AppLayout><Home /></AppLayout>} />
        <Route path="/discover" element={<AppLayout><Discover /></AppLayout>} />
        <Route path="/profile/:id" element={<AppLayout><ProfilePage /></AppLayout>} />
        <Route path="/reviews" element={<AppLayout><Reviews /></AppLayout>} />
        <Route path="/notifications" element={<AppLayout><Notifications /></AppLayout>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
