do $$
declare s text;
begin
  s := pg_get_functiondef('public._walkin_create(uuid,uuid,text,text,uuid,text,boolean)'::regprocedure);
  s := regexp_replace(s, 'declare\s+d date := \(now\(\) at time zone ''Asia/Riyadh''\)::date;', 'declare tz text := coalesce((select timezone from organizations where id = p_org), ''Asia/Riyadh''); d date := (now() at time zone tz)::date;');
  s := replace(s, 'time zone ''Asia/Riyadh'')', 'time zone tz)');
  s := replace(s, 'public.norm_phone(p_phone)', 'public.norm_phone_cc(p_phone, (select coalesce(nullif(upper(country), ''''), ''SA'') from organizations where id = p_org))');
  if position('declare tz' in s) = 0 or position('time zone ''Asia/Riyadh''' in s) > 0 or position('norm_phone(p_phone)' in s) > 0 then raise exception 'walkin patch failed'; end if;
  execute s;
  s := pg_get_functiondef('public.nurse_today(uuid,date)'::regprocedure);
  s := regexp_replace(s, 'declare\s+d date := coalesce\(p_day, \(now\(\) at time zone ''Asia/Riyadh''\)::date\);', 'declare tz text := coalesce((select timezone from organizations where id = p_org), ''Asia/Riyadh''); d date := coalesce(p_day, (now() at time zone tz)::date);');
  s := replace(s, 'time zone ''Asia/Riyadh'')', 'time zone tz)');
  if position('declare tz' in s) = 0 or position('time zone ''Asia/Riyadh''' in s) > 0 then raise exception 'nurse patch failed'; end if;
  execute s;
end $$;

insert into public.acc_countries (code, name_ar, name_en, currency, tax_id_label_ar, tax_id_label_en, citizen_label_ar, citizen_label_en, notes)
select v.code, v.ar, v.en, v.cur, 'رقم التسجيل الضريبي', 'Tax registration number', v.cit_ar, v.cit_en,
  'لا توجد قواعد ضريبية افتراضية لهذه الدولة. أضف قواعد الضريبة من إعدادات المحاسبة بعد مراجعة محاسب معتمد.'
from (values
 ('EG','مصر','Egypt','EGP','مصري','Egyptian'), ('AE','الإمارات','United Arab Emirates','AED','مواطن','Citizen'), ('KW','الكويت','Kuwait','KWD','كويتي','Kuwaiti'),
 ('QA','قطر','Qatar','QAR','قطري','Qatari'), ('BH','البحرين','Bahrain','BHD','بحريني','Bahraini'), ('OM','عُمان','Oman','OMR','عُماني','Omani'),
 ('JO','الأردن','Jordan','JOD','أردني','Jordanian'), ('IQ','العراق','Iraq','IQD','عراقي','Iraqi'), ('LB','لبنان','Lebanon','LBP','لبناني','Lebanese'),
 ('SY','سوريا','Syria','SYP','سوري','Syrian'), ('PS','فلسطين','Palestine','ILS','فلسطيني','Palestinian'), ('YE','اليمن','Yemen','YER','يمني','Yemeni'),
 ('SD','السودان','Sudan','SDG','سوداني','Sudanese'), ('LY','ليبيا','Libya','LYD','ليبي','Libyan'), ('TN','تونس','Tunisia','TND','تونسي','Tunisian'),
 ('DZ','الجزائر','Algeria','DZD','جزائري','Algerian'), ('MA','المغرب','Morocco','MAD','مغربي','Moroccan'), ('MR','موريتانيا','Mauritania','MRU','موريتاني','Mauritanian'),
 ('TR','تركيا','Turkey','TRY','مواطن','Citizen'), ('PK','باكستان','Pakistan','PKR','مواطن','Citizen'), ('IN','الهند','India','INR','مواطن','Citizen'),
 ('MY','ماليزيا','Malaysia','MYR','مواطن','Citizen'), ('ID','إندونيسيا','Indonesia','IDR','مواطن','Citizen'), ('GB','المملكة المتحدة','United Kingdom','GBP','مواطن','Citizen'),
 ('DE','ألمانيا','Germany','EUR','مواطن','Citizen'), ('FR','فرنسا','France','EUR','مواطن','Citizen'), ('US','الولايات المتحدة','United States','USD','مواطن','Citizen'),
 ('CA','كندا','Canada','CAD','مواطن','Citizen'), ('AU','أستراليا','Australia','AUD','مواطن','Citizen')
) as v(code, ar, en, cur, cit_ar, cit_en)
on conflict (code) do nothing;

select 'v72 ok' r, (select count(*) from acc_countries)::text n,
  (position('Asia/Riyadh''))::date' in pg_get_functiondef('public._walkin_create(uuid,uuid,text,text,uuid,text,boolean)'::regprocedure)) = 0)::text w;
