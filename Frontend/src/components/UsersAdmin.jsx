import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { adminUsersApi } from '../services/api.js'
import { handleAuthError } from '../utils/authError.js'

export default function UsersAdmin() {
    const { logout } = useAuth()
    const [users, setUsers] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const load = useCallback(async () => {
        setError('')
        try {
            setUsers(await adminUsersApi.list())
        } catch (err) {
            handleAuthError(err, logout, setError)
        } finally {
            setLoading(false)
        }
    }, [logout])

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load()
    }, [load])

    return (
        <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl shadow p-4">
                <p className="text-sm text-slate-600">
                    Registered accounts ({users.length})
                </p>
                <button
                    type="button"
                    onClick={load}
                    className="rounded border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100"
                >
                    Refresh
                </button>
            </div>

            {error && (
                <p role="alert" className="rounded bg-red-50 text-red-700 p-3 text-sm">
                    {error}
                </p>
            )}

            <div className="bg-white rounded-xl shadow overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-100 text-slate-600">
                        <tr>
                            <th className="px-4 py-2 w-16">ID</th>
                            <th className="px-4 py-2">Email</th>
                            <th className="px-4 py-2 w-32">Role</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading && (
                            <tr>
                                <td colSpan={3} className="px-4 py-3 text-slate-500">
                                    Loading...
                                </td>
                            </tr>
                        )}
                        {!loading && users.length === 0 && (
                            <tr>
                                <td colSpan={3} className="px-4 py-3 text-slate-500">
                                    No users found.
                                </td>
                            </tr>
                        )}
                        {users.map((account) => (
                            <tr key={account.id} className="border-t border-slate-100">
                                <td className="px-4 py-2">{account.id}</td>
                                <td className="px-4 py-2">{account.email}</td>
                                <td className="px-4 py-2">
                                    <span
                                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                            account.role === 'Admin'
                                                ? 'bg-indigo-100 text-indigo-700'
                                                : 'bg-slate-100 text-slate-700'
                                        }`}
                                    >
                                        {account.role}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    )
}
