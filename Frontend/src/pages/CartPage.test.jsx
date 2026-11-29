import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { CartProvider } from '../context/CartContext.jsx'
import { cartApi } from '../services/api.js'
import CartPage from './CartPage.jsx'

vi.mock('../services/api.js', () => ({
    cartApi: { get: vi.fn(), update: vi.fn(), remove: vi.fn() },
}))

const auth = { user: { id: 1 }, loading: false, logout: vi.fn() }
vi.mock('../context/AuthContext.jsx', () => ({ useAuth: () => auth }))

const cart = (quantity) => ({
    items: [
        { productId: 7, productName: 'Mouse', unitPrice: 25, quantity, stockQuantity: 2, lineTotal: 25 * quantity },
    ],
    totalQuantity: quantity,
    totalPrice: 25 * quantity,
})

it('shows the server total, changes the quantity up to the stock and removes items', async () => {
    cartApi.get.mockResolvedValue(cart(1))
    cartApi.update.mockResolvedValue(cart(2))
    cartApi.remove.mockResolvedValue({ items: [], totalQuantity: 0, totalPrice: 0 })
    render(
        <MemoryRouter>
            <CartProvider>
                <CartPage />
            </CartProvider>
        </MemoryRouter>,
    )

    expect(await screen.findByText('Total: $25.00')).toBeInTheDocument()

    const increase = screen.getByRole('button', { name: 'Increase quantity of Mouse' })
    await userEvent.click(increase)
    expect(cartApi.update).toHaveBeenCalledWith(7, 2)
    expect(await screen.findByText('Total: $50.00')).toBeInTheDocument()
    expect(increase).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Remove Mouse' }))
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument()
})
