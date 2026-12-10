import { useCallback, useEffect, useState } from 'react'
import StatusBadge from './StatusBadge.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { adminOrdersApi } from '../services/api.js'
import { handleAuthError } from '../utils/authError.js'
import { formatDate, money, NEXT_STATUSES, ORDER_STATUSES } from '../utils/orders.js'

const ACTION_LABELS = {
    Paid: 'Mark as paid',
    Shipped: 'Mark as shipped',
    Delivered: 'Mark as delivered',
    Cancelled: 'Cancel',
}

export default function OrdersAdmin() {
    const { logout } = useAuth()
    const [orders, setOrders] = useState([])
    const [filter, setFilter] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [savingId, setSavingId] = useState(null)

    const load = useCallback(async () => {
        try {
            setOrders(await adminOrdersApi.list(filter))
            setError('')
        } catch (err) {
            handleAuthError(err, logout, setError)
        } finally {
            setLoading(false)
        }
    }, [filter, logout])

    useEffect(() => {
        load()
    }, [load])

    async function changeStatus(order, status) {
        if (status === 'Cancelled' && !window.confirm(`Cancel order #${order.id}? The items will be returned to stock.`)) return
        setSavingId(order.id)
        setError('')
        try {
            await adminOrdersApi.updateStatus(order.id, status)
            await load()
        } catch (err) {
            handleAuthError(err, logout, setError)
        } finally {
            setSavingId(null)
        }
    }

    return (
        <section className="space-y-4">
            <div className="flex flex-wrap items-end gap-2 bg-white rounded-xl shadow p-4">
                <label className="text-sm">
                    <span className="text-slate-600">Status</span>
                    <select
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        className="mt-1 block rounded border border-slate-300 px-3 py-2"
                    >
                        <option value="">All</option>
                        {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>
                                {s}
                            </option>
                        ))}
                    </select>
                </label>
                <button onClick={load} className="rounded border border-slate-300 px-3 py-2 hover:bg-slate-100">
                    Refresh
                </button>
            </div>

            {error && <p className="rounded bg-red-50 text-red-700 p-3 text-sm">{error}</p>}

            {loading ? (
                <p className="text-slate-500">Loading...</p>
            ) : orders.length === 0 ? (
                <p className="text-slate-500">No orders.</p>
            ) : (
                <div className="bg-white rounded-xl shadow overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-slate-50 text-left">
                            <tr>
                                <th className="px-4 py-2">ID</th>
                                <th className="px-4 py-2">Date</th>
                                <th className="px-4 py-2">Customer</th>
                                <th className="px-4 py-2">Items</th>
                                <th className="px-4 py-2 text-right">Total</th>
                                <th className="px-4 py-2">Status</th>
                                <th className="px-4 py-2"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.map((order) => (
                                <tr key={order.id} className="border-t border-slate-100 align-top">
                                    <td className="px-4 py-2">{order.id}</td>
                                    <td className="px-4 py-2 whitespace-nowrap">{formatDate(order.createdAt)}</td>
                                    <td className="px-4 py-2">{order.userEmail}</td>
                                    <td className="px-4 py-2">
                                        {order.items.map((item) => (
                                            <div key={item.productId}>
                                                {item.productName} × {item.quantity}
                                            </div>
                                        ))}
                                    </td>
                                    <td className="px-4 py-2 text-right">{money(order.totalPrice)}</td>
                                    <td className="px-4 py-2">
                                        <StatusBadge status={order.status} />
                                    </td>
                                    <td className="px-4 py-2 text-right whitespace-nowrap space-x-2">
                                        {NEXT_STATUSES[order.status]?.map((status) => (
                                            <button
                                                key={status}
                                                disabled={savingId === order.id}
                                                onClick={() => changeStatus(order, status)}
                                                className={`hover:underline disabled:opacity-50 ${status === 'Cancelled' ? 'text-red-600' : 'text-indigo-600'
                                                    }`}
                                            >
                                                {ACTION_LABELS[status]}
                                            </button>
                                        ))}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}