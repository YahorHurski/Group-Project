import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'

export default function AddToCartButton({ product }) {
    const { user } = useAuth()
    const { addItem, error } = useCart()
    const location = useLocation()
    const navigate = useNavigate()
    const [status, setStatus] = useState('idle') // idle | adding | added | failed
    const inStock = product.stockQuantity > 0

    async function handleClick() {
        if (!user) {
            navigate('/login', { state: { from: location } })
            return
        }
        setStatus('adding')
        setStatus((await addItem(product.id)) ? 'added' : 'failed')
    }

    return (
        <div className="flex flex-col items-end gap-1">
            <button
                type="button"
                onClick={handleClick}
                disabled={!inStock || status === 'adding'}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
                Add to cart
            </button>
            <span role="status" className="text-xs">
                {status === 'added' && <span className="text-emerald-700">Added to cart</span>}
                {status === 'failed' && <span className="text-red-700">{error}</span>}
            </span>
        </div>
    )
}
