# COVRA Summit · Paymob

## تشغيل الدفع الحقيقي

1. من Paymob افتح Live وتأكد من تفعيل الكروت ووسائل الدفع المطلوبة لحساب مصر بالجنيه. انسخ أرقام Live من Payment Integrations. أرقام Test مختلفة.
2. افتح [متغيرات Vercel](https://vercel.com/covra2/covra-summit/settings/environment-variables) واختار Production. عدّل المتغيرات التالية قبل إعادة النشر. احفظ المفاتيح كأسرار ولا ترفعها إلى Git.

| المتغير | القيمة |
|---|---|
| PAYMOB_SECRET_KEY | Secret Key الخاص بـLive |
| PAYMOB_PUBLIC_KEY | Public Key الخاص بـLive |
| PAYMOB_HMAC_SECRET | قيمة HMAC من حساب Paymob |
| PAYMOB_INTEGRATION_ID | رقم Live للكروت وحده أو أرقام Live المفعلة مفصولة بفاصلة إنجليزية مثل 111,222,333. المثال للتوضيح فقط |
| PAYMOB_SHOW_TEST | false |
| PAYMOB_ENABLED | true |
| PAYMOB_ALLOW_LIVE | true |
| NEXT_PUBLIC_BASE_URL | https://summit.covra.site |

3. من Deployments اختار آخر نسخة ناجحة على main واضغط Redeploy مرة واحدة. لا تغيّر مفاتيح توقيع التذاكر أو الإدارة. لا يحتاج Unified Checkout إلى API Key القديم أو iFrame ID.
4. افتح [الإدارة](https://summit.covra.site/admin) وراجع Paymob. حالة Live تفحص الإعدادات محليًا فقط. تأكد أن كل طريقة مطلوبة ظاهرة في صفحة Paymob نفسها. قد يقبل Paymob بعض الأرقام ويتجاهل الباقي.
5. قبل الإعلان نفّذ حجزًا مدفوعًا واحدًا بإذن صاحب البطاقة. سيُخصم مبلغ حقيقي ويُحجز مقعد. طابق رقم العملية والمبلغ مع [الطلبات](https://summit.covra.site/admin/orders?view=paymob). تأكد من ظهور Paid والتذكرة والـQR بعد تحديث الصفحة، ووصول رسالة التذكرة. اختبر كل وسيلة قبل الإعلان عنها.

## المتابعة

يرسل الموقع رابط الإشعار https://summit.covra.site/api/paymob/webhook ورابط الرجوع https://summit.covra.site/checkout/complete مع كل طلب. إصدار التذاكر يعتمد على إشعار موقّع. الطلبات التجريبية معزولة عن المبيعات.

تابع [طلبات Paymob المعلقة](https://summit.covra.site/admin/orders?view=paymob_pending). لا تطلب من العميل الدفع مرة أخرى قبل مطابقة حالة الطلب في Paymob. شغّل [تحديث مهلة الحجز](supabase/migrations/20261226_payment_deadlines.sql) مرة واحدة في Supabase SQL Editor قبل التفعيل. بعد تطبيقه يرجع المقعد غير المدفوع للتوافر بعد 20 دقيقة من بدء الحجز. إيصالات إنستا باي تظل محجوزة حتى قرار الفريق. راجع [الدفعات المتأخرة](https://summit.covra.site/admin/orders?view=paymob_late) قبل تخصيص أي مقعد بديل. لو الدفع ناجح والطلب معلق، راجع تسليم الإشعار وسجلات Vercel. لو الطلب مدفوع والبريد لم يصل استخدم Resend ticket email.

لإيقاف بدء الدفع أثناء مشكلة، تجنب تعطيل استقبال الإشعارات لطلبات مفتوحة. مفتاح PAYMOB_ENABLED يتحكم في بدء الدفع واستقبال الإشعارات معًا. راجع العمليات المفتوحة أولًا.
