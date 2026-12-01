/**
 * Formats a Korean won amount. The database column is named `price_cents`,
 * but values are whole won: 65000 means ₩65,000. Never divide by 100.
 */
export function formatWon(amount: number): string {
  return `₩${amount.toLocaleString("ko-KR")}`;
}
