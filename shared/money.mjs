export const exchangeRates = { USD: 100n, CNY: 720n, TWD: 3200n };

export function convertMoney(money, currency, rates = exchangeRates) {
  const divisor = rates[money.currency];
  const amount = BigInt(money.amountMinor) * rates[currency];
  return { amountMinor: Number((2n * amount + divisor) / (2n * divisor)), currency };
}
