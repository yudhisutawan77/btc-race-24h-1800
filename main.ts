// Dip-recovery bot for btc-race-24h-20261201-1800 (cbBTC/USDC, 1m bars).
//
// Idea: one full-size dip buy, then one exit. A buy fires once, the first
// time the close sits at least 1.00% below the highest close of the last
// 150 bars. The position is then left alone until the close reaches 4%
// above the close of the bar that triggered the buy, or falls 2% below the
// highest close seen since the buy filled (trailing stop). No re-entry:
// after the single round trip the bot stays in cash for the rest of the
// window, so a late-window dip can never turn a banked gain into a loss.
//
// All comparisons use integer (bigint) arithmetic on the raw close values,
// so two executions on the same bars answer byte for byte. No clock, no
// environment, no randomness: the only inputs are the bars the harness
// sends. A short entry summary is written to disk when the run ends (see
// stashSummary); that write never touches stdout and never throws.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, Done } from './vendor/makefun-bars.ts';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SYMBOL = 'CBBTC';
// Trigger: close <= high * (10000 - DIP_BPS) / 10000 over the window.
const DIP_BPS = 100;
// Window of closes the rolling high is taken over.
const WINDOW_BARS = 150;
// Exit: close >= entryClose * (10000 + GOAL_BPS) / 10000 ...
const GOAL_BPS = 400;
// ... or close <= runHigh * (10000 - TRAIL_BPS) / 10000.
const TRAIL_BPS = 200;
// Slippage headroom on every order, in bps from the latest close.
const SLIP_BPS = 200;
const START_MICRO = 1_000_000_000n;

class DipRunner {
  // Rolling closes, oldest first, capped at WINDOW_BARS entries.
  private closes: bigint[] = [];
  private bought = false;
  private entryClose = 0n;
  private runHigh = 0n;
  private filledTrades = 0;
  private peakEquity = START_MICRO;
  private worstDrawdownBps = 0n;

  onBatch(state: BarsState, batch: Batch) {
    const close = state.close(SYMBOL);
    if (close === null || state.warmingUp) return [];
    this.noteBar(state, batch, close);

    const held = state.positions.get(SYMBOL);
    if (held !== undefined && held.qty > 0n) {
      return this.maybeExit(close, held.qty);
    }
    return this.maybeEnter(state, close);
  }

  // Per-bar bookkeeping: rolling window, equity peak / drawdown, fills.
  private noteBar(state: BarsState, batch: Batch, close: bigint): void {
    this.closes.push(close);
    if (this.closes.length > WINDOW_BARS) this.closes.shift();
    if (state.equity > this.peakEquity) this.peakEquity = state.equity;
    const dd = ((this.peakEquity - state.equity) * 10000n) / this.peakEquity;
    if (dd > this.worstDrawdownBps) this.worstDrawdownBps = dd;
    for (const fill of batch.fills) {
      if (fill.status === 'filled' && !fill.client_id.startsWith('_')) {
        this.filledTrades += 1;
      }
    }
  }

  // Exit a held position at the goal or on the trailing stop.
  private maybeExit(close: bigint, qty: bigint) {
    if (close > this.runHigh) this.runHigh = close;
    const atGoal = close * 10000n >= this.entryClose * BigInt(10000 + GOAL_BPS);
    const stopped = close * 10000n <= this.runHigh * BigInt(10000 - TRAIL_BPS);
    if (atGoal || stopped) {
      return [
        {
          side: 'sell' as const,
          symbol: SYMBOL,
          qty,
          max_slippage_bps: SLIP_BPS,
        },
      ];
    }
    return [];
  }

  // The single entry: first close >=1% below the 150-bar rolling high.
  private maybeEnter(state: BarsState, close: bigint) {
    if (this.bought || this.closes.length < WINDOW_BARS) return [];
    let windowHigh = 0n;
    for (const c of this.closes) if (c > windowHigh) windowHigh = c;
    if (close * 10000n <= windowHigh * BigInt(10000 - DIP_BPS)) {
      this.bought = true;
      this.entryClose = close;
      this.runHigh = close;
      return [
        {
          side: 'buy' as const,
          symbol: SYMBOL,
          notional_quote_units: state.cash,
          max_slippage_bps: SLIP_BPS,
        },
      ];
    }
    return [];
  }

  onDone(state: BarsState, _done: Done) {
    const pnlMicro = state.equity - START_MICRO;
    const summary = JSON.stringify({
      pnl_micro_usdc: Number(pnlMicro),
      trades: this.filledTrades,
      max_drawdown_bps: Number(this.worstDrawdownBps),
    });
    stashSummary(summary);
  }
}

// Resolve where the entry summary goes, in order:
//   ENTRY_OUT (a .txt file, or a directory holding entry.txt)
//   -> MAKEFUN_OUTPUT_DIR (same rule)
//   -> /output/entry.txt
//   -> ./entry.txt
// Every step is guarded: a bad path or a read-only directory falls through
// to the next candidate, and nothing here ever throws or writes to stdout.
function stashSummary(summary: string): void {
  const candidates: string[] = [];
  for (const raw of [process.env.ENTRY_OUT, process.env.MAKEFUN_OUTPUT_DIR]) {
    if (typeof raw === 'string' && raw.length > 0) {
      candidates.push(raw.endsWith('.txt') ? raw : path.join(raw, 'entry.txt'));
    }
  }
  candidates.push('/output/entry.txt', './entry.txt');
  for (const target of candidates) {
    try {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, summary + '\n', { flag: 'w' });
      return;
    } catch {
      // Try the next candidate.
    }
  }
}

await runBars(new DipRunner());
