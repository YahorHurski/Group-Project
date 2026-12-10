import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'
import { ordersApi } from '../services/api.js'

const money = (value) => `$${Number(value).toFixed(2)}`

export default function CartPage() {
    const { user, loading: authLoading, logout } = useAuth()
    const { cart, loading, error, reload, updateItem, removeItem } = useCart()
    const [busy, setBusy] = useState(false)
    const navigate = useNavigate()
    const [ordering, setOrdering] = useState(false)
    const [orderError, setOrderError] = useState('')

    // Prices and stock may have changed since the cart was last loaded.
    useEffect(() => {
        if (user) reload()
    }, [user, reload])

    if (authLoading) return <p className="p-8 text-slate-500">Loading...</p>
    if (!user) return <Navigate to="/login" replace />

    async function change(action) {
        setBusy(true)
        await action()
        setBusy(false)
    }

    async function placeOrder() {
        setOrdering(true)
        setOrderError('')
        try {
            const order = await ordersApi.create()
            await reload()
            navigate('/orders', { state: { placedOrderId: order.id } })
        } catch (err) {
            if (err.status === 401) logout()
            else {
                setOrderError(err.message)
                reload()
            }
        } finally {
            setOrdering(false)
        }
    }

    const canOrder = cart.items.length > 0 && cart.items.every((item) => item.quantity <= item.stockQuantity)

    const quantityButton =
        'h-8 w-8 rounded-lg border border-slate-300 hover:bg-slate-100 disabled:opacity-40'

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
                <h1 className="text-2xl font-bold">Your cart</h1>

                {error && (
                    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        {error}{' '}
                        <button type="button" onClick={reload} className="font-medium underline">
                            Reload cart
                        </button>
                    </div>
                )}

                {loading && <p className="text-slate-500">Loading cart...</p>}

                {!loading && !error && cart.items.length === 0 && (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-10 text-center">
                        <p className="text-lg font-semibold">Your cart is empty</p>
                        <Link to="/" className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
                            Browse products
                        </Link>
                    </div>
                )}

                {cart.items.length > 0 && (
                    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
                        <ul className="divide-y divide-slate-100">
                            {cart.items.map((item) => (
                                <li key={item.productId} className="flex flex-wrap items-center justify-between gap-3 p-4">
                                    <div className="min-w-48 flex-1">
                                        <Link to={`/products/${item.productId}`} className="font-semibold hover:text-indigo-600">
                                            {item.productName}
                                        </Link>
                                        <p className="text-sm text-slate-500">{money(item.unitPrice)} each</p>
                                        {item.quantity > item.stockQuantity && (
                                            <p className="text-sm text-amber-700">Only {item.stockQuantity} available now.</p>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            aria-label={`Decrease quantity of ${item.productName}`}
                                            disabled={busy || item.quantity <= 1}
                                            onClick={() =>
                                                change(() =>
                                                    updateItem(item.productId, Math.max(1, Math.min(item.quantity - 1, item.stockQuantity))),
                                                )
                                            }
                                            className={quantityButton}
                                        >
                                            −
                                        </button>
                                        <span className="w-8 text-center">{item.quantity}</span>
                                        <button
                                            type="button"
                                            aria-label={`Increase quantity of ${item.productName}`}
                                            disabled={busy || item.quantity >= item.stockQuantity}
                                            onClick={() => change(() => updateItem(item.productId, item.quantity + 1))}
                                            className={quantityButton}
                                        >
                                            +
                                        </button>
                                    </div>

                                    <span className="w-28 text-right font-semibold">{money(item.lineTotal)}</span>

                                    <button
                                        type="button"
                                        aria-label={`Remove ${item.productName}`}
                                        disabled={busy}
                                        onClick={() => change(() => removeItem(item.productId))}
                                        className="text-sm text-red-600 hover:underline disabled:opacity-40"
                                    >
                                        Remove
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <div className="flex items-center justify-between border-t border-slate-200 p-4">
                            <span className="text-slate-600">Items: {cart.totalQuantity}</span>
                            <span className="text-xl font-bold">Total: {money(cart.totalPrice)}</span>
                        </div>
                        <div className="flex flex-col items-end gap-2 border-t border-slate-200 p-4">
                            {orderError && (
                                <p role="alert" className="text-sm text-red-600">
                                    {orderError}
                                </p>
                            )}
                            <button
                                type="button"
                                onClick={placeOrder}
                                disabled={busy || ordering || !canOrder}
                                className="rounded-lg bg-indigo-600 px-5 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                                {ordering ? 'Placing order...' : 'Place order'}
                            </button>
                        </div>
                    </section>
                )}
            </main>
        </div>
    )
}