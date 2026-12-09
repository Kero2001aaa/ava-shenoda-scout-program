// src/selftest.js
var TESTS = [
  // أ. الفرد
  { n: 1, t: "\u0643\u0644 \u0641\u0631\u062F \u0644\u0647 \u0645\u0641\u062A\u0627\u062D \u0643\u0634\u0641 \u0648\u0645\u0641\u064A\u0634 \u0641\u0631\u062F \u0645\u0646 \u063A\u064A\u0631\u0647", q: "SELECT count(*) v FROM members WHERE roster_no IS NULL" },
  { n: 2, t: "\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0642\u0648\u0645\u064A \u0661\u0664 \u0631\u0642\u0645 \u0648\u0645\u0631\u0628\u0648\u0637 \u0628\u062A\u0627\u0631\u064A\u062E \u0645\u064A\u0644\u0627\u062F", pending: "\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0642\u0648\u0645\u064A \u0644\u0633\u0647 \u0641\u064A KV \u0645\u0634 \u0639\u0645\u0648\u062F \u0641\u064A D1\u060C \u0648\u0645\u0641\u064A\u0634 \u062A\u0627\u0631\u064A\u062E \u0645\u064A\u0644\u0627\u062F" },
  { n: 3, t: "\u0627\u0644\u062A\u0644\u064A\u0641\u0648\u0646 \u0645\u0635\u0631\u064A \u0628\u0635\u064A\u063A\u0629 \u0635\u062D\u064A\u062D\u0629 (\u0661\u0661 \u0631\u0642\u0645 \u064A\u0628\u062F\u0623 \u0660\u0661)", q: "SELECT count(*) v FROM members WHERE coalesce(phone1,'') <> '' AND (length(phone1) <> 11 OR phone1 NOT LIKE '01%')" },
  { n: 4, t: "\u0627\u0644\u0627\u0633\u0645 \u0643\u0644\u0645\u062A\u064A\u0646 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644", q: "SELECT count(*) v FROM members WHERE instr(trim(name), ' ') = 0" },
  { n: 5, t: "\u0627\u0644\u0641\u0631\u062F \u0641\u064A \u0642\u0637\u0627\u0639 \u0648\u0627\u062D\u062F \u0641\u064A \u0627\u0644\u0633\u0646\u0629", q: 'SELECT count(*) v FROM members WHERE sector IS NULL OR sector = \'\'' },
  { n: 6, t: "\u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0645\u062A\u0633\u0642\u0629 \u0645\u0639 \u0627\u0644\u0633\u0646", pending: "\u0645\u0641\u064A\u0634 \u062A\u0627\u0631\u064A\u062E \u0645\u064A\u0644\u0627\u062F \u0641\u064A \u0627\u0644\u062F\u0627\u062A\u0627" },
  { n: 7, t: "\u0627\u0644\u0633\u0646 \u0628\u064A\u062A\u062D\u0633\u0628 \u0645\u0646 \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u064A\u0644\u0627\u062F", pending: "\u0645\u0641\u064A\u0634 \u062A\u0627\u0631\u064A\u062E \u0645\u064A\u0644\u0627\u062F \u0641\u064A \u0627\u0644\u062F\u0627\u062A\u0627" },
  { n: 8, t: "\u0627\u0644\u0641\u0631\u062F \u0645\u0627\u0644\u0648\u0634 \u0623\u0643\u062A\u0631 \u0645\u0646 \u062D\u0633\u0627\u0628 \u0648\u0627\u062D\u062F", pending: "\u062C\u062F\u0648\u0644 rel_account \u0644\u0633\u0647 \u0645\u0634 \u0645\u0631\u0628\u0648\u0637 \u0628\u0640 member_id" },
  { n: 9, t: "\u0627\u0644\u0641\u0631\u062F \u0645\u0627\u0644\u0648\u0634 \u0623\u0643\u062A\u0631 \u0645\u0646 \u0645\u0646\u0635\u0628 \u0645\u0641\u062A\u0648\u062D", q: "SELECT count(*) v FROM (SELECT member_id FROM rel_position WHERE member_id IS NOT NULL GROUP BY member_id HAVING count(*) > 1)" },
  { n: 10, t: "\u062D\u0630\u0641 \u0627\u0644\u0641\u0631\u062F \u0623\u0631\u0634\u0641\u0629 \u0645\u0634 \u062D\u0630\u0641", pending: "\u0645\u0641\u064A\u0634 \u0639\u0645\u0648\u062F archived \u0641\u064A members" },
  { n: 11, t: "\u0645\u0641\u064A\u0634 \u0641\u0631\u062F \u0645\u0643\u0631\u0631 \u0628\u0645\u0641\u062A\u0627\u062D \u0627\u0644\u0643\u0634\u0641", q: "SELECT count(*) v FROM (SELECT sector, roster_no FROM members WHERE roster_no IS NOT NULL GROUP BY 1,2 HAVING count(*) > 1)" },
  { n: 12, t: "\u0627\u0644\u0623\u062E\u0648\u0627\u062A \u0645\u062A\u0631\u0627\u0628\u0637\u064A\u0646 \u0628\u0623\u0633\u0631\u0629", pending: "\u0645\u0641\u064A\u0634 family_id \u2014 \u0641\u064A\u0647 has_sib \u0646\u0635 \u0628\u0633" },
  { n: 13, t: "\u062D\u0627\u0644\u0629 \u0627\u0644\u0641\u0631\u062F \u0644\u0647\u0627 \u0627\u0646\u062A\u0642\u0627\u0644\u0627\u062A \u0645\u0633\u0645\u0648\u062D\u0629", pending: "\u0645\u0641\u064A\u0634 \u0639\u0645\u0648\u062F \u062D\u0627\u0644\u0629 \u0641\u064A members" },
  { n: 14, t: "\u0627\u0644\u0645\u062C\u0645\u0651\u062F \u0645\u0627\u064A\u062A\u0633\u062C\u0644\u0634 \u0644\u0647 \u062F\u0641\u0639\u0629", pending: "\u0645\u0641\u064A\u0634 \u062D\u0627\u0644\u0629 \u062A\u062C\u0645\u064A\u062F \u0639\u0644\u0649 \u0627\u0644\u0641\u0631\u062F" },
  { n: 15, t: "\u062A\u063A\u064A\u064A\u0631 \u0642\u0637\u0627\u0639 \u0628\u064A\u0633\u062C\u0644 \u0627\u0644\u0642\u0637\u0627\u0639 \u0627\u0644\u0642\u062F\u064A\u0645 \u0648\u0627\u0644\u062C\u062F\u064A\u062F", q: "SELECT count(*) v FROM audit WHERE action LIKE '%sector%' AND coalesce(detail,'') = ''" },
  { n: 16, t: "\u0631\u0642\u0645 \u0627\u0644\u0643\u0634\u0641 \u0645\u0627\u064A\u062A\u0643\u0631\u0631\u0634 \u062F\u0627\u062E\u0644 \u0627\u0644\u0642\u0637\u0627\u0639", q: "SELECT count(*) v FROM (SELECT sector, num FROM members WHERE num IS NOT NULL GROUP BY 1,2 HAVING count(*) > 1)" },
  // ب. القطاعات والمراحل
  { n: 17, t: "\u0627\u0644\u0642\u0637\u0627\u0639 \u0643\u064A\u0627\u0646 \u0645\u0634 \u0646\u0635", q: "SELECT count(*) v FROM members WHERE sector_id IS NULL" },
  { n: 18, t: "\u0645\u0641\u064A\u0634 \u062D\u0630\u0641 \u0642\u0637\u0627\u0639 \u0639\u0644\u064A\u0647 \u0623\u0639\u0636\u0627\u0621", pending: "\u0645\u0641\u064A\u0634 endpoint \u0644\u062D\u0630\u0641 \u0642\u0637\u0627\u0639" },
  { n: 19, t: "\u0627\u0644\u0645\u0631\u062D\u0644\u0629 \u0643\u064A\u0627\u0646", q: 'SELECT count(*) v FROM members WHERE stage_id IS NULL AND coalesce(stage,\'\') <> \'\'' },
  { n: 20, t: "\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0629 \u062C\u0648\u0647 \u0642\u0637\u0627\u0639 \u0648\u0627\u0633\u0645\u0647\u0627 \u0641\u0631\u064A\u062F", pending: "\u0645\u0641\u064A\u0634 \u0645\u062C\u0645\u0648\u0639\u0627\u062A \u0645\u062A\u0633\u062C\u0644\u0629 (lk_group \u0641\u0627\u0636\u064A)" },
  { n: 21, t: "\u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u0642\u0637\u0627\u0639\u0627\u062A = \u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0623\u0641\u0631\u0627\u062F", q: "SELECT (SELECT count(*) FROM members) - (SELECT coalesce(sum(cnt),0) FROM (SELECT count(*) cnt FROM members GROUP BY sector)) v" },
  { n: 22, t: "\u0627\u0644\u0642\u0637\u0627\u0639 \u0627\u0644\u0644\u064A \u0645\u0627\u0644\u0648\u0634 \u0642\u0627\u0626\u062F \u064A\u0638\u0647\u0631 \u0641\u064A \u0627\u0644\u0646\u0648\u0627\u0642\u0635", pending: "\u0645\u0641\u064A\u0634 \u0631\u0628\u0637 \u0642\u0627\u0626\u062F \u0628\u0642\u0637\u0627\u0639" },
  { n: 23, t: "\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0642\u0637\u0627\u0639\u0627\u062A \u0645\u062E\u0632\u0651\u0646", q: "SELECT count(*) v FROM sectors WHERE sort IS NULL" },
  { n: 24, t: "\u0645\u0641\u064A\u0634 \u0641\u0631\u062F \u0641\u064A \u0645\u062C\u0645\u0648\u0639\u062A\u064A\u0646 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0642\u0637\u0627\u0639", pending: "\u0645\u0641\u064A\u0634 \u0645\u062C\u0645\u0648\u0639\u0627\u062A \u0645\u062A\u0633\u062C\u0644\u0629 (lk_group \u0641\u0627\u0636\u064A \u0648group_id \u0641\u0627\u0636\u064A)" },
  // ج. الهيكل
  { n: 25, t: "\u0627\u0644\u0645\u0646\u0635\u0628 \u0644\u0647 \u0639\u0646\u0648\u0627\u0646 \u0648\u0625\u062F\u0627\u0631\u0629 \u0648\u0623\u0628", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A \u2014 rel_position = \u0660 \u0635\u0641" },
  { n: 26, t: "\u0627\u0644\u0645\u0646\u0635\u0628 \u0645\u0631\u0628\u0648\u0637 \u0628\u0639\u0636\u0648 \u062D\u0642\u064A\u0642\u064A", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  { n: 27, t: "\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0627\u0644\u0647\u064A\u0643\u0644 \u0628\u064A\u0631\u0628\u0637 \u0628\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0645\u0637\u0627\u0628\u0642", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  { n: 28, t: "\u0645\u0641\u064A\u0634 \u0645\u0646\u0635\u0628\u064A\u0646 \u0644\u0646\u0641\u0633 \u0627\u0644\u0634\u062E\u0635 \u0641\u064A \u0646\u0641\u0633 \u0627\u0644\u0625\u062F\u0627\u0631\u0629", q: "SELECT count(*) v FROM (SELECT member_id, dept_id FROM rel_position WHERE member_id IS NOT NULL GROUP BY 1,2 HAVING count(*) > 1)" },
  { n: 29, t: "\u062D\u0630\u0641 \u0645\u0646\u0635\u0628 \u0639\u0644\u064A\u0647 \u0623\u0628\u0646\u0627\u0621 \u064A\u062A\u0631\u0641\u0636", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  { n: 30, t: "\u0645\u0641\u064A\u0634 \u062F\u0648\u0631\u0629 \u0641\u064A \u0634\u062C\u0631\u0629 \u0627\u0644\u0647\u064A\u0643\u0644", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  { n: 31, t: "\u0643\u0644 \u0645\u0646\u0635\u0628 \u0644\u0647 \u0642\u0627\u0626\u062F \u0648\u0627\u062D\u062F", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  { n: 32, t: "\u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0647\u064A\u0643\u0644 \u0628\u064A\u062A\u0633\u062C\u0644 \u0628\u0645\u0646 \u0639\u0645\u0644\u0647", pending: "\u0627\u0644\u0647\u064A\u0643\u0644 \u0641\u0627\u0636\u064A" },
  // د. الحسابات والأدوار
  { n: 33, t: "\u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0633\u062A\u0646\u064A \u0645\u0648\u0627\u0641\u0642\u0629 \u0642\u0628\u0644 \u0627\u0644\u062F\u062E\u0648\u0644", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV \u2014 \u0627\u062E\u062A\u0628\u0627\u0631 \u0645\u062D\u062A\u0627\u062C \u0645\u0633\u0627\u0631 \u062A\u0633\u062C\u064A\u0644 \u0643\u0627\u0645\u0644" },
  { n: 34, t: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0641\u0631\u064A\u062F", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  { n: 35, t: "\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 hash \u0628\u0645\u0644\u062D \u062E\u0627\u0635", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV \u2014 \u0627\u0644\u0647\u0627\u0634 \u0645\u0634 \u0641\u064A D1" },
  { n: 36, t: "\u0627\u0644\u062D\u0633\u0627\u0628 \u0645\u0631\u0628\u0648\u0637 \u0628\u062F\u0648\u0631", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  { n: 37, t: "\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0628\u062A\u062A\u0642\u0631\u0623 \u0645\u0646 \u0627\u0644\u062F\u0648\u0631 \u0641\u064A \u0643\u0644 \u0637\u0644\u0628", q: "SELECT count(*) v FROM rules WHERE key = 'perms_cached'" },
  { n: 38, t: "\u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0639\u0644\u0649 \u0627\u0644\u0633\u064A\u0631\u0641\u0631 \u0644\u0643\u0644 \u0645\u0633\u0627\u0631", fn: "gate" },
  { n: 39, t: "\u0627\u0644\u062D\u0642\u0648\u0644 \u0627\u0644\u062D\u0633\u0627\u0633\u0629 \u0628\u062A\u062A\u0634\u0627\u0644 \u0645\u0646 \u0627\u0644\u0631\u062F", fn: "strip" },
  { n: 40, t: "\u0625\u064A\u0642\u0627\u0641 \u062D\u0633\u0627\u0628 \u0628\u064A\u0642\u0637\u0639 \u062C\u0644\u0633\u062A\u0647", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  { n: 41, t: "\u0627\u0644\u062D\u0633\u0627\u0628 \u0627\u0644\u0645\u0631\u0641\u0648\u0636 \u0628\u064A\u062A\u0634\u0627\u0644", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  { n: 42, t: "\u0645\u0641\u064A\u0634 \u062F\u0648\u0631 \u064A\u062A\u0634\u0627\u0644 \u0648\u0639\u0644\u064A\u0647 \u062D\u0633\u0627\u0628\u0627\u062A", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  { n: 43, t: "\u062A\u063A\u064A\u064A\u0631 \u062F\u0648\u0631 \u062D\u0633\u0627\u0628 \u0628\u064A\u062A\u0633\u062C\u0644", q: "SELECT count(*) v FROM audit WHERE action LIKE '%role%' AND coalesce(detail,'') = ''" },
  { n: 44, t: "\u0645\u062D\u0627\u0648\u0644\u0629 \u062F\u062E\u0648\u0644 \u0641\u0627\u0634\u0644\u0629 \u0628\u062A\u062A\u0633\u062C\u0644", pending: "\u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0641\u064A KV" },
  // هـ. الدفعات
  { n: 45, t: "\u0627\u0644\u062F\u0641\u0639\u0629 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0641\u0631\u062F", q: "SELECT count(*) v FROM rel_payment WHERE voided = 0 AND member_id IS NULL" },
  { n: 46, t: "\u0631\u0642\u0645 \u0627\u0644\u0625\u064A\u0635\u0627\u0644 \u0641\u0631\u064A\u062F", q: "SELECT count(*) v FROM (SELECT receipt FROM rel_payment GROUP BY receipt HAVING count(*) > 1)" },
  { n: 47, t: "مفيش دفعة أكبر من المطلوب المسجّل", q: "SELECT count(*) v FROM members m WHERE (COALESCE((SELECT SUM(r.amount) FROM rel_payment r WHERE r.member_id = m.id AND r.voided = 0),0)) > (m.req + COALESCE((SELECT SUM(c.price) FROM rel_camp_reg r JOIN rel_camp c ON c.id = r.camp_id WHERE r.member_id = m.id),0)) AND (m.req + COALESCE((SELECT SUM(c.price) FROM rel_camp_reg r JOIN rel_camp c ON c.id = r.camp_id WHERE r.member_id = m.id),0)) > 0" },
  { n: 48, t: "\u0645\u0641\u064A\u0634 \u062F\u0641\u0639\u0629 \u0641\u064A \u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629", q: "SELECT count(*) v FROM rel_payment p JOIN lk_year y ON y.id = p.year_id WHERE y.closed_at IS NOT NULL" },
  { n: 49, t: "\u0645\u0641\u064A\u0634 \u062F\u0641\u0639\u0629 \u0644\u0641\u0631\u062F \u0645\u062C\u0645\u0651\u062F \u0623\u0648 \u0645\u0646\u0633\u062D\u0628", pending: "\u0645\u0641\u064A\u0634 \u062D\u0627\u0644\u0629 \u062A\u062C\u0645\u064A\u062F/\u0627\u0646\u0633\u062D\u0627\u0628 \u0639\u0644\u0649 \u0627\u0644\u0641\u0631\u062F" },
  { n: 50, t: "\u0645\u0641\u064A\u0634 \u062F\u0641\u0639\u0629 \u0628\u062A\u0627\u0631\u064A\u062E \u0641\u064A \u0627\u0644\u0645\u0633\u062A\u0642\u0628\u0644", q: "SELECT count(*) v FROM rel_payment WHERE ts IS NOT NULL AND datetime(ts) > datetime('now')" },
  { n: 51, t: "\u0627\u0644\u062A\u0635\u062D\u064A\u062D \u0628\u0639\u0643\u0633 \u0645\u0634 \u0628\u062A\u0639\u062F\u064A\u0644", q: "SELECT count(*) v FROM rel_payment WHERE voided = 1 AND (coalesce(voided_by,'') = '' OR coalesce(voided_ts,'') = '')" },
  { n: 52, t: "\u0627\u0644\u062F\u0641\u0639\u0629 \u0628\u062A\u062D\u0631\u0643 \u0643\u0644 \u0627\u0644\u0623\u0631\u0642\u0627\u0645 \u0641\u064A \u0645\u0639\u0627\u0645\u0644\u0629 \u0648\u0627\u062D\u062F\u0629", fn: "write52" },
  { n: 53, t: "كل مطلوب مسجّل متتبّع لصف في الشيت أو لتسجيل معسكر", q: "SELECT count(*) v FROM members m WHERE m.req > 0 AND m.sheet_row IS NULL AND NOT EXISTS (SELECT 1 FROM rel_camp_reg r WHERE r.member_id = m.id)" },
  { n: 54, t: "\u0627\u0644\u0645\u062F\u0641\u0648\u0639 = \u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u062F\u0641\u0639\u0627\u062A \u063A\u064A\u0631 \u0627\u0644\u0645\u0644\u063A\u064A\u0629", pending: "\u0645\u062D\u062A\u0627\u062C \u0645\u0642\u0627\u0631\u0646\u0629 \u0628\u064A\u0646 /api/money \u0648\u0634\u0627\u0634\u0629 \u0627\u0644\u0641\u0631\u062F \u2014 \u0627\u062E\u062A\u0628\u0627\u0631 \u0622\u0644\u064A \u0639\u0644\u0649 \u0645\u0633\u0627\u0631\u064A\u0646" },
  { n: 55, t: "دفعات المعسكر مش أكبر من إجمالي الدفعات", q: "SELECT count(*) v FROM (SELECT COALESCE((SELECT SUM(amount) FROM rel_payment WHERE voided=0 AND camp_id IS NOT NULL),0) a, COALESCE((SELECT SUM(amount) FROM rel_payment WHERE voided=0),0) b) WHERE a > b" },
  { n: 56, t: "\u0627\u0644\u062F\u0641\u0639\u0629 \u0627\u0644\u0643\u0628\u064A\u0631\u0629 \u0645\u062D\u062A\u0627\u062C\u0629 \u0645\u0648\u0627\u0641\u0642\u0629", pending: "\u0642\u0627\u0639\u062F\u0629 \u062D\u062F \u0627\u0644\u062F\u0641\u0639\u0629 \u0627\u0644\u0643\u0628\u064A\u0631\u0629 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644\u0629" },
  { n: 57, t: "\u0627\u0644\u0625\u064A\u0635\u0627\u0644 \u0628\u064A\u062A\u0648\u0644\u0651\u062F \u0645\u0646 \u0627\u0644\u0633\u064A\u0631\u0641\u0631", q: "SELECT count(*) v FROM rel_payment WHERE receipt IS NULL OR receipt = ''" },
  { n: 58, t: "\u062F\u0641\u0639\u0629 \u0627\u0644\u0643\u0627\u0634 \u0644\u064A\u0647\u0627 \u062D\u0631\u0643\u0629 \u062E\u0632\u0646\u0629 \u0645\u0631\u0628\u0648\u0637\u0629", q: "SELECT count(*) v FROM rel_payment r WHERE r.voided = 0 AND NOT EXISTS (SELECT 1 FROM rel_cash c WHERE c.payment_id = r.id)" },
  { n: 59, t: "\u062F\u0641\u0639\u0629 \u0648\u0644\u064A \u0627\u0644\u0623\u0645\u0631 \u0628\u062A\u062A\u0648\u0632\u0639 \u0639\u0644\u0649 \u0627\u0644\u0623\u062E\u0648\u0627\u062A", pending: "\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u062A\u0648\u0632\u064A\u0639 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644\u0629" },
  { n: 60, t: "\u0627\u0644\u062F\u0641\u0639\u0629 \u0628\u062A\u0638\u0647\u0631 \u0628\u0646\u0641\u0633 \u0627\u0644\u0631\u0642\u0645 \u0641\u064A \u0627\u0644\u0643\u0634\u0641 \u0648\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631", pending: "\u0645\u062D\u062A\u0627\u062C \u0645\u0642\u0627\u0631\u0646\u0629 \u0634\u0627\u0634\u062A\u064A\u0646 \u0622\u0644\u064A\u064B\u0627" },
  // و. الخزنة
  { n: 61, t: "\u062D\u0631\u0643\u0629 \u0627\u0644\u062E\u0632\u0646\u0629 \u0627\u062A\u062C\u0627\u0647 \u0648\u0645\u0628\u0644\u063A \u0645\u0648\u062C\u0628", q: 'SELECT count(*) v FROM rel_cash WHERE amount <= 0 OR direction NOT IN ("in","out")' },
  { n: 62, t: "\u0645\u0641\u064A\u0634 \u062D\u0631\u0643\u0629 \u062E\u0632\u0646\u0629 \u0628\u0644\u0627 \u0645\u0635\u062F\u0631", q: "SELECT count(*) v FROM rel_cash WHERE payment_id IS NULL AND coalesce(note,'') = ''" },
  { n: 63, t: "\u0631\u0635\u064A\u062F \u0627\u0644\u062E\u0632\u0646\u0629 = \u0627\u0644\u0648\u0627\u0631\u062F \u2212 \u0627\u0644\u0645\u0646\u0635\u0631\u0641", pending: "\u0645\u0641\u064A\u0634 \u0631\u0635\u064A\u062F \u0645\u062E\u0632\u0651\u0646 \u064A\u062A\u0642\u0627\u0631\u0646 \u2014 \u0627\u0644\u0631\u0635\u064A\u062F \u0628\u064A\u062A\u062D\u0633\u0628 \u0641\u064A \u0627\u0644\u0639\u0631\u0636" },
  { n: 64, t: "\u0645\u0641\u064A\u0634 \u0645\u0646\u0635\u0631\u0641 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0631\u0635\u064A\u062F", pending: "\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u062D\u062F \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644\u0629" },
  { n: 65, t: "\u0645\u0641\u064A\u0634 \u062A\u0639\u062F\u064A\u0644 \u0628\u0639\u062F \u0627\u0644\u0625\u0642\u0641\u0627\u0644 \u0627\u0644\u0634\u0647\u0631\u064A", pending: "\u0645\u0641\u064A\u0634 \u0625\u0642\u0641\u0627\u0644 \u0634\u0647\u0631\u064A" },
  { n: 66, t: "\u0625\u0644\u063A\u0627\u0621 \u0627\u0644\u062D\u0631\u0643\u0629 \u0628\u0639\u0643\u0633", pending: "\u0645\u0641\u064A\u0634 \u0639\u0643\u0633 \u0644\u062D\u0631\u0643\u0629 \u062E\u0632\u0646\u0629 \u0645\u0633\u062A\u0642\u0644\u0629" },
  { n: 67, t: "\u0643\u0644 \u062E\u0632\u0646\u0629 \u0644\u0647\u0627 \u0631\u0635\u064A\u062F \u0645\u0633\u062A\u0642\u0644 \u0648\u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A \u0645\u062C\u0645\u0648\u0639\u0647\u0645", q: 'SELECT count(*) v FROM rel_cash WHERE book IS NULL OR book = \'\'' },
  { n: 68, t: "\u0627\u0644\u0645\u0635\u0631\u0648\u0641 \u0641\u0648\u0642 \u062D\u062F \u0644\u0627\u0632\u0645 \u0645\u0644\u0627\u062D\u0638\u0629", pending: "\u0642\u0627\u0639\u062F\u0629 \u062D\u062F \u0627\u0644\u0645\u0635\u0631\u0648\u0641 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644\u0629" },
  // ز. المعسكرات
  { n: 69, t: "\u0627\u0644\u0645\u0639\u0633\u0643\u0631 \u0645\u0631\u0628\u0648\u0637 \u0628\u0633\u0646\u0629 \u0648\u0644\u0647 \u0633\u0639\u0631 \u062E\u0627\u0635", q: "SELECT count(*) v FROM rel_camp WHERE year_id IS NULL" },
  { n: 70, t: "\u0645\u0641\u064A\u0634 \u0627\u0634\u062A\u0631\u0627\u0643 \u0645\u0643\u0631\u0631 \u0641\u064A \u0645\u0639\u0633\u0643\u0631", q: "SELECT count(*) v FROM (SELECT camp_id, member_id FROM rel_camp_reg GROUP BY 1,2 HAVING count(*) > 1)" },
  { n: 71, t: "\u0633\u0639\u0629 \u0627\u0644\u0623\u062A\u0648\u0628\u064A\u0633 \u0644\u0647\u0627 \u062D\u062F \u0623\u0642\u0635\u0649", pending: "\u0627\u0644\u0633\u0639\u0629 \u0641\u064A config \u0646\u0635 \u2014 \u0645\u062D\u062A\u0627\u062C \u062C\u062F\u0648\u0644" },
  { n: 72, t: "\u062F\u0641\u0639\u0627\u062A \u0627\u0644\u0645\u0639\u0633\u0643\u0631 \u0628\u062A\u0631\u0648\u062D \u0644\u062E\u0632\u0646\u0629 \u0627\u0644\u0645\u0639\u0633\u0643\u0631", q: "SELECT count(*) v FROM rel_cash c JOIN rel_payment p ON p.id = c.payment_id WHERE p.camp_id IS NOT NULL AND c.book NOT LIKE '%camp%'" },
  { n: 73, t: "\u0625\u0644\u063A\u0627\u0621 \u0645\u0639\u0633\u0643\u0631 \u0628\u064A\u0644\u063A\u064A \u0627\u0631\u062A\u0628\u0627\u0637\u0627\u062A\u0647", pending: "\u0645\u0641\u064A\u0634 \u0625\u0644\u063A\u0627\u0621 \u0645\u0639\u0633\u0643\u0631" },
  { n: 74, t: "\u0627\u0644\u0623\u0646\u0634\u0637\u0629 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0642\u0637\u0627\u0639/\u0645\u0631\u062D\u0644\u0629", pending: "\u0645\u0641\u064A\u0634 \u062C\u062F\u0648\u0644 \u0623\u0646\u0634\u0637\u0629 \u0645\u0633\u062A\u0642\u0644" },
  { n: 75, t: "\u0645\u0641\u064A\u0634 \u0646\u0634\u0627\u0637 \u0641\u064A \u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629", pending: "\u0645\u0641\u064A\u0634 \u062C\u062F\u0648\u0644 \u0623\u0646\u0634\u0637\u0629" },
  { n: 76, t: "\u062A\u0642\u0631\u064A\u0631 \u0627\u0644\u0645\u0639\u0633\u0643\u0631 = \u0645\u0634\u062A\u0631\u0643\u064A\u0646 + \u0645\u062F\u0641\u0648\u0639 + \u0628\u0627\u0642\u064A", pending: "\u0645\u0641\u064A\u0634 \u062A\u0633\u062C\u064A\u0644\u0627\u062A \u0645\u0639\u0633\u0643\u0631 \u0644\u0633\u0647 (\u0660 \u0635\u0641)" },
  // ح. الحضور
  { n: 77, t: "\u0633\u062C\u0644 \u062D\u0636\u0648\u0631 \u0648\u0627\u062D\u062F \u0644\u0643\u0644 \u0641\u0631\u062F \u0641\u064A \u0627\u0644\u064A\u0648\u0645", q: "SELECT count(*) v FROM (SELECT member_id, meeting_date FROM rel_attendance GROUP BY 1,2 HAVING count(*) > 1)" },
  { n: 78, t: "\u0627\u0644\u063A\u064A\u0627\u0628 \u0627\u0644\u0645\u062A\u062A\u0627\u0644\u064A \u0628\u064A\u062A\u062D\u0633\u0628", pending: "\u0645\u0641\u064A\u0634 \u062D\u0636\u0648\u0631 \u0645\u0633\u062C\u0644 \u0644\u0633\u0647 (\u0660 \u0635\u0641)" },
  { n: 79, t: "\u062D\u062F \u0627\u0644\u063A\u064A\u0627\u0628 \u0631\u0642\u0645 \u0641\u064A \u0645\u062D\u0631\u0643 \u0627\u0644\u0642\u0648\u0627\u0639\u062F", q: "SELECT count(*) v FROM rules WHERE key = 'absDays'" },
  { n: 80, t: "\u0645\u0641\u064A\u0634 \u062D\u0636\u0648\u0631 \u0644\u0641\u0631\u062F \u0645\u0646\u0633\u062D\u0628", pending: "\u0645\u0641\u064A\u0634 \u062D\u0627\u0644\u0629 \u0627\u0646\u0633\u062D\u0627\u0628" },
  { n: 81, t: "\u0645\u0641\u064A\u0634 \u062D\u0636\u0648\u0631 \u0641\u064A \u062A\u0627\u0631\u064A\u062E \u0645\u0633\u062A\u0642\u0628\u0644\u064A", q: "SELECT count(*) v FROM rel_attendance WHERE date(meeting_date) > date('now')" },
  { n: 82, t: "\u062A\u0639\u062F\u064A\u0644 \u062D\u0636\u0648\u0631 \u0642\u062F\u064A\u0645 \u0628\u064A\u0633\u062C\u0644 \u0623\u062B\u0631", pending: "\u0645\u0641\u064A\u0634 \u062D\u0636\u0648\u0631 \u0645\u0633\u062C\u0644" },
  // ط. المخزن
  { n: 83, t: "\u0627\u0644\u0635\u0646\u0641 \u0644\u0647 \u0631\u0635\u064A\u062F \u0648\u0627\u0644\u062D\u0631\u0643\u0629 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0641\u0631\u062F", pending: "\u062C\u062F\u0648\u0644 \u062D\u0631\u0643\u0627\u062A \u0627\u0644\u0645\u062E\u0632\u0646 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644" },
  { n: 84, t: "\u0645\u0641\u064A\u0634 \u062E\u0631\u0648\u062C \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0645\u0648\u062C\u0648\u062F", pending: "\u0645\u0641\u064A\u0634 \u062D\u0631\u0643\u0627\u062A \u0645\u062E\u0632\u0646" },
  { n: 85, t: "\u0645\u0641\u064A\u0634 \u0625\u0631\u062C\u0627\u0639 \u0628\u062F\u0648\u0646 \u062E\u0631\u0648\u062C \u0633\u0627\u0628\u0642", pending: "\u0645\u0641\u064A\u0634 \u062D\u0631\u0643\u0627\u062A \u0645\u062E\u0632\u0646" },
  { n: 86, t: "\u0627\u0644\u0639\u0647\u062F\u0629 \u0645\u0631\u0628\u0648\u0637\u0629 \u0628\u0641\u0631\u062F \u0648\u0646\u0642\u0644\u0647\u0627 \u062D\u0631\u0643\u0629", q: "SELECT count(*) v FROM rel_custody WHERE member_id IS NULL" },
  { n: 87, t: "\u0645\u0641\u064A\u0634 \u062D\u0630\u0641 \u0635\u0646\u0641 \u0639\u0644\u064A\u0647 \u062D\u0631\u0643\u0627\u062A", pending: "\u0645\u0641\u064A\u0634 \u062D\u0631\u0643\u0627\u062A \u0645\u062E\u0632\u0646" },
  { n: 88, t: "\u0643\u0644 \u062D\u0631\u0643\u0629 \u0645\u062E\u0632\u0646 \u0644\u0647\u0627 \u062A\u0648\u0642\u064A\u062A \u0648\u0645\u064A\u0646 \u0639\u0645\u0644\u0647\u0627", q: "SELECT count(*) v FROM rel_custody WHERE ts IS NULL OR coalesce(recorded_by,'') = ''" },
  // ي. التقارير
  { n: 89, t: "كل رقم من دالة الحساب الواحدة (المطلوب ناقص المدفوع)", q: "SELECT count(*) v FROM members m WHERE m.left_amt <> MAX((m.req + COALESCE((SELECT SUM(c.price) FROM rel_camp_reg r JOIN rel_camp c ON c.id = r.camp_id WHERE r.member_id = m.id),0)) - (COALESCE((SELECT SUM(r.amount) FROM rel_payment r WHERE r.member_id = m.id AND r.voided = 0),0)), 0)" },
  { n: 90, t: "\u0627\u0644\u0641\u0644\u0627\u062A\u0631 \u0645\u062A\u0631\u0627\u0628\u0637\u0629 \u0648\u0628\u062A\u062D\u062F\u0651\u062B \u0627\u0644\u0623\u0639\u062F\u0627\u062F", fn: "chain" },
  { n: 91, t: "\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631 \u0648\u0627\u0644\u062A\u0635\u062F\u064A\u0631 \u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0645\u062E\u062A\u0644\u0641\u0629", fn: "exportGate" },
  { n: 92, t: "\u0645\u0641\u064A\u0634 \u0623\u0633\u0645\u0627\u0621 \u0641\u064A \u0627\u0644\u062A\u0635\u062F\u064A\u0631 \u0628\u062F\u0648\u0646 \u0635\u0644\u0627\u062D\u064A\u0629", fn: "noNames" },
  { n: 93, t: "\u0627\u0644\u062A\u0642\u0631\u064A\u0631 \u0627\u0644\u0633\u0646\u0648\u064A \u0639\u0644\u0649 \u0628\u064A\u0627\u0646\u0627\u062A \u0645\u0642\u0641\u0648\u0644\u0629", pending: "\u0645\u0641\u064A\u0634 \u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629 \u0644\u0633\u0647" },
  { n: 94, t: "\u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062A\u0642\u0631\u064A\u0631 = \u0627\u0644\u062E\u0632\u0646\u0629 \u0648\u0627\u0644\u062F\u0641\u0639\u0627\u062A", q: 'SELECT abs((SELECT coalesce(sum(CASE direction WHEN "in" THEN amount ELSE -amount END),0) FROM rel_cash) - (SELECT coalesce(sum(amount),0) FROM rel_payment WHERE voided = 0)) v' },
  // ك. السنين
  { n: 95, t: "\u0627\u0644\u0633\u0646\u0629 \u0643\u064A\u0627\u0646 \u0644\u0647\u0627 \u0628\u062F\u0627\u064A\u0629 \u0648\u0646\u0647\u0627\u064A\u0629 \u0648\u0633\u0639\u0631", q: 'SELECT count(*) v FROM lk_year WHERE coalesce(starts,\'\') = \'\' OR coalesce(ends,\'\') = \'\'' },
  { n: 96, t: "\u0633\u0646\u0629 \u0648\u0627\u062D\u062F\u0629 \u0628\u0633 \u0645\u0641\u062A\u0648\u062D\u0629 \u0644\u0644\u062A\u0639\u062F\u064A\u0644", pending: "\u0645\u0641\u064A\u0634 \u062A\u0639\u062F\u062F \u0633\u0646\u064A\u0646 \u0645\u0641\u062A\u0648\u062D\u0629 \u0644\u0633\u0647" },
  { n: 97, t: "\u0627\u0644\u0625\u0642\u0641\u0627\u0644 \u0628\u064A\u0645\u0646\u0639 \u0627\u0644\u0643\u062A\u0627\u0628\u0629", pending: "\u0645\u0641\u064A\u0634 \u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629" },
  { n: 98, t: "\u0646\u0642\u0644 \u0627\u0644\u0641\u0631\u062F \u0639\u0646\u062F \u0627\u0644\u0625\u0642\u0641\u0627\u0644 \u0628\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0645\u0631\u062D\u0644\u0629", pending: "\u0645\u0641\u064A\u0634 \u0633\u0646\u0629 \u0645\u0642\u0641\u0648\u0644\u0629" },
  { n: 99, t: "\u0645\u0641\u064A\u0634 \u0633\u0646\u0629 \u062A\u062A\u062D\u0630\u0641 \u0648\u0639\u0644\u064A\u0647\u0627 \u062F\u0641\u0639\u0627\u062A", pending: "\u0645\u0641\u064A\u0634 \u062D\u0630\u0641 \u0633\u0646\u0629" },
  // ل. التدقيق
  { n: 100, t: "\u0643\u0644 \u0643\u062A\u0627\u0628\u0629 \u0628\u062A\u0633\u062C\u0644 \u0645\u064A\u0646 \u0648\u0625\u064A\u0647 \u0648\u0642\u0628\u0644 \u0648\u0628\u0639\u062F", q: "SELECT count(*) v FROM audit WHERE coalesce(actor,'') = '' OR coalesce(action,'') = ''" },
  { n: 101, t: "\u0645\u0641\u064A\u0634 \u062A\u0639\u062F\u064A\u0644 \u0645\u0646 \u063A\u064A\u0631 \u0623\u062B\u0631", q: 'SELECT count(*) v FROM audit WHERE coalesce(ts,\'\') = \'\'' },
  { n: 102, t: "\u062A\u062F\u0642\u064A\u0642: \u0639\u062F\u062F \u0627\u0644\u0642\u0637\u0627\u0639\u0627\u062A = \u0639\u062F\u062F \u0627\u0644\u0623\u0641\u0631\u0627\u062F", q: "SELECT (SELECT count(*) FROM members) - (SELECT coalesce(sum(cnt),0) FROM (SELECT count(*) cnt FROM members GROUP BY sector)) v" },
  { n: 103, t: "\u062A\u062F\u0642\u064A\u0642: \u0627\u0644\u062E\u0632\u0646\u0629 = \u0627\u0644\u062F\u0641\u0639\u0627\u062A \u2212 \u0627\u0644\u0645\u0635\u0631\u0648\u0641\u0627\u062A", q: 'SELECT abs((SELECT coalesce(sum(CASE direction WHEN "in" THEN amount ELSE -amount END),0) FROM rel_cash) - (SELECT coalesce(sum(amount),0) FROM rel_payment WHERE voided = 0)) v' },
  { n: 104, t: "كل دفعة مربوطة بمعسكر لازم المعسكر يكون موجود", q: "SELECT count(*) v FROM rel_payment r WHERE r.camp_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM rel_camp c WHERE c.id = r.camp_id)" },
  { n: 105, t: "\u062A\u062F\u0642\u064A\u0642: \u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631 = \u0623\u0631\u0642\u0627\u0645 \u0627\u0644\u062F\u0641\u0639\u0627\u062A", pending: "\u0645\u062D\u062A\u0627\u062C \u0645\u0642\u0627\u0631\u0646\u0629 \u0628\u064A\u0646 /api/report \u0648/api/money \u0622\u0644\u064A\u064B\u0627" },
  { n: 106, t: "\u0627\u0644\u062A\u062F\u0642\u064A\u0642 \u062A\u0644\u0642\u0627\u0626\u064A \u0648\u0627\u0644\u0625\u0646\u0630\u0627\u0631 \u0628\u064A\u0638\u0647\u0631 \u0641\u064A \u0634\u0627\u0634\u0629", q: "SELECT 1 - count(*) v FROM rules WHERE key = 'custody_days' AND enabled = 1" },
  { n: 107, t: "\u0643\u0644 \u062F\u0641\u0639\u0629 \u0644\u064A\u0647\u0627 \u0645\u0633\u0627\u0631 \u0639\u0643\u0633 \u0648\u0645\u0631\u062C\u0639 \u0644\u0644\u0623\u0635\u0644", q: "SELECT count(*) v FROM rel_cash WHERE payment_id IS NOT NULL AND payment_id NOT IN (SELECT id FROM rel_payment)" },
  // م. محرك القواعد
  { n: 108, t: "\u0627\u0644\u0642\u0648\u0627\u0639\u062F \u0641\u064A \u062C\u062F\u0648\u0644 \u0645\u0634 \u0641\u064A \u0627\u0644\u0643\u0648\u062F", fn: "rulesStore" },
  { n: 109, t: "\u0644\u0643\u0644 \u0642\u0627\u0639\u062F\u0629 \u0645\u0641\u062A\u0627\u062D \u0648\u0642\u064A\u0645\u0629 \u0648\u0646\u0648\u0639 \u0648\u0648\u0635\u0641 \u0648\u0645\u064A\u0646 \u0639\u062F\u0651\u0644\u0647\u0627", q: "SELECT count(*) v FROM rules WHERE coalesce(key,'') = '' OR coalesce(label,'') = '' OR coalesce(kind,'') = ''" },
  { n: 110, t: "\u0627\u0644\u0642\u0648\u0627\u0639\u062F \u0628\u062A\u062A\u0642\u0631\u0623 \u0641\u064A \u0627\u0644\u0633\u064A\u0631\u0641\u0631", fn: "ruleRead" },
  { n: 111, t: "\u0627\u0644\u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u063A\u0644\u0637 \u0628\u062A\u062A\u0631\u0641\u0636 \u0639\u0646\u062F \u0627\u0644\u062D\u0641\u0638", pending: "\u0645\u062D\u062A\u0627\u062C \u0627\u062E\u062A\u0628\u0627\u0631 \u0643\u062A\u0627\u0628\u0629 \u0639\u0644\u0649 /api/rules" },
  { n: 112, t: "\u0645\u0641\u064A\u0634 \u0642\u0627\u0639\u062F\u0629 \u0628\u062A\u062A\u0634\u0627\u0644 \u2014 \u0628\u062A\u062A\u0642\u0641\u0644", q: "SELECT count(*) v FROM rules WHERE enabled NOT IN (0,1)" },
  { n: 113, t: "\u0627\u0644\u0642\u0648\u0627\u0639\u062F \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A\u0629 \u0628\u062A\u062A\u062D\u0645\u0651\u0644 \u0645\u0631\u0629 \u0648\u0627\u062D\u062F\u0629", pending: "\u0645\u062D\u062A\u0627\u062C \u0641\u062D\u0635 \u0645\u0633\u0627\u0631 \u0627\u0644\u062A\u062D\u0645\u064A\u0644" },
  { n: 114, t: "\u0643\u0644 \u0642\u0627\u0639\u062F\u0629 \u0644\u064A\u0647\u0627 \u0627\u062E\u062A\u0628\u0627\u0631 \u0622\u0644\u064A \u0641\u064A \u0634\u0627\u0634\u0629 \u0627\u0644\u0642\u0648\u0627\u0639\u062F", pending: "\u0627\u0644\u0634\u0627\u0634\u0629 \u0644\u0633\u0647 \u0628\u062A\u0639\u0631\u0636 \u0627\u0644\u0646\u062A\u0627\u064A\u062C \u2014 \u0627\u0644\u0631\u0628\u0637 \u0644\u0643\u0644 \u0642\u0627\u0639\u062F\u0629 \u062C\u0627\u064A" },
  { n: 115, t: "\u062A\u0639\u0627\u0631\u0636 \u0628\u064A\u0646 \u0642\u0627\u0639\u062F\u062A\u064A\u0646 \u0628\u064A\u0638\u0647\u0631 \u0643\u062A\u062D\u0630\u064A\u0631", pending: "\u0643\u0634\u0641 \u0627\u0644\u062A\u0639\u0627\u0631\u0636 \u0644\u0633\u0647 \u0645\u0634 \u0645\u062A\u0639\u0645\u0644" },
  { n: 116, t: "\u0633\u064A\u0646\u0627\u0631\u064A\u0648 \u0643\u0627\u0645\u0644 \u0645\u0646 \u0627\u0644\u062D\u0633\u0627\u0628 \u0644\u0644\u062A\u062F\u0642\u064A\u0642 = \u0635\u0641\u0631 \u0641\u0631\u0642", pending: "\u0645\u062D\u062A\u0627\u062C \u0645\u0633\u0627\u0631 \u062D\u0633\u0627\u0628 \u0643\u0627\u0645\u0644 (\u062A\u0633\u062C\u064A\u0644 \u2192 \u0645\u0648\u0627\u0641\u0642\u0629 \u2192 \u062F\u0641\u0639\u0629)" }
];
var FN = {
  gate: /* @__PURE__ */ __name(async (env, h) => {
    const adm = { kind: "master" };
    const gl = { kind: "account", perms: { view: "view" } };
    const none = { kind: "account", perms: {} };
    const sl = { kind: "account", perms: { view: "view", money: "view", paid: "view", nid: "view", health: "view" } };
    const C = [];
    ["/api/pays", "/api/cash", "/api/data", "/api/export", "/api/rules", "/api/settings"].forEach((u) => C.push([adm, u, "GET", 200]));
    ["/api/pay", "/api/pay2", "/api/years", "/api/rules"].forEach((u) => C.push([adm, u, "POST", 200]));
    ["/api/pays", "/api/cash", "/api/export"].forEach((u) => C.push([gl, u, "GET", 403]));
    ["/api/pay", "/api/pay2", "/api/import", "/api/rules", "/api/years"].forEach((u) => C.push([gl, u, "POST", 403]));
    C.push([gl, "/api/data", "GET", 200], [gl, "/api/rules", "GET", 200]);
    ["/api/data", "/api/pays", "/api/export", "/api/rules"].forEach((u) => C.push([none, u, "GET", 403]));
    C.push([sl, "/api/export", "GET", 403], [sl, "/api/pays", "GET", 200], [sl, "/api/pay", "POST", 403]);
    const bad2 = C.filter((c) => h.gateOf(c[0], c[1], c[2]) !== c[3]);
    const AP = [
      [{ kind: "master" }, true],
      [{ kind: "account", perms: { view: "edit", money: "edit", paid: "edit" } }, false],
      [{ kind: "account", perms: { view: "view", money: "edit" } }, false],
      [{ kind: "account", perms: { money: "edit", accounts: "edit" } }, true],
      [{ kind: "account", perms: {} }, false],
      [null, false]
    ];
    const bad22 = AP.filter((c) => h.isAdminMoney(c[0]) !== c[1]);
    return { v: bad2.length + bad22.length, note: C.length + " \u062D\u0627\u0644\u0629 \u0635\u0644\u0627\u062D\u064A\u0629 + " + AP.length + " \u062D\u0627\u0644\u0629 \u0645\u0633\u062D" };
  }, "gate"),
  strip: /* @__PURE__ */ __name(async (env, h) => {
    const row = { name: "x", ph: "1", p1: "2", p2: "3", p3: "4", h: "z", pd: 1, rq: 1, lf: 1 };
    const lo = h.stripRow({ kind: "account", perms: { view: "view" } }, row);
    const hi = h.stripRow({ kind: "master" }, row);
    let bad2 = 0;
    if (lo.ph || lo.p1 || lo.p2 || lo.p3) bad2++;
    if ("h" in lo || "pd" in lo || "rq" in lo || "lf" in lo) bad2++;
    if (hi.ph !== "1" || hi.h !== "z" || hi.pd !== 1) bad2++;
    return { v: bad2 };
  }, "strip"),
  exportGate: /* @__PURE__ */ __name(async (env, h) => {
    let bad2 = 0;
    if (h.gateOf({ kind: "account", perms: { view: "view" } }, "/api/export", "GET") !== 403) bad2++;
    if (h.gateOf({ kind: "account", perms: { export: "view" } }, "/api/export", "GET") !== 200) bad2++;
    if (h.gateOf({ kind: "master" }, "/api/export", "GET") !== 200) bad2++;
    return { v: bad2 };
  }, "exportGate"),
  noNames: /* @__PURE__ */ __name(async (env, h) => {
    let bad2 = 0;
    const lo = h.stripRow({ kind: "account", perms: { view: "view" } }, { ph: "5", p1: "5", p2: "5", p3: "5" });
    if (lo.ph || lo.p1 || lo.p2 || lo.p3) bad2++;
    if (h.gateOf({ kind: "account", perms: {} }, "/api/export", "GET") !== 403) bad2++;
    return { v: bad2 };
  }, "noNames"),
  chain: /* @__PURE__ */ __name(async (env) => {
    const one = /* @__PURE__ */ __name(async (q) => { const r = await env.DB.prepare(q).first(); return r ? Number(r.v || 0) : 0; }, "one");
    const tot = await one("SELECT count(*) v FROM members");
    const bySec = await one("SELECT sum(n) v FROM (SELECT count(*) n FROM members GROUP BY sector)");
    const byStage = await one("SELECT sum(n) v FROM (SELECT count(*) n FROM members GROUP BY sector, stage)");
    const paidN = await one("SELECT count(*) v FROM members m WHERE (m.paid + coalesce((SELECT sum(r.amount) FROM rel_payment r WHERE r.member_id = m.id AND r.voided = 0 AND r.reflected = 0),0)) > 0");
    const unpaidN = await one("SELECT count(*) v FROM members m WHERE (m.paid + coalesce((SELECT sum(r.amount) FROM rel_payment r WHERE r.member_id = m.id AND r.voided = 0 AND r.reflected = 0),0)) = 0");
    const att = await one("SELECT count(*) v FROM members m WHERE EXISTS (SELECT 1 FROM rel_attendance a WHERE a.member_id = m.id)");
    const noatt = await one("SELECT count(*) v FROM members m WHERE NOT EXISTS (SELECT 1 FROM rel_attendance a WHERE a.member_id = m.id)");
    let bad2 = 0;
    if (bySec !== tot) bad2++;
    if (byStage !== tot) bad2++;
    if (paidN + unpaidN !== tot) bad2++;
    if (att + noatt !== tot) bad2++;
    return { v: bad2 };
  }, "chain"),
  ruleRead: /* @__PURE__ */ __name(async (env, h) => {
    const rows = (await env.DB.prepare("SELECT key, value, enabled FROM rules").all()).results || [];
    let bad2 = 0;
    for (const r of rows) {
      const got = await h.ruleVal(env, r.key, "__dflt__");
      const want = r.enabled ? r.value : "__dflt__";
      if (String(got) !== String(want)) bad2++;
    }
    if (await h.ruleVal(env, "__no_such_rule__", "D") !== "D") bad2++;
    return { v: bad2, note: rows.length + " \u0642\u0627\u0639\u062F\u0629" };
  }, "ruleRead"),
  rulesStore: /* @__PURE__ */ __name(async (env, h) => {
    if (!h || !h.ruleVal) return { pending: "\u0645\u062D\u0631\u0643 \u0627\u0644\u0642\u0648\u0627\u0639\u062F \u0645\u0634 \u0645\u062A\u0627\u062D \u0641\u064A \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631" };
    const keys = ["absence_limit", "custody_days", "signup_auto"];
    let bad = 0;
    const notes = [];
    for (const k of keys) {
      const v = await h.ruleVal(env, k, "__none__");
      if (String(v) === "__none__") {
        bad++;
        notes.push(k + ": \u0645\u0634 \u0641\u064A \u0627\u0644\u0645\u062E\u0632\u0646");
      }
    }
    return { v: bad, note: notes.join(" \xB7 ") || "\u0627\u0644\u0642\u0648\u0627\u0639\u062F \u0627\u0644\u062A\u0644\u0627\u062A\u0629 \u0645\u0642\u0631\u0648\u0621\u0629 \u0645\u0646 \u0627\u0644\u0645\u062E\u0632\u0646" };
  }, "rulesStore"),
  write52: /* @__PURE__ */ __name(async (env, h) => {
    if (!h.write) return { pending: "\u0628\u064A\u0634\u062A\u063A\u0644 \u0628\u0640 ?write=1 \u0628\u0633 (\u0628\u064A\u0643\u062A\u0628 \u0635\u0641 \u062A\u062C\u0631\u064A\u0628\u064A \u0648\u064A\u0645\u0633\u062D\u0647)" };
    const q1 = /* @__PURE__ */ __name(async (q, ...b) => env.DB.prepare(q).bind(...b).first(), "q1");
    const kseq = await env.SCOUT_KV.get("seq");
    const kled = await env.SCOUT_KV.get("ledger");
    const kcash = await env.SCOUT_KV.get("cash");
    const created = { m: [] };
    let bad2 = 0;
    const notes = [];
    try {
      const mk = /* @__PURE__ */ __name(async (name) => {
        const r = await env.DB.prepare("INSERT INTO members(sector, name, req, paid, left_amt) VALUES('__T32__', ?, 0, 0, 0)").bind(name).run();
        const m = await q1("SELECT id FROM members WHERE sector='__T32__' AND name = ?", name);
        created.m.push(m.id);
        return m.id;
      }, "mk");
      const reg = await mk("__TEST32__ \u0645\u0633\u062C\u0644");
      const noreg = await mk("__TEST32__ \u063A\u064A\u0631 \u0645\u0633\u062C\u0644");
      const camp = await q1("SELECT id, year_id FROM rel_camp ORDER BY id LIMIT 1");
      await env.DB.prepare("INSERT INTO rel_camp_reg(camp_id, member_id, ts) VALUES(?,?,?)").bind(camp.id, reg, (/* @__PURE__ */ new Date()).toISOString()).run();
      const r1 = await h.recordPayment(env, { memberId: reg, key: "__T32__|0", amount: 7, way: "Cash", actor: "selftest" });
      const r2 = await h.recordPayment(env, { memberId: noreg, key: "__T32__|0", amount: 3, way: "Cash", actor: "selftest" });
      if (!r1.ok || !r2.ok) bad2++;
      const p1 = await q1("SELECT camp_id, year_id, amount FROM rel_payment WHERE member_id = ?", reg);
      const p2 = await q1("SELECT camp_id, year_id FROM rel_payment WHERE member_id = ?", noreg);
      const c1 = await q1("SELECT count(*) n FROM rel_cash WHERE payment_id IN (SELECT id FROM rel_payment WHERE member_id = ?)", reg);
      const m1 = await q1("SELECT paid FROM members WHERE id = ?", reg);
      if (!p1 || p1.camp_id !== camp.id) {
        bad2++;
        notes.push("camp_id \u0645\u0634 \u0627\u062A\u0631\u0628\u0637");
      }
      if (p1 && (p1.year_id == null ? null : p1.year_id) !== (camp.year_id == null ? null : camp.year_id)) {
        bad2++;
        notes.push("year_id \u063A\u0644\u0637");
      }
      if (!p2 || p2.camp_id != null || p2.year_id != null) {
        bad2++;
        notes.push("\u063A\u064A\u0631 \u0627\u0644\u0645\u0633\u062C\u0644 \u0627\u062A\u062E\u0645\u0651\u0646 \u0644\u0647 \u0645\u0639\u0633\u0643\u0631");
      }
      if (!c1 || c1.n !== 1) {
        bad2++;
        notes.push("\u0627\u0644\u062E\u0632\u0646\u0629");
      }
      if (!m1 || Number(m1.paid) !== 7) {
        bad2++;
        notes.push("members.paid");
      }
      const pr = await q1("SELECT id, receipt FROM rel_payment WHERE member_id = ?", noreg);
      if (!pr) {
        bad2++;
        notes.push("\u0645\u0641\u064A\u0634 \u062F\u0641\u0639\u0629 \u062A\u062A\u0644\u063A\u064A");
      } else {
        await env.DB.prepare("UPDATE rel_payment SET voided = 1 WHERE id = ?").bind(pr.id).run();
        const pg = await h.purgeVoid(env, pr.receipt, "selftest");
        if (!pg || !pg.ok) {
          bad2++;
          notes.push("\u0627\u0644\u0645\u0633\u062D \u0631\u0641\u0636: " + (pg && pg.error || ""));
        }
        const g1 = await q1("SELECT count(*) n FROM rel_payment WHERE id = ?", pr.id);
        const g2 = await q1("SELECT count(*) n FROM rel_cash WHERE payment_id = ?", pr.id);
        if (!g1 || g1.n !== 0) {
          bad2++;
          notes.push("\u0627\u0644\u062F\u0641\u0639\u0629 \u0627\u0644\u0645\u0644\u063A\u064A\u0629 \u0644\u0633\u0647 \u0645\u0648\u062C\u0648\u062F\u0629");
        }
        if (!g2 || g2.n !== 0) {
          bad2++;
          notes.push("\u0642\u064A\u062F \u0627\u0644\u062E\u0632\u0646\u0629 \u0644\u0633\u0647 \u0645\u0648\u062C\u0648\u062F");
        }
        const act = await q1("SELECT count(*) n FROM rel_payment WHERE member_id = ? AND voided = 0", noreg);
        if (act && act.n !== 0) {
          bad2++;
          notes.push("\u0645\u0633\u062D \u062F\u0641\u0639\u0629 \u0646\u0634\u0637\u0629");
        }
      }
    } finally {
      for (const id of created.m) {
        await env.DB.prepare("DELETE FROM rel_cash WHERE payment_id IN (SELECT id FROM rel_payment WHERE member_id = ?)").bind(id).run();
        await env.DB.prepare("DELETE FROM rel_payment WHERE member_id = ?").bind(id).run();
        await env.DB.prepare("DELETE FROM rel_camp_reg WHERE member_id = ?").bind(id).run();
        await env.DB.prepare("DELETE FROM members WHERE id = ?").bind(id).run();
      }
      const rest = /* @__PURE__ */ __name(async (k, v) => {
        if (v == null) await env.SCOUT_KV.delete(k);
        else await env.SCOUT_KV.put(k, v);
      }, "rest");
      await rest("seq", kseq);
      await rest("ledger", kled);
      await rest("cash", kcash);
    }
    return { v: bad2, note: notes.join(" \xB7 ") || "\u062F\u0641\u0639\u062A\u064A\u0646 \u062A\u062C\u0631\u064A\u0628\u064A\u062A\u064A\u0646 + \u0645\u0633\u062D \u062D\u0631\u0643\u0629 \u0645\u0644\u063A\u064A\u0629" };
  }, "write52")
};
async function runTests(env, h) {
  const out = [];
  for (const x2 of TESTS) {
    if (x2.pending) {
      out.push({ n: x2.n, t: x2.t, status: "pending", why: x2.pending });
      continue;
    }
    if (x2.fn) {
      try {
        const r = await FN[x2.fn](env, h || {});
        if (r.pending) out.push({ n: x2.n, t: x2.t, status: "pending", why: r.pending });
        else out.push({ n: x2.n, t: x2.t, status: r.v === 0 ? "pass" : "fail", got: r.v, want: 0, why: r.note || void 0 });
      } catch (e) {
        out.push({ n: x2.n, t: x2.t, status: "error", why: String(e && e.message || e).slice(0, 120) });
      }
      continue;
    }
    try {
      const r = await env.DB.prepare(x2.q).first();
      const v = r ? Number(r.v) : 0;
      const want = x2.eq == null ? 0 : x2.eq;
      const ok = x2.ne ? v > want : v === want;
      out.push({ n: x2.n, t: x2.t, status: ok ? "pass" : "fail", got: v, want });
    } catch (e) {
      out.push({ n: x2.n, t: x2.t, status: "error", why: String(e && e.message || e).slice(0, 120) });
    }
  }
  const c = { pass: 0, fail: 0, pending: 0, error: 0 };
  out.forEach((x2) => {
    c[x2.status] = (c[x2.status] || 0) + 1;
  });
  return { total: out.length, counts: c, results: out };
}
__name(runTests, "runTests");

