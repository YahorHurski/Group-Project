import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import { CartProvider } from './context/CartContext.jsx'
import AdminPage from './pages/AdminPage.jsx'
import CartPage from './pages/CartPage.jsx'
import CatalogPage from './pages/CatalogPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import OrdersPage from './pages/OrdersPage.jsx'
import ProductDetailsPage from './pages/ProductDetailsPage.jsx'

function AdminRoute() {
    const { user, loading, isAdmin, logout } = useAuth()
    const location = useLocation()

    if (loading) {
        return <p className="p-8 text-slate-500">Loading...</p>
    }

    if (!user) return <Navigate to="/login" state={{ from: location }} replace />

    if (!isAdmin) {
        return (
            <main className="min-h-screen flex flex-col items-center justify-center gap-4 p-4">
                <p role="alert" className="text-slate-800">
                    Access denied: the admin panel is available to administrators only.
                </p>
                <div className="flex items-center gap-3 text-sm">
                    <Link
                        to="/"
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-700"
                    >
                        Back to catalog
                    </Link>
                    <button
                        type="button"
                        onClick={logout}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-100"
                    >
                        Sign out
                    </button>
                </div>
            </main>
        )
    }

    return <AdminPage />
}

function LoginRoute() {
    const { user, isAdmin, loading } = useAuth()
    const location = useLocation()

    if (loading) return <p className="p-8 text-slate-500">Loading...</p>

    if (user) {
        const from = location.state?.from
        const returnTo =
            typeof from?.pathname === 'string' &&
            from.pathname.startsWith('/') &&
            !from.pathname.startsWith('//') &&
            from.pathname !== '/login' &&
            (from.pathname !== '/admin' || isAdmin)
                ? `${from.pathname}${from.search ?? ''}`
                : null

        return <Navigate to={returnTo ?? (isAdmin ? '/admin' : '/')} replace />
    }

    return <LoginPage />
}

export function AppRoutes() {
    return (
        <Routes>
            <Route path="/" element={<CatalogPage />} />
            <Route path="/products/:id" element={<ProductDetailsPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/login" element={<LoginRoute />} />
            <Route path="/admin" element={<AdminRoute />} />
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    )
}

export default function App() {
    return (
        <AuthProvider>
            <CartProvider>
                <BrowserRouter>
                    <AppRoutes />
                </BrowserRouter>
            </CartProvider>
        </AuthProvider>
    )
}