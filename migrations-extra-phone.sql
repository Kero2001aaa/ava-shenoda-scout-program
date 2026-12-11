-- عمود تليفون إضافي: بيتغذى لما خانة فيها رقمين — الأول يفضل في عموده والتاني ينزل هنا.
ALTER TABLE members ADD COLUMN IF NOT EXISTS extra_phone text;
