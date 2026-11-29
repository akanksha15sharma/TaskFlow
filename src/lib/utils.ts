import { clsx, type ClassValue } from 'clsx'

// The scaffold only combines non-conflicting classes.
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}
