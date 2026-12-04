/**
 * Amount settled on an invoice, as a decimal string in the invoice's currency.
 * The server only accepts a transaction that pays the exact required outputs, so a
 * paid invoice has been paid in full; anything else has been paid nothing.
 */
export function amountPaid(invoice: { status: string, amount: any }): string {
  return invoice.status === 'paid' && invoice.amount !== null && invoice.amount !== undefined ? String(invoice.amount) : '0'
}
