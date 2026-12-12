# فحص اليتامى قبل أي مفتاح خارجي (D-17 · خطوة ١)

قراءة بس — مفيش أي تعديل. كل عمود: عدد الصفوف اللي فيها قيمة، وعدد القيم اللي مش موجودة في الجدول الهدف.

| الجدول | العمود | الهدف | صفوف فيها قيمة | يتامى | ملاحظة |
|---|---|---|---|---|---|
| act_audience | group_id | — | 0 | — | مفيش جدول هدف |
| act_reg | member_id | members.id | 2 | 0 |  |
| audit | member_id | members.id | 69 | 62 |  |
| badge_att | member_id | members.id | 0 | 0 |  |
| badge_raw | member_id | members.id | 0 | 0 |  |
| lk_fee_option | fee_id | lk_fee.id | 0 | 0 |  |
| members | group_id | — | 0 | — | مفيش جدول هدف |
| rel_attendance | member_id | members.id | 10 | 0 |  |
| rel_camp | year_id | lk_year.id | 0 | 0 |  |
| rel_camp_reg | camp_id | rel_camp.id | 0 | 0 |  |
| rel_camp_reg | member_id | members.id | 0 | 0 |  |
| rel_custody | member_id | members.id | 7 | 0 |  |
| rel_fee_pay | member_id | members.id | 0 | 0 |  |
| rel_member_fee | fee_id | lk_fee.id | 2581 | 0 |  |
| rel_member_fee | member_id | members.id | 2581 | 0 |  |
| rel_payment | camp_id | rel_camp.id | 0 | 0 |  |
| rel_payment | member_id | members.id | 0 | 0 |  |
| rel_payment | year_id | lk_year.id | 0 | 0 |  |
| rel_position | member_id | members.id | 0 | 0 |  |
| users | role_id | lk_role.id | 9 | 2 |  |

**إجمالي الصفوف اليتيمة: 64**
