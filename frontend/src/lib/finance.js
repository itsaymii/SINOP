const API_BASE = import.meta.env.VITE_API_BASE || '/api'

async function parseResponse(response) {
  const isJson = response.headers.get('content-type')?.includes('application/json')
  const payload = isJson ? await response.json() : null

  if (!response.ok) {
    const detail = payload?.detail || Object.values(payload || {}).flat().find(Boolean) || 'Something went wrong.'
    const error = new Error(detail)
    error.status = response.status
    error.code = payload?.code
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

export function fetchInsights(token, query) {
  return request(token, withQuery('/insights/', query))
}

export function fetchTransactionSummary(token, query) {
  return request(token, withQuery('/transactions/summary/', query))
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

export function markBillPaid(token, id, { recordTransaction = false } = {}) {
  return request(token, `/bills/${id}/mark_paid/`, {
    method: 'POST',
    body: JSON.stringify({ record_transaction: recordTransaction }),
  })
}

export function contributeToGoal(token, id, amount) {
  return request(token, `/goals/${id}/contribute/`, { method: 'POST', body: JSON.stringify({ amount }) })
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

export function fetchAdminUsers(token, query) {
  return request(token, withQuery('/admin/users/', query))
}

export function createAdminUser(token, payload) {
  return request(token, '/admin/users/', { method: 'POST', body: JSON.stringify(payload) })
}

export function setUserActive(token, id, isActive) {
  return request(token, `/admin/users/${id}/`, { method: 'PATCH', body: JSON.stringify({ is_active: isActive }) })
}

export function fetchAdminUser(token, id) {
  return request(token, `/admin/users/${id}/`)
}

export function updateAdminUser(token, id, payload) {
  return request(token, `/admin/users/${id}/`, { method: 'PATCH', body: JSON.stringify(payload) })
}

export function resetUserPassword(token, id, password) {
  return request(token, `/admin/users/${id}/set-password/`, { method: 'POST', body: JSON.stringify({ password }) })
}

// The backend deletes only when `confirm` is the user's own email.
export function deleteAdminUser(token, id, confirmEmail) {
  return request(token, withQuery(`/admin/users/${id}/`, { confirm: confirmEmail }), { method: 'DELETE' })
}

export function fetchAdminAnalytics(token, query) {
  return request(token, withQuery('/admin/analytics/', query))
}

export function fetchAdminLogs(token, query) {
  return request(token, withQuery('/admin/logs/', query))
}

export function fetchAdminFeedback(token, query) {
  return request(token, withQuery('/admin/feedback/', query))
}

export function fetchBroadcastHistory(token, query) {
  return request(token, withQuery('/admin/notifications/history/', query))
}

export function fetchAdminCategories(token) {
  return request(token, '/admin/categories/')
}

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
