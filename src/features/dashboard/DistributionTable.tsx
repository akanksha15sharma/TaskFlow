import type { DistributionItem } from './dashboardSelectors'

export function DistributionTable({ rows, title, total }: { rows: DistributionItem[]; title: string; total: number }) {
  return <table className="mt-4 w-full text-sm"><caption className="sr-only">{title}: {total} tasks across active projects</caption><thead><tr className="border-b text-left text-muted-foreground"><th scope="col" className="py-2 font-medium">Category</th><th scope="col" className="py-2 text-right font-medium">Tasks</th><th scope="col" className="py-2 text-right font-medium">Share</th></tr></thead><tbody>{rows.map((row) => <tr key={row.key} className="border-b last:border-0"><th scope="row" className="py-2 text-left font-normal"><span className="mr-2 inline-block size-2.5 rounded-sm" style={{ backgroundColor: row.color }} aria-hidden="true" />{row.name}</th><td className="py-2 text-right">{row.value}</td><td className="py-2 text-right">{row.percentage}%</td></tr>)}</tbody></table>
}
