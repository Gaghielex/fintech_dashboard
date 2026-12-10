import { useState } from 'react'
import { useWrite } from '../../context/useWrite.js'
import { convertToAud } from '../../utils/currencyConvert.js'
import { formatMoney } from '../../utils/formatCurrency.js'
import { ArchiveDialog } from '../ArchiveDialog.jsx'

const BUTTON =
  'font-dm-sans text-xs font-medium text-ink-faint underline-offset-2 transition hover:text-negative hover:underline'

/**
 * @param {{
 *   account: import('../../types/sheetTypes.js').AccountRow,
 *   rates: { JPY: number, USD: number },
 * }} props
 */
export function ArchiveAccount({ account, rates }) {
  const { configured } = useWrite()
  const [open, setOpen] = useState(false)
  if (!configured) return null

  const balance = Number(account.balance) || 0
  const currency = String(account.currency || 'AUD').toUpperCase()
  const ratesReady = rates?.JPY > 0 && rates?.USD > 0
  const warnings = []
  if (balance !== 0) {
    const native = formatMoney(balance, currency)
    const aud = currency !== 'AUD' && ratesReady ? ` (about ${formatMoney(convertToAud(balance, currency, rates), 'AUD')})` : ''
    warnings.push(
      `This account holds ${native}${aud}. That amount will leave your net worth and every other total. Earlier snapshots won't change, so the net worth chart may show a step down.`,
    )
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={BUTTON}>
        Archive
      </button>
      <ArchiveDialog
        open={open}
        onClose={() => setOpen(false)}
        action="archiveAccount"
        id={account.id}
        title={`Archive ${account.account_name || account.bank}?`}
        intro="It will disappear from the app and stop counting toward your totals. You can undo this by unticking archived on its row in the Google Sheet."
        warnings={warnings}
        successMessage="Account archived"
      />
    </>
  )
}
