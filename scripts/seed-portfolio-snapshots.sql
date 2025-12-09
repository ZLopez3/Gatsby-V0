-- Seed 30 days of portfolio value snapshots for testing
-- This simulates portfolio value changes over time
-- User ID: 0ca01e45-7cdf-4efb-8d81-691b2abe3454
-- Base value: 74358.64 (from existing snapshot)

-- Generate 30 days of data starting from Nov 10, 2025 to Dec 9, 2025
-- Values will fluctuate around the base value with realistic daily changes

INSERT INTO portfolio_value_snapshots (id, user_id, timestamp, value, created_at)
VALUES
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-10 00:00:00+00', 72000.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-11 00:00:00+00', 72500.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-12 00:00:00+00', 72800.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-13 00:00:00+00', 73200.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-14 00:00:00+00', 73500.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-15 00:00:00+00', 73800.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-16 00:00:00+00', 74000.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-17 00:00:00+00', 74200.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-18 00:00:00+00', 74400.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-19 00:00:00+00', 74600.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-20 00:00:00+00', 74800.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-21 00:00:00+00', 75000.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-22 00:00:00+00', 75200.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-23 00:00:00+00', 75000.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-24 00:00:00+00', 74800.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-25 00:00:00+00', 74600.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-26 00:00:00+00', 74400.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-27 00:00:00+00', 74200.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-28 00:00:00+00', 74000.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-29 00:00:00+00', 73800.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-11-30 00:00:00+00', 74000.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-12-01 00:00:00+00', 74200.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-12-02 00:00:00+00', 74400.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-12-03 00:00:00+00', 74600.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-12-04 00:00:00+00', 74800.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-12-05 00:00:00+00', 75000.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-12-06 00:00:00+00', 75200.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-12-07 00:00:00+00', 75400.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-12-08 00:00:00+00', 74800.00, NOW()),
  (gen_random_uuid()::text, '0ca01e45-7cdf-4efb-8d81-691b2abe3454', '2025-12-09 00:00:00+00', 74358.64, NOW())
ON CONFLICT DO NOTHING;

-- Note: This will create 30 snapshots from Nov 10 to Dec 9, 2025
-- The values show a gradual increase with some fluctuations, ending at the current value
-- You can adjust the values to simulate different market scenarios

