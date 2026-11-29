export interface Feedback {
  message: string
  error?: boolean
}

export function FeedbackMessage({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) return null
  return <p role={feedback.error ? 'alert' : 'status'} className="mb-5 rounded-lg border bg-card p-3 text-sm">{feedback.message}</p>
}
