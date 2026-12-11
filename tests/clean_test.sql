\set ON_ERROR_STOP on
BEGIN;
DROP TABLE IF EXISTS dead;
CREATE TEMP TABLE dead AS SELECT id, k FROM members WHERE name LIKE '%تجربة%' OR name LIKE '%ربط%' OR name LIKE '%بروب%' OR name LIKE '%فحص%' OR name LIKE '% تجربة%';
SELECT 'members_to_delete' AS what, count(*) FROM dead;
DELETE FROM rel_cash WHERE payment_id IN (SELECT id FROM rel_payment WHERE member_id IN (SELECT id FROM dead));
DELETE FROM rel_payment WHERE member_id IN (SELECT id FROM dead);
DELETE FROM rel_attendance WHERE member_id IN (SELECT id FROM dead);
DELETE FROM rel_custody WHERE member_id IN (SELECT id FROM dead);
DELETE FROM rel_position WHERE member_id IN (SELECT id FROM dead);
DELETE FROM rel_badge WHERE member_key IN (SELECT k FROM dead);
DELETE FROM rel_camp_reg WHERE member_id IN (SELECT id FROM dead);
DELETE FROM audit WHERE member_id IN (SELECT id FROM dead);
DELETE FROM members WHERE id IN (SELECT id FROM dead);
DELETE FROM rel_attendance WHERE member_id NOT IN (SELECT id FROM members);
DELETE FROM pass_requests WHERE username IN (SELECT username FROM users WHERE id NOT LIKE 't\_r%' AND (name LIKE '%تجربة%' OR status IN ('pending','rejected')));
DELETE FROM sessions WHERE uid IN (SELECT id FROM users WHERE id NOT LIKE 't\_r%' AND (name LIKE '%تجربة%' OR status IN ('pending','rejected')));
DELETE FROM users WHERE id NOT LIKE 't\_r%' AND (name LIKE '%تجربة%' OR name LIKE '%فحص%' OR status IN ('pending','rejected'));
DELETE FROM rel_custody WHERE member_id IS NULL AND name LIKE '%تجربة%';
DELETE FROM lk_item WHERE name LIKE '%تجربة%' OR name LIKE '%ربط%';
DELETE FROM rel_position WHERE label LIKE '%ربط%' OR label LIKE '%تجربة%';
DELETE FROM rel_badge WHERE member_key NOT IN (SELECT k FROM members);
DELETE FROM lk_badge_cat WHERE name LIKE '%ربط%';
COMMIT;
SELECT 'members_left' AS what, count(*) FROM members
UNION ALL SELECT 'users_left', count(*) FROM users
UNION ALL SELECT 'payments_left', count(*) FROM rel_payment
UNION ALL SELECT 'attendance_left', count(*) FROM rel_attendance
UNION ALL SELECT 'items_left', count(*) FROM lk_item
UNION ALL SELECT 'cash_left', count(*) FROM rel_cash
UNION ALL SELECT 'positions_left', count(*) FROM rel_position
UNION ALL SELECT 'badges_left', count(*) FROM rel_badge;
