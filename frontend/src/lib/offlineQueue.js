// Lets people add transactions without internet. They wait in this browser and are sent
// when the connection comes back. Only new transactions wait here, never edits or deletes.
import { createTransaction } from './finance'

const STORAGE_KEY = 'sinop-offline-transactions'
export const QUEUE_EVENT = 'sinop:offline-queue'
export const TRANSACTIONS_CHANGED_EVENT = 'sinop:transactions-changed'

function read() {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]')
  } catch {
    return []
  }
}

function write(items) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Storage is full or blocked: nothing more can wait offline.
  }
  window.dispatchEvent(new CustomEvent(QUEUE_EVENT, { detail: items.length }))
}

export function pendingCount() {
  return read().length
}

export function announceTransactionsChanged() {
  window.dispatchEvent(new CustomEvent(TRANSACTIONS_CHANGED_EVENT))
}

// A fetch that never reached the server has no status. Those are the ones worth retrying.
function isNetworkError(error) {
  return !error?.status
}

// Saves a new transaction, or keeps it for later when offline. Returns { queued: true } when kept.
// The waiting item remembers the user, not the login token, because the token changes at each login.
export async function saveTransaction(token, payload, userId) {
  // Receipts are too big to keep offline.
  const offlinePayload = { ...payload }
  delete offlinePayload.receipt
  if (!navigator.onLine) {
    write([...read(), { userId, payload: offlinePayload, savedAt: Date.now() }])
    return { queued: true }
  }
  try {
    const saved = await createTransaction(token, payload)
    announceTransactionsChanged()
    return saved
  } catch (error) {
    if (isNetworkError(error)) {
      write([...read(), { userId, payload: offlinePayload, savedAt: Date.now() }])
      return { queued: true }
    }
    throw error
  }
}

let flushing = false

// Sends what is waiting. Items the server refuses (for example a deleted account) are dropped,
// so one bad item cannot block the rest.
export async function flushQueue(token, userId) {
  if (flushing || !navigator.onLine) return 0
  const items = read()
  if (!items.length) return 0
  flushing = true
  let sent = 0
  const left = []
  for (const item of items) {
    if (item.userId !== userId) {
      left.push(item)
      continue
    }
    try {
      await createTransaction(token, item.payload)
      sent += 1
    } catch (error) {
      if (isNetworkError(error)) left.push(item)
    }
  }
  write(left)
  flushing = false
  if (sent) announceTransactionsChanged()
  return sent
}

// Removes what one user has waiting, for example after they delete their account.
export function clearQueue(userId) {
  write(read().filter((item) => item.userId !== userId))
}
