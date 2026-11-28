<div dir="rtl">

# سیم‌فست (SimFast) — مخزن اختصاصی پروژه

**محصول تجاری و پروژه درس تحلیل و طراحی سیستم‌های نرم‌افزاری (SSAD) — پاییز ۱۴۰۵**  
دامنه رسمی: `https://simfast.ir`  
وضعیت مالکیت: **انحصاری و غیرمتن‌باز (Proprietary — All Rights Reserved)**

> این مخزن اختصاصی تیم توسعه سیم‌فست بوده و صرفاً جهت توسعه داخلی تیم و ارزیابی درس تحلیل و طراحی سیستم‌های نرم‌افزاری (SSAD) نگهداری می‌شود. هرگونه کپی‌برداری، بازنشر یا استفاده تجاری/غیرتجاری بدون مجوز کتبی تیم سیم‌فست مجاز نیست.

---

## ساختار مخزن

```text
simfast/
├── docs/          # مستندات تحلیل و طراحی (فازهای ۱ تا ۳) + قرارداد OpenAPI
├── frontend/      # رابط کاربری (React + TypeScript + Vite + TailwindCSS)
├── backend/       # سرویس بک‌اند و دیتابیس (FastAPI + SQLAlchemy + Pydantic)
├── .gitignore
└── README.md
```

## مستندات تحویلی درس (SSAD)
- **فاز ۱ (MVP و داستان‌های کاربری):** [docs/01_9-15_Aban_MVP_and_User_Stories/README.md](docs/01_9-15_Aban_MVP_and_User_Stories/README.md)
- **فاز ۲ (دیاگرام‌های UML، معماری و ERD):** [docs/02_16-20_Aban_Diagrams_and_ERD/README.md](docs/02_16-20_Aban_Diagrams_and_ERD/README.md)
- **فاز ۳ (پروتوتایپ فیگما، API، تکنولوژی و میزبانی):** [docs/03_21-24_Aban_Prototype_API_Hosting/README.md](docs/03_21-24_Aban_Prototype_API_Hosting/README.md)
- **قرارداد رسمی API (Swagger / OpenAPI):** [docs/04_API_Contract_and_Swagger/openapi.yaml](docs/04_API_Contract_and_Swagger/openapi.yaml)
- **راهنمای داخلی تیم و Git:** [docs/code_artifact.md](docs/code_artifact.md)

## نحوه اجرا و تست (جهت توسعه تیمی و ارزیابی درس)

### ۱. فرانت‌اند (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
آدرس محلی: `http://localhost:5173`

### ۲. بک‌اند (`backend/`)
```bash
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```
آدرس محلی: `http://127.0.0.1:8000` (مستندات Swagger: `http://127.0.0.1:8000/docs`)

## تیم توسعه و مالکان محصول
- **سید محمد آریا رضوی:** فرانت‌اند (`React + TypeScript + Vite + TailwindCSS`)، پروتوتایپ و تست‌های یکپارچگی
- **سید محمد جواد هادی‌زاده:** بک‌اند (`FastAPI + SQLAlchemy`)، دیتابیس، موتور کیف پول اتمیک و استقرار

</div>
