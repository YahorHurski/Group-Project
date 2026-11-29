import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { cartApi } from '../services/api.js'
import { useAuth } from './AuthContext.jsx'

const CartContext = createContext(null)
const emptyCart = { items: [], totalQuantity: 0, totalPrice: 0 }

export function CartProvider({ children }) {
    const { user, logout } = useAuth()
    // The cart is stored together with its owner, so another account never sees stale data.
    const [state, setState] = useState({ userId: null, cart: emptyCart })
    const [error, setError] = useState('')
    const userId = user?.id ?? null

    // Runs one cart request and stores the cart it returns. Resolves to true on success.
    const run = useCallback(
        async (request) => {
            setError('')
            try {
                const cart = await request()
                setState({ userId, cart })
                return true
            } catch (err) {
                if (err.status === 401) logout() // the token has expired
                else setError(err.message)
                return false
            }
        },
        [userId, logout],
    )

    const reload = useCallback(() => run(cartApi.get), [run])

    useEffect(() => {
        if (userId !== null) reload()
    }, [userId, reload])

    const loaded = userId !== null && state.userId === userId
    const value = useMemo(
        () => ({
            cart: loaded ? state.cart : emptyCart,
            loading: userId !== null && !loaded && !error,
            error,
            reload,
            addItem: (productId) => run(() => cartApi.add(productId, 1)),
            updateItem: (productId, quantity) => run(() => cartApi.update(productId, quantity)),
            removeItem: (productId) => run(() => cartApi.remove(productId)),
        }),
        [loaded, state.cart, userId, error, reload, run],
    )

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
    const context = useContext(CartContext)
    if (!context) throw new Error('useCart must be used inside CartProvider')
    return context
}
