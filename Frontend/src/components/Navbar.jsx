import { Link, useLocation } from 'react-router-dom'
import CartLink from './CartLink.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export default function Navbar({ maxWidth = 'max-w-6xl', showBackToCatalog = false }) {
    const { user, isAdmin, logout } = useAuth()
    const location = useLocation()

    return (
        <header className="border-b border-slate-200 bg-white">
            <div className={`mx-auto flex ${maxWidth} flex-wrap items-center justify-between gap-3 px-4 py-4`}>
                <div className="flex items-center gap-4">
                    <Link to="/" className="text-xl font-bold text-indigo-600">
                        Online Store
                    </Link>
                    {showBackToCatalog && (
                        <Link
                            to="/"
                            className="text-sm font-medium text-slate-600 hover:text-indigo-600"
                        >
                            &larr; Back to catalog
                        </Link>
                    )}
                </div>

                <nav className="flex flex-wrap items-center gap-3 text-sm">
                    {isAdmin && (
                        <Link
                            to="/admin"
                            className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-medium text-indigo-700 hover:bg-indigo-100"
                        >
                            Admin panel
                        </Link>
                    )}
                    <CartLink />
                    {user && (
                        <Link
                            to="/orders"
                            className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-100"
                        >
                            My orders
                        </Link>
                    )}
                    {user ? (
                        <>
                            {user.email && <span className="text-slate-600">{user.email}</span>}
                            <button
                                type="button"
                                onClick={logout}
                                className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-100"
                            >
                                Sign out
                            </button>
                        </>
                    ) : (
                        <Link
                            to="/login"
                            state={{ from: location }}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700"
                        >
                            Sign in
                        </Link>
                    )}
                </nav>
            </div>
        </header>
    )
}
