import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from './App.jsx'
import {
    ApiError,
    adminOrdersApi,
    adminUsersApi,
    categoriesApi,
    ordersApi,
    productsApi,
} from './services/api.js'

const authState = {
    user: null,
    isAdmin: false,
    loading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
}

vi.mock('./context/AuthContext.jsx', () => ({
    AuthProvider: ({ children }) => children,
    useAuth: () => authState,
}))

vi.mock('./context/CartContext.jsx', () => ({
    CartProvider: ({ children }) => children,
    useCart: () => ({
        cart: { items: [], totalQuantity: 0, totalPrice: 0 },
        loading: false,
        error: '',
        reload: vi.fn(),
        addItem: vi.fn(),
        updateItem: vi.fn(),
        removeItem: vi.fn(),
    }),
}))

vi.mock('./services/api.js', async (importOriginal) => {
    const actual = await importOriginal()
    return {
        ...actual,
        productsApi: { list: vi.fn(), getById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
        categoriesApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
        ordersApi: { mine: vi.fn(), create: vi.fn() },
        adminOrdersApi: { list: vi.fn(), updateStatus: vi.fn() },
        adminUsersApi: { list: vi.fn() },
    }
})

function setAuth({ user = null, loading = false } = {}) {
    authState.user = user
    authState.isAdmin = user?.role === 'Admin'
    authState.loading = loading
    authState.logout = vi.fn()
}

function renderAt(initialEntry) {
    return render(
        <MemoryRouter initialEntries={[initialEntry]}>
            <AppRoutes />
        </MemoryRouter>,
    )
}

beforeEach(() => {
    setAuth()
    productsApi.list.mockResolvedValue([])
    categoriesApi.list.mockResolvedValue([])
    ordersApi.mine.mockResolvedValue([])
    adminOrdersApi.list.mockResolvedValue([])
    adminUsersApi.list.mockResolvedValue([
        { id: 1, email: 'admin@shop.com', role: 'Admin' },
        { id: 2, email: 'alice@shop.com', role: 'User' },
    ])
})

describe('Role-based route guards (AdminRoute & LoginRoute)', () => {
    it('redirects guests from /admin to the sign-in page', () => {
        renderAt('/admin')

        expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    })

    it('blocks standard User from /admin with Access Denied and a catalog link', async () => {
        setAuth({ user: { id: 2, email: 'alice@shop.com', role: 'User' } })

        renderAt('/admin')

        expect(screen.getByRole('alert')).toHaveTextContent(
            'Access denied: the admin panel is available to administrators only.',
        )
        expect(screen.queryByRole('heading', { name: 'Admin panel' })).not.toBeInTheDocument()

        await userEvent.click(screen.getByRole('link', { name: 'Back to catalog' }))
        expect(await screen.findByRole('heading', { name: 'Product Catalog' })).toBeInTheDocument()
    })

    it('lets Admin open /admin and view the Users tab', async () => {
        setAuth({ user: { id: 1, email: 'admin@shop.com', role: 'Admin' } })

        renderAt('/admin')

        expect(screen.getByRole('heading', { name: 'Admin panel' })).toBeInTheDocument()
        expect(screen.getByRole('link', { name: /back to catalog/i })).toHaveAttribute('href', '/')

        await userEvent.click(screen.getByRole('button', { name: 'Users' }))

        expect(adminUsersApi.list).toHaveBeenCalledTimes(1)
        expect(await screen.findByText('alice@shop.com')).toBeInTheDocument()
        expect(screen.getByText('Registered accounts (2)')).toBeInTheDocument()
        expect(screen.getByText('Admin')).toBeInTheDocument()
        expect(screen.getByText('User')).toBeInTheDocument()
    })

    it('signs out on 401 and shows a permission alert on 403 in UsersAdmin', async () => {
        setAuth({ user: { id: 1, email: 'admin@shop.com', role: 'Admin' } })
        adminUsersApi.list.mockRejectedValueOnce(new ApiError(403, 'Request failed (403)'))

        renderAt('/admin')
        await userEvent.click(screen.getByRole('button', { name: 'Users' }))

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Access denied: administrator privileges are required.',
        )

        adminUsersApi.list.mockRejectedValueOnce(new ApiError(401, 'Request failed (401)'))
        await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))

        expect(authState.logout).toHaveBeenCalledTimes(1)
    })

    it('returns signed-in User to their requested route, but never to /admin', async () => {
        setAuth({ user: { id: 2, email: 'alice@shop.com', role: 'User' } })

        renderAt({ pathname: '/login', state: { from: { pathname: '/orders', search: '' } } })
        expect(await screen.findByRole('heading', { name: 'My orders' })).toBeInTheDocument()
    })

    it('redirects non-admin away from /admin return path back to the catalog', async () => {
        setAuth({ user: { id: 2, email: 'alice@shop.com', role: 'User' } })

        renderAt({ pathname: '/login', state: { from: { pathname: '/admin', search: '' } } })
        expect(await screen.findByRole('heading', { name: 'Product Catalog' })).toBeInTheDocument()
    })
})

describe('Role-based Navbar visibility', () => {
    it('hides Admin panel, Cart and My orders from guests', async () => {
        renderAt('/')
        await screen.findByRole('heading', { name: 'Product Catalog' })

        expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument()
        expect(screen.queryByRole('link', { name: 'Admin panel' })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: 'My orders' })).not.toBeInTheDocument()
    })

    it('shows My orders and Cart for User, but hides Admin panel', async () => {
        setAuth({ user: { id: 2, email: 'alice@shop.com', role: 'User' } })

        renderAt('/')
        await screen.findByRole('heading', { name: 'Product Catalog' })

        expect(screen.getByRole('link', { name: 'My orders' })).toBeInTheDocument()
        expect(screen.getByRole('link', { name: /Cart/ })).toBeInTheDocument()
        expect(screen.getByText('alice@shop.com')).toBeInTheDocument()
        expect(screen.queryByRole('link', { name: 'Admin panel' })).not.toBeInTheDocument()
    })

    it('shows Admin panel link for Admin', async () => {
        setAuth({ user: { id: 1, email: 'admin@shop.com', role: 'Admin' } })

        renderAt('/')
        await screen.findByRole('heading', { name: 'Product Catalog' })

        expect(screen.getByRole('link', { name: 'Admin panel' })).toHaveAttribute('href', '/admin')
    })
})
