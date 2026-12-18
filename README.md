# 🏋️‍♂️ CountOnMe

> A modern, web-based fitness ecosystem designed to help athletes track workouts, calculate vital health metrics, and manage daily nutrition.

---

## 📌 Features

- **🏠 Central Dashboard**: Monitor your current weight, body mass index (BMI), and daily caloric goals at a glance.
- **🏋️ Workouts & Rest Timer**: Complete workout management (Routine A, B, C) featuring an animated rest timer with realistic visual flame feedback (*🔥 BORA!*).
- **🥗 Diet & Macro Tracker**: Keep track of daily meals, calorie intake, and macronutrient targets (Protein, Carbs, Fats).
- **📊 Athlete Calculators**: Built-in fitness tools:
  - **BMI / IMC Calculator**: Body Mass Index assessment.
  - **BMR / TMB Calculator**: Basal Metabolic Rate calculation.
  - **Bulk & Cut Calculators**: Custom calorie surplus and deficit planning.
- **🔐 User Flow**: Landing page introducing the app followed by user login/registration.

---

## 🛠️ Tech Stack

- **HTML5**: Semantic markup for structured content.
- **CSS3**: Modern layouts (Flexbox & Grid), custom dark-mode styling, and high-performance `@keyframes` animations.
- **JavaScript (ES6+)**: DOM manipulation, dynamic timer logic, and `localStorage` data persistence.
- *(Upcoming)* **GSAP**: Planned integration for ultra-smooth UI transitions and interactive animations.

---

## 📂 Project Structure

```text
CountOnMe/
├── css/
│   ├── auth.css
│   ├── dashboard.css
│   ├── diario.css
│   ├── style.css
│   └── treino.css
├── js/
│   ├── app.js
│   ├── auth.js
│   ├── dashboard.js
│   ├── diario.js
│   └── treino.js
├── dashboard.html
├── diario.html
├── index.html
├── login.html
├── treino.html
└── README.md
```

## MVP safety and local testing

The current login/register screens are a **demo only**, not authentication. Use fictional information. Records persist locally in the browser and are not private per account. Real authentication, RLS, and per-user persistence will be implemented in the backend phase.

Existing valid storage keys are retained. Incompatible structured data is ignored until the next explicit write, when the original is preserved under a `countonme_recovery_*` key. Historical workout entries from older versions are not retroactively corrected.

Run unit checks with Node.js:

```sh
node --test tests/core.test.cjs
```

For browser smoke tests (optional Python/Playwright development tooling):

```sh
python -m pip install playwright
python -m playwright install chromium
python -m http.server 8765
# In a separate terminal:
python tests/smoke.py
```

Set `COUNTONME_URL` to test a different HTTP server or `CHROMIUM_PATH` to use an existing Chromium executable. Use a test environment: the smoke test writes fictional records to its own browser context.
