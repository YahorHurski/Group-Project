import { STATUS_STYLES } from '../utils/orders.js'

export default function StatusBadge({ status }) {
    return (
        <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status] ?? ''}`}>
            {status}
        </span>
    )
}