const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/core.js');
const CM = globalThis.CountOnMe;

test('rejects malformed numeric values and dates', () => {
    for (const value of [NaN, Infinity, -1, 0, '70']) assert.equal(CM.validWeight(value), false);
    assert.equal(CM.validWeight(70), true);
    assert.equal(CM.validAge(17), false);
    assert.equal(CM.validAge(30.5), false);
    assert.equal(CM.validDate('2026-02-30'), false);
    assert.equal(CM.validDate('2024-02-29'), true);
});

test('calculations preserve precision and BMI thresholds', () => {
    assert.equal(CM.bmi(80, 200), 20);
    assert.equal(CM.bmr(70, 180, 25, 'male'), 1705);
    assert.equal(CM.bmiLabel(24.99), 'Faixa de referência');
    assert.equal(CM.bmiLabel(25), 'Acima da faixa de referência');
});

test('storage validation handles missing, invalid JSON, and wrong types', () => {
    const entries = new Map();
    globalThis.localStorage = { getItem: key => entries.get(key) ?? null };
    const validator = CM.validWeightHistory;
    assert.deepEqual(CM.readJson('history', [], validator), []);
    entries.set('history', 'not JSON');
    assert.deepEqual(CM.readJson('history', [], validator), []);
    entries.set('history', '{}');
    assert.deepEqual(CM.readJson('history', [], validator), []);
    const history = [{date:'2026-12-18', weight:70}];
    entries.set('history', JSON.stringify(history));
    assert.deepEqual(CM.readJson('history', [], validator), history);
});

test('workout history records only days with completed sets, once', () => {
    const item = { name:'Supino', sets:2, weight:40, lastSessionDate:'2026-12-17', completedSets:[true,false] };
    const next = CM.rolloverExercise(item, '2026-12-18');
    assert.deepEqual(next.history, [{date:'2026-12-17', weight:40}]);
    assert.deepEqual(next.completedSets, [false,false]);
    assert.equal(CM.rolloverExercise(next, '2026-12-18'), next);
    assert.deepEqual(CM.rolloverExercise(next, '2026-12-19').history, next.history);
    assert.deepEqual(CM.rolloverExercise({...item, completedSets:[false,false]}, '2026-12-18').history, []);
});

test('portions use declared calories and correct units', () => {
    assert.deepEqual(CM.foodPortion({tipo:'g',carbo:10,prot:2,gord:1,kcal:65}, 200), {carbo:20,prot:4,gord:2,kcal:130});
    assert.equal(CM.foodPortion({tipo:'ml',carbo:10,prot:2,gord:1,kcal:65}, 50).kcal, 33);
    assert.equal(CM.foodPortion({tipo:'un',carbo:10,prot:2,gord:1}, 2).kcal, 114);
});

test('preserves incompatible storage before replacing it', () => {
    const entries = new Map([['broken', '{invalid']]);
    globalThis.localStorage = {
        getItem: key => entries.get(key) ?? null,
        setItem: (key, value) => entries.set(key, String(value))
    };
    assert.deepEqual(CM.readJson('broken', [], Array.isArray), []);
    assert.equal(CM.writeJson('broken', [1]), true);
    assert.equal(entries.get('broken'), '[1]');
    const backup = [...entries.entries()].find(([key]) => key.startsWith('countonme_recovery_broken_'));
    assert.equal(backup[1], '{invalid');
});
