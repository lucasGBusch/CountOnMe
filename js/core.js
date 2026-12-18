/* Shared MVP helpers. Browser storage is not an authentication boundary. */
(function (root) {
    'use strict';
    const invalidStorageKeys = new Set();
    const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const inRange = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
    const validText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
    const validDate = value => {
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const date = new Date(`${value}T00:00:00Z`);
        return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };
    function todayKey(date = new Date()) {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }
    function readJson(key, fallback, validate) {
        try {
            const raw = root.localStorage.getItem(key);
            if (raw === null) return fallback;
            const value = JSON.parse(raw);
            if (validate(value)) { invalidStorageKeys.delete(key); return value; }
            invalidStorageKeys.add(key);
            console.warn(`Invalid stored data: ${key}`);
        } catch (error) {
            invalidStorageKeys.add(key);
            console.warn(`Unable to read stored data: ${key}`, error.name);
        }
        return fallback;
    }
    function readValue(key) {
        try { return root.localStorage.getItem(key); }
        catch { return null; }
    }
    function writeValue(key, value) {
        try {
            if (invalidStorageKeys.has(key)) {
                const previous = root.localStorage.getItem(key);
                if (previous !== null) {
                    root.localStorage.setItem(`countonme_recovery_${key}_${Date.now()}`, previous);
                    root.alert?.('Dados locais incompatíveis foram preservados em uma cópia de recuperação antes de salvar os novos dados.');
                }
                invalidStorageKeys.delete(key);
            }
            root.localStorage.setItem(key, value);
            return true;
        } catch (error) {
            console.warn(`Unable to save data: ${key}`, error.name);
            root.alert?.('Não foi possível salvar seus dados no navegador. Verifique o espaço disponível e as permissões de armazenamento.');
            return false;
        }
    }
    function writeJson(key, value) { return writeValue(key, JSON.stringify(value)); }
    function requireDemoSession() {
        try {
            if (root.sessionStorage.getItem('countonme_auth') === 'true') return true;
        } catch { /* Storage is unavailable; remain outside the demo. */ }
        root.location.href = 'login.html';
        return false;
    }
    function setupNavigation() {
        const toggle = document.getElementById('sidebar-toggle');
        const sidebar = document.getElementById('sidebar');
        const backdrop = document.getElementById('sidebar-backdrop');
        if (toggle && sidebar && backdrop) {
            const setOpen = open => {
                sidebar.classList.toggle('open', open);
                backdrop.classList.toggle('open', open);
                toggle.classList.toggle('open', open);
                toggle.setAttribute('aria-expanded', String(open));
            };
            toggle.addEventListener('click', () => setOpen(!sidebar.classList.contains('open')));
            backdrop.addEventListener('click', () => setOpen(false));
            document.addEventListener('keydown', event => { if (event.key === 'Escape') setOpen(false); });
            sidebar.querySelectorAll('.nav-item, .btn-logout').forEach(link => link.addEventListener('click', () => setOpen(false)));
        }
        document.getElementById('btn-logout')?.addEventListener('click', event => {
            event.preventDefault();
            try { root.sessionStorage.removeItem('countonme_auth'); }
            catch { /* Navigation still returns to the login page. */ }
            root.location.href = 'login.html';
        });
    }
    const validWeight = value => inRange(value, 1, 700);
    const validHeight = value => inRange(value, 50, 300);
    const validAge = value => inRange(value, 18, 120) && Number.isInteger(value);
    const validEnergy = value => inRange(value, 1, 10000);
    const validDashboard = data => isRecord(data) && validWeight(data.weight) && validHeight(data.height) &&
        ['imc', 'tmb', 'maint', 'bulk', 'cut'].includes(data.type) && Number.isFinite(Number(data.imc)) &&
        (data.tdee == null || validEnergy(data.tdee)) && (data.tmb == null || validEnergy(data.tmb));
    const validWeightHistory = data => Array.isArray(data) && data.every(item => isRecord(item) && validDate(item.date) && validWeight(item.weight));
    const bmi = (weight, heightCm) => weight / ((heightCm / 100) ** 2);
    const bmr = (weight, height, age, gender) => 10 * weight + 6.25 * height - 5 * age + (gender === 'male' ? 5 : -161);
    function bmiLabel(value) {
        if (value < 18.5) return 'Abaixo da faixa de referência';
        if (value < 25) return 'Faixa de referência';
        if (value < 30) return 'Acima da faixa de referência';
        return 'Acima da faixa de referência (IMC ≥ 30)';
    }
    function rolloverExercise(item, today) {
        if (item.lastSessionDate === today) return item;
        const history = [...(item.history || [])];
        if (item.lastSessionDate && item.completedSets?.some(Boolean) && !history.some(record => record.date === item.lastSessionDate)) {
            history.push({ date: item.lastSessionDate, weight: item.weight });
        }
        return { ...item, completedSets: new Array(item.sets).fill(false), lastSessionDate: today, history };
    }
    function foodPortion(food, quantity) {
        const factor = food.tipo === 'un' ? quantity : quantity / 100;
        return {
            carbo: food.carbo * factor,
            prot: food.prot * factor,
            gord: food.gord * factor,
            kcal: Math.round((Number.isFinite(food.kcal) ? food.kcal : food.carbo * 4 + food.prot * 4 + food.gord * 9) * factor)
        };
    }
    root.CountOnMe = { isRecord, inRange, validText, validDate, todayKey, readJson, readValue, writeValue, writeJson, requireDemoSession, setupNavigation, validWeight, validHeight, validAge, validEnergy, validDashboard, validWeightHistory, bmi, bmr, bmiLabel, rolloverExercise, foodPortion };
    if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', setupNavigation);
})(typeof window === 'undefined' ? globalThis : window);
