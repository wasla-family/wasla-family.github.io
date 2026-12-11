<div dir="rtl">

# وصلة · Wasla

**كروت صغيرة تفتح كلام كبير.**

وصلة تطبيق ويب عربي للبيت: الطفل يفتح كارت نشاط قصير، يعمله مع أهله، وفي الآخر يختار الإحساس اللي حَسّه. كل إحساس بيتسجل في دفتر على الموبايل، والأهل يقدروا يتابعوا من غير حكم ولا تقييم.

**جرّبه من غير أي تحميل: [wasla-family.github.io](https://wasla-family.github.io/)**

ينفع تضيفه لشاشة الموبايل الرئيسية ويفتح زي أي تطبيق.

---

## لمين؟

- **الطفل:** كروت أنشطة مقسّمة على ثلاث فئات سنّية: ٦–٨ سنين، ٩–١٢ سنة، ١٣–١٧ سنة.
- **الأب والأم:** دفتر الإحساسات، ومساعد بيرد بملخص من اللي الطفل عمله فعلاً.
- **المدرسة والمعرض:** حسابات تجريبية جاهزة عشان أي حد يجرّب التطبيق في دقيقة.

## حسابات التجربة

| الحساب | اسم المستخدم | كلمة السر | بيشوف إيه |
| --- | --- | --- | --- |
| الأب | `father` | `12345` | كل حاجة + مساعد الأهل |
| الأم | `mother` | `12345` | كل حاجة + مساعد الأهل |
| الطفل | `child` | `12345` | الكروت والدفتر |

## اللي جوه التطبيق

- **١٥ كارت نشاط** — كل كارت فيه وقته، واللي محتاجينه، وخطوات قصيرة، وسؤال بعد النشاط، ونصيحة للأهل.
- **تسجيل الإحساس** — الطفل أو الأهل بيختاروا الإحساس من مجموعة كلمات (فرحان، زعلان، متضايق، خايف، مرتاح…) ويضيفوا جملة لو حابين.
- **دفتر الإحساس** — كل اللي اتسجل بالترتيب، مع أكتر إحساس متكرر.
- **صفحة للأهل** — إزاي تشغّل الكارت، وإيه اللي تقوله وإيه اللي ما تقوله.
- **ملخص الدفتر** — حساب محلي جوّه المتصفح: عدد الإحساسات النهاردة وفي آخر ٧ أيام، والإحساس الغالب، والكروت اللي اتستخدمت، ومقارنة بالأسبوع اللي فات، وكارت مقترح لليوم اللي بعده.
- **شاشة دخول** بثلاث حسابات، والجلسة بتفضل محفوظة على الجهاز.
- **شريط تنقل سفلي بأيقونات**، وأيقونة تطبيق، وبيشتغل كتطبيق مثبّت (PWA).

## ملخص الدفتر بيشتغل إزاي

الملخص بيتحسب من الدفتر نفسه، جوّه المتصفح، بكود بسيط: بيجمع الإحساسات ويطلع الأكثر تكرارًا والكروت المستخدمة والمقارنة بالأسبوع اللي فات. مفيش مفتاح، مفيش حساب على أي خدمة، ومفيش أي طلب شبكة بعد ما الصفحة تفتح — مفيش حاجة بتطلع من الموبايل.

الكارت المقترح بيتختار من الكروت اللي لسه ما اتستخدمتش في الفئة العمرية المختارة، وبيتغيّر حسب نوع الإحساس الغالب: لو الإحساس صعب، الاقتراح بيركز على الاستماع من غير تصحيح؛ ولو الإحساسات الحلوة أكتر، الاقتراح بيركز على الاستمرار على العادة.

## الخصوصية

كل حاجة — الحسابات، الإحساسات، الدفتر — بتتحفظ على الموبايل اللي فاتح التطبيق، مفيش سيرفر بيستقبل بيانات، ومفيش إعلانات ولا تتبّع. لو فتحت اللينك من موبايل تاني، هتلاقي دفتر جديد.

## لقطات

| تسجيل الدخول | الرئيسية |
| --- | --- |
| ![تسجيل الدخول](docs/screenshots/login.png) | ![الرئيسية](docs/screenshots/home.png) |

| الكروت | دفتر الإحساس |
| --- | --- |
| ![الكروت](docs/screenshots/cards.png) | ![الدفتر](docs/screenshots/journal.png) |

| ملخص الدفتر |
| --- |
| ![ملخص الدفتر](docs/screenshots/recap.png) |

## التشغيل محليًا

الموقع ده ثابت (static): HTML وCSS وJavaScript، ومفيهوش سيرفر. الملفات اللي في الجذر هي النسخة الجاهزة للنشر، وبتتقدم على GitHub Pages من فرع `main`.

عشان تشغّله عندك: نزّل المستودع، وبعدين افتح `index.html` من خلال أي سيرفر محلي، مثلًا:

```bash
python3 -m http.server 8000
```

وبعدين افتح `http://localhost:8000`.

</div>

---

# Wasla (English)

**Small cards that open big conversations.**

Wasla is an Arabic-first web app for families. A child picks a short activity card, does it with a parent, and then names the feeling it left. Every feeling is kept in a journal on the phone, so parents can follow along without judging or grading.

**Try it, no install: [wasla-family.github.io](https://wasla-family.github.io/)**

Add it to a phone's home screen and it opens like an app.

## Who it is for

- **Children:** 15 activity cards across three age bands (6–8, 9–12, 13–17).
- **Parents:** a feelings journal, plus an assistant that summarises what the child actually did.
- **Schools and demo days:** three ready-made demo accounts, so anyone can try it in a minute.

## Demo accounts

| Account | Username | Password | What it sees |
| --- | --- | --- | --- |
| Father | `father` | `12345` | Everything, plus the parents' assistant |
| Mother | `mother` | `12345` | Everything, plus the parents' assistant |
| Child | `child` | `12345` | Cards and journal |

## What is inside

- **15 activity cards**, each with a time, what you need, short steps, a question for after the activity, and a note for parents.
- **Feeling capture:** the child or a parent picks a feeling word and can add one line in their own words.
- **Journal:** everything recorded, in order, with the most frequent feeling on top.
- **A parents' page:** how to run a card, what to say, and what not to say.
- **Journal recap:** a local, in-browser summary: how many feelings were recorded today and over the last 7 days, the most frequent feeling, the cards used, a comparison with the previous week, and one suggested card for the next day.
- **Sign-in** with three accounts; the session stays on the device.
- **Bottom navigation with icons**, an app icon, and home-screen install (PWA).

## How the recap works

The recap is computed from the journal in the browser with plain code: it counts the feelings, finds the most frequent one, lists the cards used and compares the last 7 days with the week before. There is no key, no third-party account, and no network request after the page loads. Nothing leaves the phone.

The suggested card is the first card the family has not used yet in the chosen age band, and the advice around it changes with the dominant feeling: a hard feeling points at listening without correcting, while mostly good feelings point at keeping the daily habit.

## Privacy

Accounts, feelings and the journal all live in the phone's local storage. There is no server, no account backend, no ads, no tracking and no outbound requests. Opening the link on another phone starts a fresh journal.

## Screenshots

See the table above (login, home, cards, journal, journal recap).

## Running it locally

This is a static site: plain HTML, CSS and JavaScript, with no server side. The files at the repository root are the deployable build, served by GitHub Pages from `main`.

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Tech

React and TypeScript, compiled to a static bundle; Arabic RTL interface; installable as a PWA. Deployed on GitHub Pages.
