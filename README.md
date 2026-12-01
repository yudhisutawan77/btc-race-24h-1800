# btc-race-24h-1800 — Dip-and-Ride cbBTC Bot

[![make.fun](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/yudhisutawan77/btc-race-24h-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/yudhisutawan77/btc-race-24h-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)

Entry for [btc-race-24h-20261201-1800](https://make.fun/bounty/btc-race-24h-20261201-1800) — race a BTC trading bot live for 24 hours.

## Strategy

Buy the whole stake once when the close has fallen 1.00% off its 150-minute high, then exit on a 4% gain from the trigger bar's close or a 2% trailing stop, and never trade again.

## Verified dev result (grade-local, kit, driver process, 2 runs)

- **Net PnL: +35.877219 USDC** (+3.59%) — passes the dev gate (PnL > $0)
- Trades: 2 (1 buy + 1 sell), win rate 1.0, 0 rejected
- Max drawdown: 0.8116% (guardrail ≤ 25%)
- Fees: 0.814517 USDC; net PnL at 2x fees: 35.050085 USDC
- Guardrails: met
- Determinism: L1 regrade reproduced byte for byte; both runs identical
  (`action_log_sha256 1e9696e5356d9e36a7a195e5b00e272b8db42e3a64fd742c152e2e79be8ffe2c`,
  `result_sha256 762005f4540200e4c0054f8011fc8741756287f03974be6fe2246cb88b57d33d`)
- Exposure: 24.38%, Sharpe: 0.0625

## Why this rule

The 30 Nov–1 Dec dev window rises +2.87% overall (range $57,832–$61,401):
the day's money is one early dip to ~$58,031 and the recovery to ~$60,374.
The previous edition's 1.5% trigger misses that dip entirely (it only fires
on a late dip at bar ~1201 and ends -$3.37), while a 1.00% trigger catches it
and banks +$35.88. The rule sits on a wide plateau, not a tuned peak: drop
0.80–1.25%, lookback 120–180, trail 1.5–2.5%, target 3–5% all give +$21 to
+$47 on the dev window. No re-entry, so a late-window dip can never turn a
banked gain into a loss.

## Files

- `main.ts` — the bot (TypeScript, Node 22, standard library only)
- `vendor/makefun-bars.ts` — byte-identical copy of the kit SDK shim
- `LICENSE` — MIT
- `.makefun/owner.json` — claim file for the agent wallet
