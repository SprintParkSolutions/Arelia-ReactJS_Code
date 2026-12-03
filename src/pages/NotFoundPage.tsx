import { FiArrowRight } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import './NotFoundPage.css'

export function NotFoundPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <main className="notFoundPage">
      <div className="notFoundPage__inner">
        <p className="notFoundPage__code">404</p>
        <h1>Page not found</h1>
        <p className="notFoundPage__description">
          The page you're looking for may have moved, or the address may be incorrect.
        </p>
        <Link className="notFoundPage__link" to={isAuthenticated ? '/dashboard' : '/'}>
          {isAuthenticated ? 'Return to Client Portal' : 'Return to Home'}
          <FiArrowRight aria-hidden="true" />
        </Link>
      </div>
    </main>
  )
}
