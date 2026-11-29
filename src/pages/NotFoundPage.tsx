import { Link } from 'react-router'
import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/shared/EmptyState'

export function NotFoundPage() {
  return <><PageHeader title="Page not found" description="We couldn't find a page at this address." /><EmptyState title="Find your way back" description="Check the URL or return to your workspace."><Link className="text-link" to="/dashboard">Back to Dashboard</Link><Link className="text-link" to="/projects">Browse Projects</Link></EmptyState></>
}
