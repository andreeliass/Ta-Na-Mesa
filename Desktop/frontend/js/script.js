const itens = document.querySelectorAll('.menu p');
const indicador = document.querySelector('.indicador');
const telas = document.querySelectorAll('.tela');
const grade = document.querySelector('.grade-mesas');

const STATUS = {
    livre: {
        classe: 'mesa-livre',
        titulo: 'Livre',
        selo: 'Disponível'
    },
    ocupada: {
        classe: 'mesa-ocupada',
        titulo: 'Ocupada',
        selo: 'Em consumo'
    },
    espera: {
        classe: 'mesa-espera',
        titulo: 'À espera',
        selo: 'Aguardando'
    },
    pendente: {
        classe: 'mesa-pendente',
        titulo: 'Pendente',
        selo: 'Comanda aberta'
    },
    consumo: {
        classe: 'mesa-consumo',
        titulo: 'Em consumo',
        selo: 'Consumindo'
    }
};

let mesas = [];
let comandas = [];
let proximoIdComanda = 1;
let mesaSelecionada = null;

async function recarregarDados() {
    const resposta = await fetch('/api/estado');
    const estado = await resposta.json();
    mesas = estado.mesas || [];
    comandas = estado.comandas || [];
    proximoIdComanda = estado.proximoIdComanda || 1;
}

function salvar() {
    fetch('/api/estado', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mesas, comandas, proximoIdComanda })
    });
}

function ouvirMudancas(aoMudar) {
    const protocolo = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(protocolo + '://' + location.host);
    ws.onmessage = aoMudar;
    ws.onclose = () => setTimeout(() => ouvirMudancas(aoMudar), 2000);
}
function moverIndicador(item) {
    if (!item || !indicador) return;

    indicador.style.top = item.offsetTop + 'px';
    indicador.style.height = item.offsetHeight + 'px';
}

itens.forEach(item => {
    item.addEventListener('click', () => {
        itens.forEach(i => i.classList.remove('ativo'));
        item.classList.add('ativo');
        moverIndicador(item);
        telas.forEach(t => t.classList.remove('ativa'));
        document.getElementById(item.dataset.tela).classList.add('ativa');
    });
});

// O script é carregado no fim do body, então o menu já existe aqui.
moverIndicador(document.querySelector('.menu p.ativo'));

function criarCardMesa(mesa) {
    const info = STATUS[mesa.status];

    if (!info) {
        console.warn('Status desconhecido:', mesa.status);
        return document.createElement('div');
    }

    const card = document.createElement('div');
    card.className = 'mesa ' + info.classe;
    card.innerHTML = `
        <b>Mesa ${mesa.numero}</b>
        <span class="statusmesa">${info.titulo}</span>
        <span class="selo">${info.selo}</span>`;
    return card;
}

function desenharMesas() {
    const grade = document.querySelector('.grade-mesas');
    grade.innerHTML = '';
    mesas.forEach(m => grade.appendChild(criarCardMesa(m)));
}


function ajustarQuantidade(n) {
    while (mesas.length < n) {
        mesas.push({ numero: mesas.length + 1, status: 'livre', tempoConsumo: '—', pessoas: 0, totalParcial: 0 });
    }
    mesas.length = n;
    
}

function mostrarDetalhesMesa(mesa) {
    mesaSelecionada = mesa || null;
    grade.querySelectorAll('.mesa').forEach(card => card.classList.remove('mesa-selecionada'));
    if (mesa) {
        const cards = [...grade.querySelectorAll('.mesa')];
        cards.find(card => card.querySelector('b')?.textContent === `Mesa ${mesa.numero}`)
            ?.classList.add('mesa-selecionada');
    }
    const campos = {
        numero: document.getElementById('detalheNumero'),
        status: document.getElementById('detalheStatus'),
        tempo: document.getElementById('detalheTempo'),
        pessoas: document.getElementById('detalhePessoas'),
        total: document.getElementById('detalheTotal')
    };

    if (!mesa) {
        campos.numero.textContent = 'Selecione uma mesa';
        campos.status.textContent = '—';
        campos.tempo.textContent = '—';
        campos.pessoas.textContent = '—';
        campos.total.textContent = '—';
        return;
    }

    campos.numero.textContent = `Mesa ${mesa.numero}`;
    campos.status.textContent = STATUS[mesa.status]?.titulo || 'Indefinido';
    campos.tempo.textContent = mesa.tempoConsumo || '—';
    campos.pessoas.textContent = mesa.pessoas ?? 0;
    campos.total.textContent = (mesa.totalParcial ?? 0).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    });
}
function atualizarResumo(){
    const totais = {
        livre: 0,
        ocupada: 0,
        espera: 0,
        pendente: 0,
        consumo: 0
    };
    mesas.forEach(mesa => {
        totais[mesa.status]++;
    });
    
    document.getElementById('numeroLivres').textContent = totais.livre;
    document.getElementById('numeroOcupadas').textContent = totais.ocupada;
    document.getElementById('numeroEspera').textContent = totais.espera;
    document.getElementById('numeroPendente').textContent = totais.pendente;
    document.getElementById('numeroConsumo').textContent = totais.consumo;

}

const campoQuantidade = document.getElementById('qtdMesas');
const quantidadeInicial = parseInt(campoQuantidade.value, 10);
ajustarQuantidade(quantidadeInicial);
desenharMesas()
atualizarResumo()

document.getElementById('aplicarMesas').addEventListener('click', () => {
    document.getElementById('aplicarMesas').hidden = true;
    const n = parseInt(campoQuantidade.value, 10);
    if (isNaN(n) || n < 1 || n > 100) return;

    const emUso = mesas.slice(n).some(m => m.status !== 'livre');
    if (emUso) {
    alert('Há mesas em uso entre as que seriam removidas.');
    return;
    }

    ajustarQuantidade(n);
    localStorage.setItem('mesas', JSON.stringify(mesas));
    desenharMesas();
    atualizarResumo();
    salvar()
});

ouvirMudancas(async () => {
    await recarregarDados()
    desenharMesas()
    atualizarResumo()
})

document.getElementById('verComanda').addEventListener('click', () => {
    document.querySelector('.menu p[data-tela="tela-comandas"]')?.click();
});
