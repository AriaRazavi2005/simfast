<div dir="rtl">

# سیم‌فست (SimFast) — مخزن اختصاصی پروژه

**محصول تجاری و پروژه درس تحلیل و طراحی سیستم‌های نرم‌افزاری (SSAD) — پاییز ۱۴۰۵**  
دامنه رسمی: `https://simfast.ir`  
وضعیت مالکیت: **انحصاری و غیرمتن‌باز (Proprietary — All Rights Reserved)**

> این مخزن اختصاصی تیم توسعه سیم‌فست بوده و صرفاً جهت توسعه داخلی تیم و ارزیابی درس تحلیل و طراحی سیستم‌های نرم‌افزاری (SSAD) نگهداری می‌شود. هرگونه کپی‌برداری، بازنشر یا استفاده تجاری/غیرتجاری بدون مجوز کتبی تیم سیم‌فست مجاز نیست.

---

## ساختار مخزن (معماری Modular Monolith)

```text
simfast/
├── docs/          # مستندات تحلیل و طراحی (فازهای ۱ تا ۳) + قرارداد OpenAPI
├── frontend/      # رابط کاربری (React 19 + TypeScript + Vite + TailwindCSS v4)
├── backend/       # سرویس بک‌اند و دیتابیس (FastAPI + SQLAlchemy Async + Pydantic + SQLite/PostgreSQL)
├── .gitignore
└── README.md
```

## مستندات تحویلی درس (SSAD)
- **فاز ۱ (MVP و داستان‌های کاربری):** [docs/01_9-15_Aban_MVP_and_User_Stories/README.md](docs/01_9-15_Aban_MVP_and_User_Stories/README.md)
- **فاز ۲ (دیاگرام‌های UML، معماری و ERD):** [docs/02_16-20_Aban_Diagrams_and_ERD/README.md](docs/02_16-20_Aban_Diagrams_and_ERD/README.md)
- **فاز ۳ (پروتوتایپ فیگما، API، تکنولوژی و میزبانی):** [docs/03_21-24_Aban_Prototype_API_Hosting/README.md](docs/03_21-24_Aban_Prototype_API_Hosting/README.md)
- **قرارداد رسمی API (Swagger / OpenAPI):** [docs/04_API_Contract_and_Swagger/openapi.yaml](docs/04_API_Contract_and_Swagger/openapi.yaml)
- **راهنمای داخلی تیم و Git:** [docs/code_artifact.md](docs/code_artifact.md)

---

## نحوه اجرا و یکپارچه‌سازی زنده (UI ↔ API ↔ Database)

### ۱. اجرای بک‌اند (`backend/`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# برای تسویه خودکار شارژ کیف پول در محیط تست/دمو (بدون درگاه واقعی):
$env:PAYMENT_SANDBOX_AUTO_SETTLE="true"
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- آدرس بک‌اند: `http://127.0.0.1:8000`
- مستندات زنده Swagger (برای تست مستقیم اندپوینت‌ها و خطاهای `401/403`): `http://127.0.0.1:8000/docs`
- در اجرای اول، جداول ۵گانه ERD در فایل `backend/simfast.db` به صورت خودکار ساخته شده و ۶ تعرفه نمونه Seed می‌شوند.

### ۲. اجرای فرانت‌اند متصل به API واقعی (`frontend/`)
```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```
- آدرس فرانت‌اند: `http://localhost:5173`
- در فایل `.env.local` مقدار `VITE_USE_MOCK_API=false` و `VITE_API_BASE_URL=http://127.0.0.1:8000` تنظیم شده تا کل جریان ثبت‌نام، ورود، خروج (`JWT`)، شارژ کیف پول، خرید شماره (`HOLD`)، دریافت/لغو OTP (`COMMIT/REFUND`) و دفتر کل مستقیماً روی دیتابیس واقعی SQLite اجرا شود و پس از رفرش صفحه (`F5`) ماندگار بماند.

---

## اجرای تست‌های خودکار (Automated Tests)

### تست‌های بک‌اند، مجوزها (`401/403`) و چرخه اتمیک (۶۶ تست)
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest -v
```
مجموعه تست‌ها (`tests/test_part1_setup.py` تا `tests/test_part9_history_e2e.py`) موارد زیر را شامل حالت‌های موفقیت و خطا (**Failure Cases**) پوشش می‌دهد:
- احراز هویت واقعی (`register`، `login`، `logout` با ابطال `jti` و رد توکن ابطال‌شده با `401`)
- کنترل دسترسی و مالکیت سفارش (رد کاربر لاگین‌نشده با `401` و رد کاربر غیرمالک با `403`)
- امضای Webhook پرداخت (رد امضای جعلی با `403` و جلوگیری از Replay با `409`)
- قفل اتمیک کیف پول دو جیب (`HOLD` / `COMMIT` / `REFUND`، جلوگیری از Double-Spend و بازگشت وجه در خطای تامین‌کننده `502` یا انقضای ۱۵ دقیقه‌ای `TIMEOUT`)
- سناریوی کامل End-to-End روی فایل واقعی SQLite

### بررسی تایپ‌چک و بیلد فرانت‌اند
```powershell
cd frontend
npm run build
```

---

## تیم توسعه و مالکان محصول
- **سید محمد آریا رضوی:** فرانت‌اند (`React + TypeScript + Vite + TailwindCSS`)، طراحی UI/UX و یکپارچه‌سازی رابط کاربری با API
- **سید محمد جواد هادی‌زاده:** بک‌اند (`FastAPI + SQLAlchemy`)، دیتابیس، احراز هویت JWT، موتور کیف پول اتمیک و تست‌های خودکار `pytest`

</div>
