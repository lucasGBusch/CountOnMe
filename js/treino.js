const CM = window.CountOnMe;
let activeTab = 'a';
let timerInterval = null;
const TABS = ['a', 'b', 'c'];
const validSets = value => Number.isInteger(value) && CM.inRange(value, 1, 10);
const validLoad = value => CM.inRange(value, 0, 1000);
const validId = value => Number.isSafeInteger(value) && value > 0;
const validExercise = item => CM.isRecord(item) && validId(item.id) && CM.validText(item.name, 120) &&
    validLoad(item.weight) && validSets(item.sets) && CM.validText(item.reps, 40) &&
    (item.completedSets == null || (Array.isArray(item.completedSets) && item.completedSets.length <= 10 && item.completedSets.every(value => typeof value === 'boolean'))) &&
    (item.lastSessionDate == null || CM.validDate(item.lastSessionDate)) &&
    (item.history == null || (Array.isArray(item.history) && item.history.every(record => CM.isRecord(record) && CM.validDate(record.date) && validLoad(record.weight))));
const validWorkout = value => CM.isRecord(value) && TABS.every(tab => Array.isArray(value[tab]) && value[tab].every(validExercise));
const validTabs = value => CM.isRecord(value) && TABS.every(tab => CM.isRecord(value[tab]) && CM.validText(value[tab].title, 60) && CM.validText(value[tab].sub, 100));

function resetarSessoesAntigas() {
    const hoje = CM.todayKey();
    let houveMudanca = false;
    const updated = {};
    TABS.forEach(tab => {
        updated[tab] = workouts[tab].map(item => {
            const next = CM.rolloverExercise(item, hoje);
            if (next !== item) houveMudanca = true;
            return next;
        });
    });
    if (houveMudanca) {
        workouts = updated;
        saveData();
    }
}

// Monta o histórico usando texto, nunca HTML vindo do armazenamento.
function createHistory(item) {
    const historico = item.history || [];
    const element = document.createElement(historico.length ? 'ul' : 'p');
    element.className = historico.length ? 'exercise-history-list' : 'exercise-history-empty';
    if (!historico.length) element.textContent = 'Ainda sem histórico de sessões anteriores.';
    historico.forEach((registro, index) => {
        let deltaTexto = '';
        if (index > 0) {
            const delta = registro.weight - historico[index - 1].weight;
            deltaTexto = ` (${delta >= 0 ? '+' : ''}${delta.toFixed(1)}kg)`;
        }
        const li = document.createElement('li');
        li.textContent = `${registro.date} — ${registro.weight}kg${deltaTexto}`;
        element.appendChild(li);
    });
    return element;
}

let tabNames = CM.readJson('tabNames', {
    a: { title: 'Treino A', sub: 'Peito / Tríceps' },
    b: { title: 'Treino B', sub: 'Costas / Bíceps' },
    c: { title: 'Treino C', sub: 'Pernas / Ombros' }
}, validTabs);

let workouts = CM.readJson('workoutData', { a: [], b: [], c: [] }, validWorkout);

// Elementos do DOM
const tabButtons = document.querySelectorAll('.tab-btn');
const formAdd = document.getElementById('form-add-exercise');
const exerciseNameInput = document.getElementById('exercise-name');
const exerciseWeightInput = document.getElementById('exercise-weight');
const exerciseSetsInput = document.getElementById('exercise-sets');
const exerciseRepsInput = document.getElementById('exercise-reps');
const currentTabTitle = document.getElementById('current-tab-title');
const totalBadge = document.getElementById('total-exercises-badge');
const exerciseList = document.getElementById('exercise-list');

// Elementos do Timer
const timerDisplay = document.getElementById('timer-display');
const btnTimerStop = document.getElementById('btn-timer-stop');

// Modais
const modalEdit = document.getElementById('modal-edit-exercise');
const formEdit = document.getElementById('form-edit-exercise');
const editIdInput = document.getElementById('edit-exercise-id');
const editNameInput = document.getElementById('edit-exercise-name');
const editWeightInput = document.getElementById('edit-exercise-weight');
const editSetsInput = document.getElementById('edit-exercise-sets');
const editRepsInput = document.getElementById('edit-exercise-reps');

const modalTab = document.getElementById('modal-edit-tab');
const formEditTab = document.getElementById('form-edit-tab');
const editTabTitleInput = document.getElementById('edit-tab-title-input');
const editTabSubInput = document.getElementById('edit-tab-sub-input');
const btnEditTabName = document.getElementById('btn-edit-tab-name');

// Carregamento
document.addEventListener('DOMContentLoaded', () => {
     if (!CM.requireDemoSession()) return;

    updateTabLabelsUI();
    setupTabListeners();
    setupFormListener();
    setupModalListeners();
    setupTimer();
    resetarSessoesAntigas();
    renderExercises();
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) { resetarSessoesAntigas(); renderExercises(); }
    });
});

// Atualiza os nomes das abas na tela
function updateTabLabelsUI() {
    TABS.forEach(tab => {
        document.getElementById(`tab-title-${tab}`).textContent = tabNames[tab].title;
        document.getElementById(`tab-sub-${tab}`).textContent = tabNames[tab].sub;
    });
    currentTabTitle.textContent = `${tabNames[activeTab].title} (${tabNames[activeTab].sub})`;
}

// Configuração das Abas
function setupTabListeners() {
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            tabButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            activeTab = btn.getAttribute('data-tab');
            updateTabLabelsUI();
            renderExercises();
        });
    });
}

// Registro de Exercício
function setupFormListener() {
    formAdd.addEventListener('submit', (e) => {
        e.preventDefault();

        const setsNum = Number(exerciseSetsInput.value);
        const name = exerciseNameInput.value.trim();
        const weight = Number(exerciseWeightInput.value);
        const reps = exerciseRepsInput.value.trim();
        if (exerciseWeightInput.value === '' || !validSets(setsNum) || !validLoad(weight) || !CM.validText(name, 120) || !CM.validText(reps, 40)) {
            alert('Informe nome, carga, séries e repetições válidos.');
            return;
        }
        resetarSessoesAntigas();
        const newExercise = {
            id: Date.now(),
            name,
            weight,
            sets: setsNum,
            reps,
            completedSets: new Array(setsNum).fill(false),
            lastSessionDate: CM.todayKey()
        };

        workouts[activeTab].push(newExercise);
        saveData();
        renderExercises();

        formAdd.reset();
        exerciseSetsInput.value = '4';
        exerciseNameInput.focus();
    });
}

// Ajuste rápido de carga (+1 / -1 kg)
function adjustWeight(id, delta) {
    resetarSessoesAntigas();
    workouts[activeTab] = workouts[activeTab].map(item => {
        if (item.id === id) {
            const current = parseFloat(item.weight) || 0;
            const newWeight = Math.min(1000, Math.max(0, current + delta));
            return { ...item, weight: Number(newWeight.toFixed(1)) };
        }
        return item;
    });
    saveData();
    renderExercises();
}

// Alterna o status da série concluída
function toggleSetCompleted(exerciseId, setIndex) {
    resetarSessoesAntigas();
    workouts[activeTab] = workouts[activeTab].map(item => {
        if (item.id === exerciseId && Number.isInteger(setIndex) && setIndex >= 0 && setIndex < item.sets) {
            const updatedSets = Array.from({ length: item.sets }, (_, index) => item.completedSets?.[index] === true);
            updatedSets[setIndex] = !updatedSets[setIndex];
            return { ...item, completedSets: updatedSets };
        }
        return item;
    });
    saveData();
    renderExercises();
}

// Timer de Descanso
function setupTimer() {
    document.querySelectorAll('.btn-timer').forEach(btn => {
        btn.addEventListener('click', () => {
            const seconds = parseInt(btn.getAttribute('data-sec'));
            startTimer(seconds);
        });
    });

    btnTimerStop.addEventListener('click', stopTimer);
}

function startTimer(seconds) {
    stopTimer();
    const deadline = Date.now() + seconds * 1000;
    let remaining = seconds;

    const updateDisplay = () => {
        const m = Math.floor(remaining / 60).toString().padStart(2, '0');
        const s = (remaining % 60).toString().padStart(2, '0');
        timerDisplay.textContent = `${m}:${s}`;
    };

    updateDisplay();

    timerInterval = setInterval(() => {
        remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        if (remaining <= 0) {
            stopTimer();
            timerDisplay.textContent = "🔥 BORA!";
            playBeep();
        } else {
            updateDisplay();
        }
    }, 1000);
}

function stopTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = null;
    timerDisplay.textContent = "00:00";
}

// Som/Vibração do Timer
function playBeep() {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.6);
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

// Modais
function setupModalListeners() {
    // Modal Exercício
    document.getElementById('btn-close-edit-modal')?.addEventListener('click', () => modalEdit.classList.add('hidden'));
    document.getElementById('btn-cancel-edit')?.addEventListener('click', () => modalEdit.classList.add('hidden'));

    formEdit?.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = parseInt(editIdInput.value);
        const newSets = Number(editSetsInput.value);
        const name = editNameInput.value.trim();
        const weight = Number(editWeightInput.value);
        const reps = editRepsInput.value.trim();
        if (editWeightInput.value === '' || !validSets(newSets) || !validLoad(weight) || !CM.validText(name, 120) || !CM.validText(reps, 40)) {
            alert('Informe nome, carga, séries e repetições válidos.');
            return;
        }
        resetarSessoesAntigas();

        workouts[activeTab] = workouts[activeTab].map(item => {
            if (item.id === id) {
                // Ajusta o tamanho do array de séries caso o número tenha mudado
                let currentCompleted = item.completedSets || [];
                if (currentCompleted.length < newSets) {
                    currentCompleted = [...currentCompleted, ...new Array(newSets - currentCompleted.length).fill(false)];
                } else {
                    currentCompleted = currentCompleted.slice(0, newSets);
                }

                return {
                    ...item,
                    name,
                    weight,
                    sets: newSets,
                    reps,
                    completedSets: currentCompleted
                };
            }
            return item;
        });

        saveData();
        renderExercises();
        modalEdit.classList.add('hidden');
    });

    // Modal Renomear Ficha
    btnEditTabName?.addEventListener('click', () => {
        editTabTitleInput.value = tabNames[activeTab].title;
        editTabSubInput.value = tabNames[activeTab].sub;
        modalTab.classList.remove('hidden');
    });

    document.getElementById('btn-close-tab-modal')?.addEventListener('click', () => modalTab.classList.add('hidden'));
    document.getElementById('btn-cancel-tab-edit')?.addEventListener('click', () => modalTab.classList.add('hidden'));

    formEditTab?.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = editTabTitleInput.value.trim();
        const sub = editTabSubInput.value.trim();
        if (!CM.validText(title, 60) || !CM.validText(sub, 100)) {
            alert('Informe um nome e uma descrição válidos.');
            return;
        }
        const updatedTabs = { ...tabNames, [activeTab]: { title, sub } };
        if (!CM.writeJson('tabNames', updatedTabs)) return;
        tabNames = updatedTabs;
        updateTabLabelsUI();
        modalTab.classList.add('hidden');
    });
}

function openEditModal(id) {
    const item = workouts[activeTab].find(ex => ex.id === id);
    if (!item) return;

    editIdInput.value = item.id;
    editNameInput.value = item.name;
    editWeightInput.value = item.weight;
    editSetsInput.value = item.sets;
    editRepsInput.value = item.reps;

    modalEdit.classList.remove('hidden');
}

// Confirmação de Exclusão Segura
function deleteExercise(id) {
    const item = workouts[activeTab].find(ex => ex.id === id);
    const confirmName = item ? item.name : 'este exercício';

    if (confirm(`Tem certeza que deseja excluir "${confirmName}" da sua ficha?`)) {
        workouts[activeTab] = workouts[activeTab].filter(ex => ex.id !== id);
        saveData();
        renderExercises();
    }
}

// Persistence
function saveData() {
    return CM.writeJson('workoutData', workouts);
}

// Renderização Principal
function renderExercises() {
    const list = workouts[activeTab] || [];
    exerciseList.innerHTML = '';

    totalBadge.textContent = `${list.length} ${list.length === 1 ? 'exercício' : 'exercícios'}`;

    if (list.length === 0) {
        exerciseList.innerHTML = '<p class="empty-msg">Nenhum exercício cadastrado nesta ficha ainda.</p>';
        return;
    }

    list.forEach(item => {
        const numSets = parseInt(item.sets) || 4;
        const completedSets = item.completedSets || new Array(numSets).fill(false);

        const card = document.createElement('div');
        card.className = 'exercise-card';

        // Render das bolinhas de séries
        let setsHTML = '';
        for (let i = 0; i < numSets; i++) {
            const isDone = completedSets[i] ? 'completed' : '';
            setsHTML += `<button class="set-circle ${isDone}" data-set="${i}" aria-label="Série ${i + 1}" aria-pressed="${completedSets[i] === true}">${i + 1}</button>`;
        }

        card.innerHTML = `
            <div class="card-top">
                <div class="exercise-info">
                    <h5></h5>
                </div>
                <div class="card-actions">
                    <button class="btn-edit" title="Editar" aria-label="Editar exercício">✏️</button>
                    <button class="btn-delete" title="Excluir" aria-label="Excluir exercício">&times;</button>
                </div>
            </div>

            <div class="load-controller">
                <span class="load-description"></span>
                <div class="quick-weight-btns">
                    <button class="btn-quick-w btn-minus">-1kg</button>
                    <button class="btn-quick-w btn-plus">+1kg</button>
                </div>
            </div>

            <div class="sets-tracker">
                <span class="sets-label">Séries:</span>
                <div class="sets-circles">
                    ${setsHTML}
                </div>
            </div>

            <div class="exercise-history">
                <span class="history-label">Histórico:</span>
            </div>
        `;

        card.querySelector('h5').textContent = item.name;
        const loadDescription = card.querySelector('.load-description');
        const loadValue = document.createElement('strong');
        loadValue.textContent = `${item.weight} kg`;
        loadDescription.append('Carga atual: ', loadValue, ` (${item.sets}x ${item.reps})`);
        card.querySelector('.exercise-history').appendChild(createHistory(item));
        // Eventos
        card.querySelector('.btn-edit').addEventListener('click', () => openEditModal(item.id));
        card.querySelector('.btn-delete').addEventListener('click', () => deleteExercise(item.id));
        
        card.querySelector('.btn-minus').addEventListener('click', () => adjustWeight(item.id, -1));
        card.querySelector('.btn-plus').addEventListener('click', () => adjustWeight(item.id, 1));

        card.querySelectorAll('.set-circle').forEach(btn => {
            btn.addEventListener('click', () => {
                const setIndex = parseInt(btn.getAttribute('data-set'));
                toggleSetCompleted(item.id, setIndex);
            });
        });

        exerciseList.appendChild(card);
    });
}
