import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { AuthProvider } from '../context/AuthContext.jsx'
import { ApiError, authApi, setToken } from '../services/api.js'
import LoginPage from './LoginPage.jsx'

vi.mock('../services/api.js', async (importOriginal) => ({
    ...(await importOriginal()),
    authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn() },
    setToken: vi.fn(),
}))

it('creates an account, shows the server error and stores the token on success', async () => {
    authApi.register
        .mockRejectedValueOnce(new ApiError(409, 'Email is already registered.'))
        .mockResolvedValueOnce({ token: 'jwt', user: { id: 1, role: 'User' } })
    render(
        <AuthProvider>
            <LoginPage />
        </AuthProvider>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'No account? Create one' }))
    await userEvent.type(screen.getByLabelText('Email'), 'new@test.local')
    await userEvent.type(screen.getByLabelText(/^Password/), 'x'.repeat(8))
    const submit = screen.getByRole('button', { name: 'Create account' })

    await userEvent.click(submit)
    expect(await screen.findByRole('alert')).toHaveTextContent('Email is already registered.')

    await userEvent.click(submit)
    expect(authApi.register).toHaveBeenLastCalledWith('new@test.local', 'x'.repeat(8))
    expect(authApi.login).not.toHaveBeenCalled()
    expect(setToken).toHaveBeenCalledWith('jwt')
})
