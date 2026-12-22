import { useEffect, useState } from 'react'
import { createPayment, gatewayPay, verifyPayment } from '../lib/api'
import { formatPrice } from '../lib/format'
import FormField from './FormField'

const SUCCESS_CARD = '4111 1111 1111 1111'
const DECLINED_CARD = '4000 0000 0000 0002'
const SUCCESS_UPI = 'success@shopstream'
const FAILURE_UPI = 'failure@shopstream'

function formatCardNumber(value) {
  return value
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(.{4})/g, '$1 ')
    .trim()
}

function formatExpiry(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
}

function futureExpiry() {
  const year = (new Date().getFullYear() + 3) % 100
  return `12/${String(year).padStart(2, '0')}`
}

export default function PaymentModal({ order, onPaid, onClose }) {
  const [method, setMethod] = useState('card')
  const [card, setCard] = useState({ number: '', expiry: '', cvv: '' })
  const [upi, setUpi] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Close with the Escape key (but not while a payment is being processed)
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [submitting, onClose])

  function fillCard(number) {
    setMethod('card')
    setCard({ number, expiry: futureExpiry(), cvv: '123' })
    setError('')
  }

  function fillUpi(id) {
    setMethod('upi')
    setUpi(id)
    setError('')
  }

  async function handlePay(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      // 1. Ask our server for a payment record (it reuses a waiting one)
      const payment = await createPayment(order.id)

      // 2. Pay at the gateway. The gateway answers with a signed result.
      const result = await gatewayPay({
        provider_order_id: payment.provider_order_id,
        method,
        ...(method === 'card'
          ? {
              card_number: card.number,
              expiry: card.expiry,
              cvv: card.cvv,
            }
          : { upi_id: upi }),
      })
      if (!result.success) {
        setError(result.message)
        setSubmitting(false)
        return
      }

      // 3. Our server checks the signature before marking the order paid
      const paidOrder = await verifyPayment({
        provider_order_id: result.provider_order_id,
        provider_payment_id: result.provider_payment_id,
        signature: result.signature,
      })
      onPaid(paidOrder)
    } catch (err) {
      setError(
        err.status === 401
          ? 'Your session expired. Please log in again.'
          : err.message,
      )
      setSubmitting(false)
    }
  }

  const tabClass = (active) =>
    `flex-1 rounded-full py-2 text-sm font-medium transition ${
      active ? 'bg-indigo-500 text-white' : 'text-slate-300 hover:bg-white/5'
    }`

  const hintButton =
    'rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300 transition hover:border-indigo-400 hover:text-white'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-title"
        className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="payment-title" className="text-xl font-bold">
              ShopStream Test Gateway
            </h2>
            <p className="mt-1 text-xs text-amber-300">
              Simulated payment. No real money is used.
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="text-2xl leading-none text-slate-400 transition hover:text-white disabled:opacity-30"
          >
            ×
          </button>
        </div>

        <p className="mt-5 text-sm text-slate-400">
          Order #{order.id} · Amount to pay
        </p>
        <p className="text-3xl font-bold">{formatPrice(order.total_paise)}</p>

        <div className="mt-5 flex rounded-full border border-white/10 p-1">
          <button
            type="button"
            className={tabClass(method === 'card')}
            onClick={() => setMethod('card')}
          >
            Card
          </button>
          <button
            type="button"
            className={tabClass(method === 'upi')}
            onClick={() => setMethod('upi')}
          >
            UPI
          </button>
        </div>

        <form onSubmit={handlePay} className="mt-5 space-y-4">
          {method === 'card' ? (
            <>
              <FormField
                label="Card number"
                id="card-number"
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="1234 5678 9012 3456"
                required
                value={card.number}
                onChange={(e) =>
                  setCard({ ...card, number: formatCardNumber(e.target.value) })
                }
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  label="Expiry (MM/YY)"
                  id="card-expiry"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  placeholder="MM/YY"
                  required
                  value={card.expiry}
                  onChange={(e) =>
                    setCard({ ...card, expiry: formatExpiry(e.target.value) })
                  }
                />
                <FormField
                  label="CVV"
                  id="card-cvv"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  placeholder="123"
                  required
                  value={card.cvv}
                  onChange={(e) =>
                    setCard({
                      ...card,
                      cvv: e.target.value.replace(/\D/g, '').slice(0, 4),
                    })
                  }
                />
              </div>
            </>
          ) : (
            <FormField
              label="UPI ID"
              id="upi-id"
              placeholder="name@bank"
              autoComplete="off"
              required
              value={upi}
              onChange={(e) => setUpi(e.target.value)}
            />
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-indigo-500 py-4 font-semibold transition hover:bg-indigo-400 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
          >
            {submitting ? 'Processing...' : `Pay ${formatPrice(order.total_paise)}`}
          </button>
        </form>

        <div className="mt-5 rounded-xl border border-white/10 bg-slate-950 p-4 text-xs text-slate-400">
          <p className="font-semibold text-slate-300">Test details</p>
          <p className="mt-1">
            Any future expiry and any 3-digit CVV. Tap to fill:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={hintButton} onClick={() => fillCard(SUCCESS_CARD)}>
              Success card
            </button>
            <button type="button" className={hintButton} onClick={() => fillCard(DECLINED_CARD)}>
              Declined card
            </button>
            <button type="button" className={hintButton} onClick={() => fillUpi(SUCCESS_UPI)}>
              Success UPI
            </button>
            <button type="button" className={hintButton} onClick={() => fillUpi(FAILURE_UPI)}>
              Failing UPI
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
