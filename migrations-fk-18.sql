-- D-18: مفاتيح خارجية على قاعدة الاختبار بس. ممنوع تشغيله على القاعدة الحية.
-- الترتيب: مجموعات صغيرة، وكل مجموعة تتوقف لو كسرت اختبار.
-- audit.member_id مرفوض بتصميم (سجل تاريخ). users.role_id مرفوض دلوقتي (قرار D-18).
-- group_id مفيش له جدول هدف في المخطط الحالي.

-- ===== المجموعة أ: أهم أعمدة الفلوس والحضور والعهدة =====
alter table public.rel_member_fee add constraint fk_member_fee_member
  foreign key (member_id) references public.members(id);
alter table public.rel_attendance add constraint fk_attendance_member
  foreign key (member_id) references public.members(id);
alter table public.rel_custody add constraint fk_custody_member
  foreign key (member_id) references public.members(id);
alter table public.act_reg add constraint fk_act_reg_member
  foreign key (member_id) references public.members(id);

-- ===== المجموعة ب: الرسوم =====
alter table public.rel_member_fee add constraint fk_member_fee_fee
  foreign key (fee_id) references public.lk_fee(id);
alter table public.lk_fee_option add constraint fk_fee_option_fee
  foreign key (fee_id) references public.lk_fee(id);

-- ===== المجموعة ج: المعسكرات والسنين والدفعات =====
alter table public.rel_camp add constraint fk_camp_year
  foreign key (year_id) references public.lk_year(id);
alter table public.rel_camp_reg add constraint fk_camp_reg_camp
  foreign key (camp_id) references public.rel_camp(id);
alter table public.rel_camp_reg add constraint fk_camp_reg_member
  foreign key (member_id) references public.members(id);
alter table public.rel_payment add constraint fk_payment_camp
  foreign key (camp_id) references public.rel_camp(id);
alter table public.rel_payment add constraint fk_payment_member
  foreign key (member_id) references public.members(id);
alter table public.rel_payment add constraint fk_payment_year
  foreign key (year_id) references public.lk_year(id);

-- ===== المجموعة د: الشارات والوظائف والرسوم المدفوعة =====
alter table public.badge_att add constraint fk_badge_att_member
  foreign key (member_id) references public.members(id);
alter table public.badge_raw add constraint fk_badge_raw_member
  foreign key (member_id) references public.members(id);
alter table public.rel_fee_pay add constraint fk_fee_pay_member
  foreign key (member_id) references public.members(id);
alter table public.rel_position add constraint fk_position_member
  foreign key (member_id) references public.members(id);
