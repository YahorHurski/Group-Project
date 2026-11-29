import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'

/** Header link to the cart with the number of items; hidden for guests. */
export default function CartLink() {
    const { user } = useAuth()
    const { cart } = useCart()
    if (!user) return null

    return (
        <Link
            to="/cart"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
        >
            Cart ({cart.totalQuantity})
        </Link>
    )
}
