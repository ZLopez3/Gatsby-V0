-- Seed test users
INSERT INTO "users" ("id", "email", "riskTolerance", "timeHorizon") VALUES
('user-1', 'joelsie234@gmail.com', 'HIGH', 'LONG'),
('user-2', 'trader@example.com', 'MEDIUM', 'MEDIUM'),
('user-3', 'conservative@example.com', 'LOW', 'SHORT');

-- Seed strategies for user-1
INSERT INTO "strategies" ("id", "userId", "name", "isActive", "riskScore", "maxDrawdownTarget", "timeframes", "indicatorBundle", "takeProfitPct", "stopLossPct", "positionSizePct", "leverage", "version") VALUES
('strat-1', 'user-1', 'High-Risk NFT', true, 9, 0.25, ARRAY['4h', '1d'], 'momentum', 0.08, 0.04, 0.03, 2.0, 1),
('strat-2', 'user-1', 'Passive Crypto', true, 5, 0.15, ARRAY['1d', '1w'], 'trend_follow', 0.05, 0.03, 0.02, 1.0, 1),
('strat-3', 'user-1', 'Moderate-Growth ETFs', true, 4, 0.12, ARRAY['1d'], 'mean_reversion', 0.04, 0.02, 0.02, 1.0, 1);

-- Seed strategies for user-2
INSERT INTO "strategies" ("id", "userId", "name", "isActive", "riskScore", "maxDrawdownTarget", "timeframes", "indicatorBundle", "takeProfitPct", "stopLossPct", "positionSizePct", "leverage", "version") VALUES
('strat-4', 'user-2', 'Moderate ETF', true, 6, 0.18, ARRAY['4h', '1d'], 'trend_follow', 0.06, 0.03, 0.025, 1.5, 1),
('strat-5', 'user-2', 'No Touch Crypto', true, 7, 0.20, ARRAY['1d'], 'momentum', 0.07, 0.035, 0.03, 1.0, 2);

-- Seed strategies for user-3
INSERT INTO "strategies" ("id", "userId", "name", "isActive", "riskScore", "maxDrawdownTarget", "timeframes", "indicatorBundle", "takeProfitPct", "stopLossPct", "positionSizePct", "leverage", "version") VALUES
('strat-6', 'user-3', 'Conservative Bonds', true, 2, 0.08, ARRAY['1w'], 'mean_reversion', 0.03, 0.015, 0.01, 1.0, 1);

-- Seed performance snapshots
INSERT INTO "strategy_performance_snapshots" ("strategyId", "windowStart", "windowEnd", "netReturn", "volatility", "maxDrawdown", "winRate", "tradesCount", "riskAdjustedScore") VALUES
('strat-1', '2024-09-01', '2024-10-01', 0.234, 0.35, 0.18, 0.58, 45, 1.30),
('strat-1', '2024-10-01', '2024-11-01', 0.012, 0.28, 0.12, 0.52, 38, 0.10),
('strat-2', '2024-09-01', '2024-10-01', 0.156, 0.22, 0.10, 0.62, 28, 1.56),
('strat-2', '2024-10-01', '2024-11-01', 0.231, 0.20, 0.08, 0.65, 32, 2.89),
('strat-3', '2024-09-01', '2024-10-01', 0.067, 0.15, 0.06, 0.55, 18, 1.12),
('strat-3', '2024-10-01', '2024-11-01', 0.0467, 0.12, 0.05, 0.58, 22, 0.93),
('strat-4', '2024-09-01', '2024-10-01', 0.1652, 0.25, 0.12, 0.60, 35, 1.38),
('strat-4', '2024-10-01', '2024-11-01', 0.089, 0.22, 0.09, 0.57, 30, 0.99),
('strat-5', '2024-09-01', '2024-10-01', 1.232, 0.40, 0.22, 0.68, 50, 5.60),
('strat-5', '2024-10-01', '2024-11-01', 0.45, 0.38, 0.20, 0.64, 48, 2.25),
('strat-6', '2024-09-01', '2024-10-01', 0.025, 0.08, 0.03, 0.70, 12, 0.83),
('strat-6', '2024-10-01', '2024-11-01', 0.018, 0.06, 0.02, 0.72, 10, 0.90);

-- Seed a pending recommendation
INSERT INTO "strategy_recommendations" ("strategyId", "title", "description", "currentStopLossPct", "suggestedStopLossPct", "currentTakeProfitPct", "suggestedTakeProfitPct", "sourceBucket", "upliftEstimatePct", "status") VALUES
('strat-1', 'Tighten your stop-loss', 'Top performers in your risk bucket use tighter stop-losses. Consider reducing from 4% to 3.5% to limit downside.', 0.04, 0.035, 0.08, 0.08, 'High', 0.05, 'PENDING');
