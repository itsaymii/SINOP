const API_BASE = import.meta.env.VITE_API_BASE || '/api'

async function parseResponse(response) {
  const isJson = response.headers.get('content-type')?.includes('application/json')
  const payload = isJson ? await response.json() : null

  if (!response.ok) {
    const detail = [payload?.detail].flat()[0] || Object.values(payload || {}).flat().find(Boolean) || 'Something went wrong.'
    const error = new Error(detail)
    error.status = response.status
    // Validation errors arrive as lists, other errors as plain text.
    error.code = [payload?.code].flat()[0]
    error.payload = payload
    throw error
  }

  return payload
}

function authHeaders(token) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Token ${token}`,
  }
}

function withQuery(url, query = {}) {
  const params = new URLSearchParams()

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, value)
    }
  })

  const suffix = params.toString()
  return `${url}${suffix ? `?${suffix}` : ''}`
}

async function request(token, path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...authHeaders(token),
      ...options.headers,
    },
  })

  return parseResponse(response)
}

export function fetchDashboardSummary(token) {
  return request(token, '/dashboard/')
}

export function fetchAdminDashboardSummary(token) {
  return request(token, '/admin/dashboard/')
}

export function fetchTransactions(token, query) {
  return request(token, withQuery('/transactions/', query))
}

export function createTransaction(token, payload) {
  return request(token, '/transactions/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateTransaction(token, id, payload) {
  return request(token, `/transactions/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function deleteTransaction(token, id) {
  return request(token, `/transactions/${id}/`, { method: 'DELETE' })
}

export function fetchCategories(token) {
  return request(token, '/categories/')
}

export function createCategory(token, payload) {
  return request(token, '/categories/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateCategory(token, id, payload) {
  return request(token, `/categories/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function deleteCategory(token, id) {
  return request(token, `/categories/${id}/`, { method: 'DELETE' })
}

export function fetchAccounts(token) {
  return request(token, '/accounts/')
}

export function createAccount(token, payload) {
  return request(token, '/accounts/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateAccount(token, id, payload) {
  return request(token, `/accounts/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function deleteAccount(token, id) {
  return request(token, `/accounts/${id}/`, { method: 'DELETE' })
}

export function fetchBudgets(token) {
  return request(token, '/budgets/')
}

export function createBudget(token, payload) {
  return request(token, '/budgets/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateBudget(token, id, payload) {
  return request(token, `/budgets/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function fetchGoals(token) {
  return request(token, '/goals/')
}

export function createGoal(token, payload) {
  return request(token, '/goals/', { method: 'POST', body: JSON.stringify(payload) })
}

export function fetchBills(token) {
  return request(token, '/bills/')
}

export function createBill(token, payload) {
  return request(token, '/bills/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateBill(token, id, payload) {
  return request(token, `/bills/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function deleteBudget(token, id) {
  return request(token, `/budgets/${id}/`, { method: 'DELETE' })
}

export function updateGoal(token, id, payload) {
  return request(token, `/goals/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function deleteGoal(token, id) {
  return request(token, `/goals/${id}/`, { method: 'DELETE' })
}

export function deleteBill(token, id) {
  return request(token, `/bills/${id}/`, { method: 'DELETE' })
}

export function markBillPaid(token, id) {
  return request(token, `/bills/${id}/mark_paid/`, { method: 'POST' })
}

export function fetchIncomeSources(token) {
  return request(token, '/income-sources/')
}

export function createIncomeSource(token, payload) {
  return request(token, '/income-sources/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateIncomeSource(token, id, payload) {
  return request(token, `/income-sources/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function deleteIncomeSource(token, id) {
  return request(token, `/income-sources/${id}/`, { method: 'DELETE' })
}

export function fetchRecurringTransactions(token) {
  return request(token, '/recurring-transactions/')
}

export function createRecurringTransaction(token, payload) {
  return request(token, '/recurring-transactions/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateRecurringTransaction(token, id, payload) {
  return request(token, `/recurring-transactions/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function deleteRecurringTransaction(token, id) {
  return request(token, `/recurring-transactions/${id}/`, { method: 'DELETE' })
}

export function fetchSettings(token) {
  return request(token, '/settings/')
}

export function updateSettings(token, payload) {
  return request(token, '/settings/', { method: 'PATCH', body: JSON.stringify(payload) })
}

export function fetchNotifications(token) {
  return request(token, '/notifications/')
}

export function markNotificationRead(token, id) {
  return request(token, `/notifications/${id}/mark_read/`, { method: 'POST' })
}

export function markAllNotificationsRead(token) {
  return request(token, '/notifications/mark_all_read/', { method: 'POST' })
}

// --- ADMIN ENDPOINTS ---

export function createAdminCategory(token, payload) {
  return request(token, '/admin/categories/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateAdminCategory(token, id, payload) {
  return request(token, `/admin/categories/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function deleteAdminCategory(token, id) {
  return request(token, `/admin/categories/${id}/`, { method: 'DELETE' })
}

export function broadcastNotification(token, payload) {
  return request(token, '/admin/notifications/broadcast/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateFeedbackStatus(token, id, status) {
  return request(token, `/admin/feedback/${id}/`, { method: 'PATCH', body: JSON.stringify({ status }) })
}

// --- PUBLIC ---
export async function submitFeedback(payload, token) {
  const response = await fetch(`${API_BASE}/feedback/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Token ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  })

  return parseResponse(response)
}

// --- ADMIN ACCOUNTS (superuser only) ---
export function fetchAdminAccounts(token) {
  return request(token, '/admin/accounts/')
}

export function createAdminAccount(token, payload) {
  return request(token, '/admin/accounts/', { method: 'POST', body: JSON.stringify(payload) })
}

export function setAdminAccountActive(token, id, isActive) {
  return request(token, `/admin/accounts/${id}/`, { method: 'PATCH', body: JSON.stringify({ is_active: isActive }) })
}

export function resetAdminPassword(token, id, password) {
  return request(token, `/admin/accounts/${id}/set-password/`, { method: 'POST', body: JSON.stringify({ password }) })
}

export function changeOwnAdminPassword(token, currentPassword, newPassword) {
  return request(token, '/admin/me/password/', {
    method: 'POST',
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  })
}

// ---- Features added for onboarding, utang, paluwagan, receipts and export

export function completeOnboarding(token, payload) {
  return request(token, '/onboarding/', { method: 'POST', body: JSON.stringify(payload) })
}

export function deleteOwnAccount(token, password) {
  return request(token, '/auth/delete-account/', { method: 'POST', body: JSON.stringify({ password }) })
}

export function fetchReceipt(token, id) {
  return request(token, `/transactions/${id}/receipt/`)
}

// Downloads the filtered transactions as a CSV file.
export async function downloadTransactionsCsv(token, query) {
  const response = await fetch(withQuery(`${API_BASE}/transactions/export/`, query), {
    headers: { Authorization: `Token ${token}` },
  })
  if (!response.ok) {
    await parseResponse(response)
  }
  const blob = await response.blob()
  const match = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') || '')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = match ? match[1] : 'sinop-transactions.csv'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function fetchDebts(token) {
  return request(token, '/debts/')
}

export function createDebt(token, payload) {
  return request(token, '/debts/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updateDebt(token, id, payload) {
  return request(token, `/debts/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function deleteDebt(token, id) {
  return request(token, `/debts/${id}/`, { method: 'DELETE' })
}

export function addDebtPayment(token, id, amount) {
  return request(token, `/debts/${id}/add_payment/`, { method: 'POST', body: JSON.stringify({ amount }) })
}

export function fetchPaluwagans(token) {
  return request(token, '/paluwagan/')
}

export function createPaluwagan(token, payload) {
  return request(token, '/paluwagan/', { method: 'POST', body: JSON.stringify(payload) })
}

export function updatePaluwagan(token, id, payload) {
  return request(token, `/paluwagan/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function deletePaluwagan(token, id) {
  return request(token, `/paluwagan/${id}/`, { method: 'DELETE' })
}

export function togglePaluwaganPaid(token, id) {
  return request(token, `/paluwagan/${id}/toggle_paid/`, { method: 'POST', body: '{}' })
}
