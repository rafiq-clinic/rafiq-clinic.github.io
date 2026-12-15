-- v76: nurse_today — كان سطر قراءة توقيت العيادة يستخدم "id" بدون تحديد الجدول فيتعارض مع عمود الإخراج id (خطأ 42702)
-- طُبّق على قاعدة البيانات مباشرة بتعديل السطر:
--   (select timezone from organizations where id = p_org)  →  (select o.timezone from organizations o where o.id = p_org)
-- وفُعّل امتداد plpgsql_check لفحص كل الدوال آلياً:
create extension if not exists plpgsql_check with schema extensions;
