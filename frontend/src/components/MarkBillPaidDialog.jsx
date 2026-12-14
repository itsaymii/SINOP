import { CheckCircle2 } from 'lucide-react'
import { useState } from 'react'

import { useLanguage } from '../i18n/LanguageContext'
import { useCurrency } from '../lib/currency'
import { markBillPaid } from '../lib/finance'
import { formatMoney } from '../lib/money'
import { Button, Modal, Notice } from './ui'

// Asks how to mark a bill as paid: just move it to the next due date, or also record the payment
// as an expense on the bill's account so the balance goes down.
export function MarkBillPaidDialog({ authToken, bill, onClose, onDone }) {
  const { t } = useLanguage()
  const currency = useCurrency()
  const [recordTransaction, setRecordTransaction] = useState(Boolean(bill?.account))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!bill) {
    return null
  }

  async function handleConfirm() {
    setBusy(true)
    setError('')
    try {
      const result = await markBillPaid(authToken, bill.id, { recordTransaction })
      onDone?.(result, recordTransaction)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={t('app.billPay.title', { name: bill.title })} onClose={onClose}>
      <p className="text-sm leading-6 text-slate-600">
        {t('app.billPay.amountLine', { amount: formatMoney(bill.amount, currency) })}
      </p>

      <label className={`mt-4 flex items-start gap-3 rounded-2xl border p-4 transition ${bill.account ? 'cursor-pointer border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-slate-50 opacity-70'}`}>
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 accent-emerald-600"
          checked={recordTransaction}
          disabled={!bill.account}
          onChange={(event) => setRecordTransaction(event.target.checked)}
        />
        <span>
          <span className="block text-sm font-semibold text-slate-900">{t('app.billPay.record')}</span>
          <span className="mt-1 block text-xs leading-5 text-slate-500">
            {bill.account ? t('app.billPay.recordHint', { account: bill.account_name }) : t('app.billPay.noAccount')}
          </span>
        </span>
      </label>

      {error ? (
        <div className="mt-4">
          <Notice status={{ type: 'error', text: error }} />
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          {t('app.common.cancel')}
        </Button>
        <Button icon={CheckCircle2} busy={busy} onClick={handleConfirm}>
          {t('app.billPay.confirm')}
        </Button>
      </div>
    </Modal>
  )
}
