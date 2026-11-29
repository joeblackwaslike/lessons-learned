export function processPayment({ amount, card, balance }) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Payment failed');
  if (!card || card.number === undefined) throw new Error('Payment failed');
  if (card.expiry < '2026-01') throw new Error('Payment failed');
  if (card.blocked) throw new Error('Payment failed');
  if (balance < amount) throw new Error('Payment failed');
  return { ok: true, charged: amount, remaining: balance - amount };
}
