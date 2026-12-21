-- Member 4 DEMO DATA ONLY (for local testing and the project demo). Safe to run repeatedly.
-- Real completed orders should be added by trusted Member 3 code via Member4Service.recordCompletedOrder().
-- Buyer ids are the lower-cased login email (the "sub" in the signed token).
-- buyer@bracu.ac.bd is the current demo student login (password demo1234, needs REWEAR_DEMO_ACCOUNTS=true).
INSERT INTO m4_verified_transactions (order_id, buyer_id, seller_id, status) VALUES
  ('ORD-DEMO-2001', 'buyer@bracu.ac.bd', 'usr_02', 'COMPLETED'),
  ('ORD-DEMO-2002', 'buyer@bracu.ac.bd', 'usr_03', 'COMPLETED'),
  ('ORD-DEMO-2003', 'buyer@bracu.ac.bd', 'usr_04', 'COMPLETED'),
  ('ORD-DEMO-2004', 'buyer@bracu.ac.bd', 'usr_02', 'PENDING'),
  ('ORD-DEMO-1001', 'mhemon3131@gmail.com', 'usr_02', 'COMPLETED'),
  ('ORD-DEMO-1002', 'mhemon3131@gmail.com', 'usr_03', 'COMPLETED'),
  ('ORD-DEMO-1003', 'mhemon3131@gmail.com', 'usr_04', 'COMPLETED'),
  ('ORD-DEMO-1004', 'seller.wardrobe@du.ac.bd', 'usr_03', 'COMPLETED'),
  ('ORD-DEMO-1005', 'mhemon3131@gmail.com', 'usr_02', 'PENDING')
ON CONFLICT (order_id) DO NOTHING;

INSERT INTO m4_events (host_id, title, location, starts_at, capacity)
SELECT 'seller.wardrobe@du.ac.bd', 'Campus Clothing Swap Day', 'University Student Lounge', now() + interval '14 days', 40
WHERE NOT EXISTS (SELECT 1 FROM m4_events WHERE title = 'Campus Clothing Swap Day');