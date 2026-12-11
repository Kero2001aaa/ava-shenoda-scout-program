-- أعمدة التليفون الإضافية: بتتغذى لما خانة فيها أكتر من رقم. مفيش كتابة فوق قيمة موجودة أبداً.
ALTER TABLE members ADD COLUMN IF NOT EXISTS extra_phone2 text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS extra_phone3 text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS extra_phone4 text;
ALTER TABLE members ADD COLUMN IF NOT EXISTS extra_phone5 text;
