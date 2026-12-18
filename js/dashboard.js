document.addEventListener('DOMContentLoaded', () => {
    const CM = window.CountOnMe;
    if (!CM.requireDemoSession()) return;

    // 1. SELEÇÃO DE ELEMENTOS DO DOM (IDs Corrigidos)
    const calcForm = document.getElementById('calculator-form');
    const calcModal = document.getElementById('calculator-modal');
    const btnCloseModal = document.getElementById('modal-close');
    const calcTypeInput = document.getElementById('calc-type');
    const modalTitle = document.getElementById('modal-title');
    
    // Campos dinâmicos da modal
    const advancedFields = document.querySelectorAll('.calc-field-advanced');
    const activityFields = document.querySelectorAll('.calc-field-activity');
    
    // Elementos dos Cards do Dashboard
    const valWeight = document.getElementById('val-weight');
    const valImc = document.getElementById('val-imc');
    const valTdee = document.getElementById('val-tdee');
    const statusWeight = document.getElementById('status-weight');
    const statusImc = document.getElementById('status-imc');
    const statusTdee = document.getElementById('status-tdee');
    const badgeGoal = document.getElementById('badge-goal');

    const result = document.getElementById('calculation-result');
    const error = document.getElementById('calc-error');
    let profile = CM.readJson('fitDashboardData', null, CM.validDashboard);
    if (profile && ['imc', 'tmb'].includes(profile.type)) {
        // Legacy IMC/TMB submissions wrongly stored an estimated TDEE as a goal.
        profile = { ...profile, tdee: null };
    }

    // 2. FUNÇÕES DA MODAL
    function openModal() {
        if (calcModal) calcModal.classList.add('active');
        if (error) error.textContent = '';
        if (profile) {
            document.getElementById('calc-weight').value = profile.weight;
            document.getElementById('calc-height').value = profile.height;
            if (CM.validAge(profile.age)) document.getElementById('calc-age').value = profile.age;
            if (['male', 'female'].includes(profile.gender)) document.getElementById('calc-gender').value = profile.gender;
            if ([1.2, 1.375, 1.55, 1.725, 1.9].includes(profile.activity)) document.getElementById('calc-activity').value = profile.activity;
        }
    }

    function closeModal() {
        if (calcModal) calcModal.classList.remove('active');
    }

    if (btnCloseModal) btnCloseModal.addEventListener('click', closeModal);

    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });

    // Fechar ao clicar fora do conteúdo da modal
    window.addEventListener('click', (e) => {
        if (e.target === calcModal) closeModal();
    });

    // 3. EVENT LISTENERS PARA OS BOTÕES "ACESSAR" (.btn-tool)
    const toolButtons = document.querySelectorAll('.tool-card .btn-tool');
    
    toolButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            const toolCard = e.target.closest('.tool-card');
            const toolType = toolCard.getAttribute('data-tool');

            if (calcTypeInput) calcTypeInput.value = toolType;

            // Ajusta o título e a exibição dos campos de acordo com a ferramenta
            if (toolType === 'imc') {
                if (modalTitle) modalTitle.textContent = 'Calculadora de IMC';
                advancedFields.forEach(el => el.classList.add('hidden'));
                activityFields.forEach(el => el.classList.add('hidden'));

            } else if (toolType === 'tmb') {
                if (modalTitle) modalTitle.textContent = 'Metabolismo Basal (TMB)';
                advancedFields.forEach(el => el.classList.remove('hidden'));
                activityFields.forEach(el => el.classList.add('hidden'));

            } else if (toolType === 'bulk') {
                if (modalTitle) modalTitle.textContent = 'Calculadora de Bulk (+350 kcal)';
                advancedFields.forEach(el => el.classList.remove('hidden'));
                activityFields.forEach(el => el.classList.remove('hidden'));

            } else if (toolType === 'cut') {
                if (modalTitle) modalTitle.textContent = 'Calculadora de Cut (-450 kcal)';
                advancedFields.forEach(el => el.classList.remove('hidden'));
                activityFields.forEach(el => el.classList.remove('hidden'));
            }

            document.getElementById('calc-age').required = toolType !== 'imc';
            openModal();
        });
    });

    // 4. SUBMIT DO FORMULÁRIO (CÁLCULO E SALVAMENTO)
    if (calcForm) {
        calcForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const weight = Number(document.getElementById('calc-weight').value);
            const heightCm = Number(document.getElementById('calc-height').value);
            const age = Number(document.getElementById('calc-age').value);
            const gender = document.getElementById('calc-gender').value;
            const activity = Number(document.getElementById('calc-activity').value);
            const type = calcTypeInput.value;
            if (!CM.validWeight(weight) || !CM.validHeight(heightCm) || !['imc', 'tmb', 'bulk', 'cut'].includes(type) ||
                (type !== 'imc' && (!CM.validAge(age) || !['male', 'female'].includes(gender))) ||
                (['bulk', 'cut'].includes(type) && ![1.2, 1.375, 1.55, 1.725, 1.9].includes(activity))) {
                error.textContent = 'Confira os valores informados. As estimativas de energia destinam-se a adultos.';
                return;
            }

            const imc = CM.bmi(weight, heightCm);
            const userData = { ...profile, weight, height: heightCm, imc, type: profile?.type || 'imc' };
            let message = `IMC estimado: ${imc.toFixed(1)}. Não é um diagnóstico.`;
            if (type !== 'imc') {
                const tmbRaw = CM.bmr(weight, heightCm, age, gender);
                const tmb = Math.round(tmbRaw);
                if (!CM.validEnergy(tmb)) {
                    error.textContent = 'Não foi possível estimar a TMB com esses dados.';
                    return;
                }
                Object.assign(userData, { age, gender, tmb });
                message = `TMB estimada: ${tmb.toLocaleString('pt-BR')} kcal/dia. A TMB não é uma meta alimentar.`;
                if (type === 'bulk' || type === 'cut') {
                    const tdee = Math.round(tmbRaw * activity);
                    // Preserve the existing estimated adjustment, without applying it as a prescription.
                    const estimate = tdee + (type === 'bulk' ? 350 : -450);
                    if (!CM.validEnergy(estimate) || estimate < tmb) {
                        error.textContent = 'A estimativa está fora dos limites de cálculo do aplicativo. Revise os dados.';
                        return;
                    }
                    Object.assign(userData, { activity, type, tdee: estimate });
                    message = 'Estimativa calculada. Não substitui orientação nutricional individualizada.';
                } else if (!profile || ['imc', 'tmb'].includes(profile.type)) {
                    userData.type = 'tmb';
                    userData.tdee = null;
                }
            }
            if (!CM.writeJson('fitDashboardData', userData)) return;
            profile = userData;
            renderData(profile);
            result.textContent = message;

            // Fechar Modal
            closeModal();
        });
    }

    // 5. FUNÇÃO PARA RENDERIZAR OS DADOS NA TELA
    function renderData(data, latestWeight) {
        const weight = latestWeight ?? data?.weight;
        valWeight.textContent = CM.validWeight(weight) ? weight.toFixed(1) : '—';
        statusWeight.textContent = CM.validWeight(weight) ? 'Último peso registrado' : 'Registre seu peso';
        const imc = data && CM.validWeight(weight) ? CM.bmi(weight, data.height) : null;
        valImc.textContent = Number.isFinite(imc) ? imc.toFixed(1) : '—';
        statusImc.textContent = Number.isFinite(imc) ? CM.bmiLabel(imc) : 'Informe peso e altura';
        const hasGoal = data && ['bulk', 'cut', 'maint'].includes(data.type) && CM.validEnergy(data.tdee);
        valTdee.textContent = hasGoal ? data.tdee.toLocaleString('pt-BR') : '—';
        statusTdee.textContent = hasGoal ? 'Estimativa, não uma prescrição' : 'Nenhuma estimativa de meta salva';
        const goal = hasGoal ? data.type : 'maint';
        badgeGoal.className = `badge-goal badge-${goal}`;
        badgeGoal.textContent = hasGoal ? ({ bulk: '🔥 Bulk', cut: '✂️ Cut', maint: '⚡ Manutenção' })[goal] : 'Sem meta';
    }

    renderData(profile);
    inicializarHistoricoDePeso();

    // 8. HISTÓRICO DE PESO
    function carregarHistoricoDePeso() {
        return CM.readJson('weightHistory', [], CM.validWeightHistory).sort((a, b) => a.date.localeCompare(b.date));
    }

    function registrarPesoDeHoje(pesoValor) {
        let historico = carregarHistoricoDePeso();
        const hoje = CM.todayKey();

        // Se já existe um registro de hoje, atualiza em vez de duplicar
        const indiceExistente = historico.findIndex(item => item.date === hoje);
        if (indiceExistente >= 0) {
            historico[indiceExistente].weight = pesoValor;
        } else {
            historico.push({ date: hoje, weight: pesoValor });
        }

        historico.sort((a, b) => a.date.localeCompare(b.date));
        if (!CM.writeJson('weightHistory', historico)) return false;
        if (profile) {
            const updated = { ...profile, weight: pesoValor, imc: CM.bmi(pesoValor, profile.height) };
            if (CM.writeJson('fitDashboardData', updated)) profile = updated;
        }
        renderData(profile, pesoValor);
        renderizarHistoricoDePeso(historico);
        return true;
    }

    function renderizarHistoricoDePeso(historico) {
        const lista = document.getElementById('weight-history-list');
        const resumo = document.getElementById('weight-trend-summary');
        if (!lista || !resumo) return;

        lista.innerHTML = '';

        if (historico.length === 0) {
            resumo.textContent = 'Nenhum peso registrado ainda.';
            return;
        }

        // Lista do mais recente pro mais antigo
        [...historico].reverse().forEach(item => {
            const li = document.createElement('li');
            li.textContent = `${item.date} — ${item.weight.toFixed(1)} kg`;
            lista.appendChild(li);
        });

        // Tendência: compara o registro mais recente com o de ~7 dias atrás
        const maisRecente = historico[historico.length - 1];
        const seteDiasAtras = new Date(maisRecente.date);
        seteDiasAtras.setDate(seteDiasAtras.getDate() - 7);

        const referencia = [...historico].reverse().find(item => new Date(item.date) <= seteDiasAtras);

        if (referencia) {
            const diferenca = (maisRecente.weight - referencia.weight).toFixed(1);
            const sinal = diferenca >= 0 ? '+' : '';
            const dias = Math.round((new Date(maisRecente.date) - new Date(referencia.date)) / 86400000);
            resumo.textContent = `${sinal}${diferenca}kg em ${dias} dias (de ${referencia.date} até ${maisRecente.date})`;
        } else {
            resumo.textContent = `Peso atual: ${maisRecente.weight.toFixed(1)}kg — ainda sem 7 dias de histórico pra calcular tendência`;
        }
    }

    function inicializarHistoricoDePeso() {
        const historico = carregarHistoricoDePeso();
        renderizarHistoricoDePeso(historico);
        if (!profile && historico.length) renderData(null, historico.at(-1).weight);

        const formLogWeight = document.getElementById('form-log-weight');
        const inputTodayWeight = document.getElementById('input-today-weight');

        if (formLogWeight) {
            formLogWeight.addEventListener('submit', (e) => {
                e.preventDefault();
                const peso = Number(inputTodayWeight.value);
                if (!CM.validWeight(peso)) return;
                if (registrarPesoDeHoje(peso)) formLogWeight.reset();
            });
        }
    }

});
