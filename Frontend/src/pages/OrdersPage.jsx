import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import StatusBadge from '../components/StatusBadge.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { ordersApi } from '../services/api.js'
import { formatDate, money } from '../utils/orders.js'

export default function OrdersPage() {
    const { user, loading: authLoading, logout } = useAuth()
    const location = useLocation()
    const placedOrderId = location.state?.placedOrderId
    const [orders, setOrders] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const load = useCallback(async () => {
        setError('')
        try {
            setOrders(await ordersApi.mine())
        } catch (err) {
            if (err.status === 401) logout()
            else setError(err.message)
        } finally {
            setLoading(false)
        }
    }, [logout])

    useEffect(() => {
        if (user) load()
    }, [user, load])

    if (authLoading) return <p className="p-8 text-slate-500">Loading...</p>
    if (!user) return <Navigate to="/login" replace />

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
                    <Link to="/" className="text-xl font-bold text-indigo-600">
                        Online Store
                    </Link>
                    <Link to="/" className="text-sm font-medium text-slate-600 hover:text-indigo-600">
                        &larr; Back to catalog
                    </Link>
                </div>
            </header>

            <main className="mx-auto max-w-4xl space-y-4 px-4 py-6">
                <h1 className="text-2xl font-bold">My orders</h1>

                {placedOrderId && (
                    <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                        Thank you! Your order #{placedOrderId} has been placed.
                    </div>
                )}

                {error && (
                    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        {error}{' '}
                        <button type="button" onClick={load} className="font-medium underline">
                            Try again
                        </button>
                    </div>
                )}

                {loading && <p className="text-slate-500">Loading orders...</p>}

                {!loading && !error && orders.length === 0 && (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-10 text-center">
                        <p className="text-lg font-semibold">You have no orders yet</p>
                        <Link to="/" className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                            Browse products
                        </Link>
                    </div>
                )}

                {orders.map((order) => (
                    <section key={order.id} className="rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
                            <div>
                                <p className="font-semibold">Order #{order.id}</p>
                                <p className="text-sm text-slate-500">{formatDate(order.createdAt)}</p>
                            </div>
                            <StatusBadge status={order.status} />
                        </div>
                        <ul className="divide-y divide-slate-100">
                            {order.items.map((item) => (
                                <li key={item.productId} className="flex justify-between gap-3 px-4 py-2 text-sm">
                                    <span>
                                        {item.productName} × {item.quantity}
                                    </span>
                                    <span>{money(item.lineTotal)}</span>
                                </li>
                            ))}
                        </ul>
                        <div className="border-t border-slate-200 p-4 text-right font-bold">Total: {money(order.totalPrice)}</div>
                    </section>
                ))}
            </main>
        </div>
    )
}