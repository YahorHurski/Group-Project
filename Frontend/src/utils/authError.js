/**
 * Handles API errors in protected views: signs out on expired/missing auth (401)
 * and surfaces a clear permission error on forbidden actions (403).
 */
export function handleAuthError(err, logout, setError) {
    if (err?.status === 401) {
        logout()
        return
    }
    if (err?.status === 403) {
        setError('Access denied: administrator privileges are required.')
        return
    }
    setError(err?.message || 'Unexpected error.')
}
