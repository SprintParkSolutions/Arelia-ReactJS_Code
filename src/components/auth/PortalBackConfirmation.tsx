import { useEffect } from 'react'
import { matchPath, useBlocker, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { PortalLogoutDialog } from './PortalLogoutDialog'

function isPortalPath(pathname: string) {
  return Boolean(matchPath('/dashboard', pathname) || matchPath('/payment/*', pathname))
}

export function PortalBackConfirmation() {
  const { isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const blocker = useBlocker(({ currentLocation, nextLocation, historyAction }) =>
    isAuthenticated &&
    historyAction === 'POP' &&
    isPortalPath(currentLocation.pathname) &&
    (currentLocation.state?.portalEntryKey === nextLocation.key || !isPortalPath(nextLocation.pathname)),
  )
  useEffect(() => {
    // The browser cannot send an in-app Back event from the first router entry.
    if (!isAuthenticated || !isPortalPath(location.pathname) || window.history.state?.idx !== 0) return

    const { pathname, search, hash, state, key } = location
    void navigate({ pathname, search, hash }, { state: { ...state, portalEntryKey: key } })
  }, [isAuthenticated, location, navigate])

  if (!isAuthenticated || blocker.state !== 'blocked') return null

  const stayLoggedIn = blocker.reset
  const confirmLogout = () => {
    blocker.reset()
    logout()
    navigate('/login', { replace: true })
  }

  return <PortalLogoutDialog onCancel={stayLoggedIn} onConfirm={confirmLogout} />
}
