/**
 * Format an amount in agorot/cents to a display string.
 * @param amount - Amount in agorot/cents (integer)
 * @param currency - Currency code (ILS or USD)
 * @param showSign - Whether to show +/- sign
 */
export function formatCurrency(amount: number, currency: string = 'ILS', showSign: boolean = false): string {
  const value = amount / 100;
  const abs = Math.abs(value);
  const symbol = currency === 'USD' ? '$' : '₪';

  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  const prefix = showSign ? (value >= 0 ? '+' : '-') : (value < 0 ? '-' : '');

  if (currency === 'USD') {
    return `${prefix}${symbol}${formatted}`;
  }
  return `${prefix}${symbol}${formatted}`;
}

/**
 * Format a percentage
 */
export function formatPercent(value: number, decimals: number = 1): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(decimals)}%`;
}

/**
 * Get color class based on positive/negative value
 */
export function getAmountColor(amount: number): string {
  if (amount > 0) return 'text-positive';
  if (amount < 0) return 'text-negative';
  return 'text-muted';
}
