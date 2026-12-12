-- جداول مخزن المستند (kv) اللي البرنامج بيستخدمها — نفس اللي بيعمله storeInit في server.js
CREATE TABLE IF NOT EXISTS kv (k text PRIMARY KEY, v text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS kvver (id int PRIMARY KEY, v bigint NOT NULL DEFAULT 0);
INSERT INTO kvver (id, v) VALUES (1, 0) ON CONFLICT (id) DO NOTHING;
