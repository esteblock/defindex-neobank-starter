/**
 * The parts of the DeFindex API responses this app reads, written from live mainnet
 * responses (2026-12). Amounts are strings in the asset's smallest unit (stroops) unless a
 * field ends in "Display". Where a field can arrive as a string or a number, both are typed.
 */

export interface StrategyRef {
  address: string;
  name: string;
  paused: boolean;
}

export interface ManagedFunds {
  asset: string;
  idle_amount: string;
  invested_amount: string;
  total_amount: string;
  strategy_allocations: { amount: string; paused: boolean; strategy_address: string }[];
}

/** GET /vault/{vault} */
export interface VaultInfo {
  name: string;
  symbol: string;
  displayName?: string;
  roles: Record<string, string>;
  assets: { address: string; name: string; symbol: string; strategies: StrategyRef[] }[];
  totalManagedFunds: ManagedFunds[];
  feesBps: { vaultFee: number; defindexFee: number };
  apy: number | null;
  managedByStabilizer?: boolean;
}

/** GET /vault/{vault}/apy: percent, net of fees; clamped to a band on some vaults. */
export interface VaultApy {
  apy: number | null;
}

/** GET /vault/{vault}/balance?from={user}: read from chain. */
export interface VaultBalance {
  dfTokens: string;
  underlyingBalance: string[];
}

export interface VaultHistoryPoint {
  timestamp: string;
  vaultPPS: number;
  totalSupply: string;
  totalManagedFunds: string;
  periodDeposits: string;
  periodWithdrawals: string;
  netDeposits: string;
  periodGains: string;
  periodFees: string;
  ppsChangeFromPrevious: number | null;
}

/**
 * period7d / period30d as production returns them: `ppsChange` is a percent, there is no
 * totalGains or totalFees, and `netDeposits` is the gross deposits in the window.
 */
export interface VaultPeriodMetrics {
  apy: number | null;
  ppsChange: number | null;
  netDeposits?: string;
  netWithdrawals?: string;
}

/** GET /vault/{vault}/history */
export interface VaultHistory {
  vaultAddress: string;
  vaultName: string;
  vaultSymbol: string;
  period: string;
  interval: string;
  currentState: { totalSupply: string; vaultPPS: number; totalManagedFunds: ManagedFunds[]; lastUpdated?: string };
  metrics: {
    totalDeposits: string;
    totalWithdrawals: string;
    uniqueDepositors: string | number;
    totalTransactions: number;
    totalRebalances?: number;
    period7d?: VaultPeriodMetrics;
    period30d?: VaultPeriodMetrics;
    fullPeriod?: {
      days: number;
      totalReturn: number;
      annualizedReturn: number;
      totalGains: string;
      totalFees: string;
    };
  };
  data: VaultHistoryPoint[];
}

/** GET /vault/{vault}/fees/history */
export interface FeeHistory {
  vaultAddress: string;
  assetSymbol: string;
  decimals: number;
  interval: string;
  startDate: string;
  endDate: string;
  defindexFeeBpsAtEnd: number;
  data: {
    timestamp: string;
    lockedFeesGross: string;
    distributedCumulativeGross: string;
    accruedGross: string;
    earnedInBucketGross: string;
    distributedInBucketGross: string;
  }[];
  totals: {
    lockedAtEnd: string;
    accruedAtEnd: string;
    distributedToDate: string;
    earnedInRange: string;
  };
}

/** GET /vault/{vault}/fees/status */
export interface FeeStatus {
  vaultAddress: string;
  feesBps: { vaultFee: number; defindexFee: number };
  feeReceiver?: string;
  strategies: {
    strategyAddress: string;
    strategyName: string;
    pendingGains: string;
    lockedFees: string;
  }[];
}

/** GET /vault/{vault}/active-users */
export interface ActiveUsers {
  period: string;
  interval: string;
  data: { date: string; activeUsers: number; newUsers: number; churnedUsers: number }[];
}

/** GET /vault/{vault}/risk */
export interface VaultRisk {
  vault: string;
  name: string;
  code: { upgradable: boolean; wasmHash: string; upgradeTimelockSeconds: number | null };
  roles: Record<string, { address: string; kind: string; label: string | null }>;
  strategies: {
    address: string;
    name: string;
    paused: boolean;
    allocated: string;
    shareOfVault: number;
    pool: null | { protocol: string; address: string; statusLabel: string; utilization: number; freeLiquidity: string };
  }[];
}

/** GET /vault/{vault}/depositors (walletAddress is blanked by this app's proxy). */
export interface Depositors {
  total: number;
  limit: number;
  offset: number;
  idleThresholdDays: number;
  depositors: {
    walletAddress: null;
    status: "active" | "idle" | "inactive";
    estimatedValue: string;
    totalDeposited: string;
    totalWithdrawn: string;
    lastActivityAt: string | null;
  }[];
  aggregates: {
    assets: {
      asset: string;
      assetSymbol: string;
      totalBalance: string;
      activeBalance: string;
      idleBalance: string;
      inactiveBalance: string;
    }[];
    activeDepositors: number;
    idleDepositors: number;
    inactiveDepositors: number;
  };
}

export interface PeriodPerformance {
  apy: number | null;
  interestEarned: string;
  deposits: string;
  withdrawals: string;
}

export interface PointEvent {
  type: AccountEvent["type"];
  dfTokenAmount: string;
  assets: { tokenAddress: string; symbol: string; amount: string | number }[];
  transactionId: string;
}

export interface AccountPoint {
  timestamp: string;
  shares: string;
  positionValue: string;
  vaultPPS: number;
  netDeposits: string;
  interestEarned: string;
  interestEarnedPeriod: string;
  events?: PointEvent[];
}

/** GET /account/{user}/vault/{vault}?interval=daily&includeEvents=true */
export interface AccountPerformance {
  accountAddress: string;
  vaultAddress: string;
  vaultName: string;
  vaultSymbol?: string;
  currentPosition: {
    shares: string;
    estimatedValue: string;
    lastUpdated: string;
    assets?: { tokenAddress: string; symbol: string; name: string; decimals: number; amount: string }[];
  };
  performance: {
    /** Percent. */
    roi: number | null;
    totalDeposited: string;
    totalWithdrawn: string;
    totalInterestEarned: string;
    netDeposits: string;
    period24h: PeriodPerformance;
    period7d: PeriodPerformance;
    period30d: PeriodPerformance;
    sinceInception: { days: number; totalReturn: number | null; interestEarned: string };
  };
  data: AccountPoint[];
}

export interface AccountEvent {
  timestamp: string;
  /** A string. */
  ledger: string;
  type: "deposit" | "withdraw" | "transfer_in" | "transfer_out";
  dfTokenAmount: string;
  assets: { tokenAddress: string; symbol: string; amount: string }[];
  transactionId: string;
}

/** GET /account/{user}/vault/{vault}/events (newest first) */
export interface AccountEvents {
  pagination: { limit: number; offset: number; total: number };
  events: AccountEvent[];
}

/** Body of every error this app's own routes answer. */
export interface AppError {
  code: string;
  message: string;
  status?: number;
}
