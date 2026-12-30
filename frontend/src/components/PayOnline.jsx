import React, { useState } from 'react';
import { CreditCard, Loader2 } from 'lucide-react';
import { createPaymentOrder, verifyPayment } from '../lib/api';
import { formatPrice } from '../data';

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = CHECKOUT_SRC;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Couldn’t load the payment window. Check your connection and try again.'));
    document.body.appendChild(s);
  });
}

/**
 * "Pay ₹X online" — opens Razorpay Checkout (UPI, cards, net banking).
 * The server creates the order and verifies Razorpay's signature, so the browser can't fake a payment.
 */
export default function PayOnline({ feeId, amount, className = 'btn btn-gold btn-lg btn-block', onPaid }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function pay() {
    setBusy(true);
    setErr('');
    try {
      await loadCheckout();
      const order = await createPaymentOrder(feeId);
      await new Promise((resolve, reject) => {
        const rzp = new window.Razorpay({
          key: order.keyId,
          order_id: order.orderId,
          amount: order.amount,
          currency: order.currency,
          name: 'Lansa Football Academy',
          description: order.description,
          prefill: order.prefill,
          theme: { color: '#f5c51b' },
          handler: (r) =>
            verifyPayment({ feeId, orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature })
              .then(resolve, reject),
          modal: { ondismiss: () => reject(new Error('Payment cancelled. You can try again, or pay at the academy.')) },
        });
        rzp.on('payment.failed', (r) => reject(new Error(r.error?.description || 'Payment failed. No money was taken — please try again.')));
        rzp.open();
      });
      onPaid?.();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={pay} disabled={busy}>
        {busy ? <><Loader2 className="spin" size={18} /> Opening payment…</> : <><CreditCard size={18} /> Pay {formatPrice(amount)} online</>}
      </button>
      {err && <div className="form-error" role="alert">{err}</div>}
    </>
  );
}
