// ===== DADOS E LÓGICA (sem mexer na tela) =====
// Quando o backend existir, este arquivo é o que troca: as telas continuam iguais.

const STATUS = {
    livre:    { classe: 'mesa-livre',    titulo: 'Livre',      selo: 'Disponível' },
    ocupada:  { classe: 'mesa-ocupada',  titulo: 'Ocupada',    selo: 'Sem pedido' },
    espera:   { classe: 'mesa-espera',   titulo: 'À espera',   selo: 'Aguardando' },
    consumo:  { classe: 'mesa-consumo',  titulo: 'Em consumo', selo: 'Consumindo' },
    pendente: { classe: 'mesa-pendente', titulo: 'Pendente',   selo: 'Conta pedida' }
};

const produtos = [
    { id: 1, nome: 'Feijoada',          categoria: 'prato',     preco: 3500 },
    { id: 2, nome: 'Filé à parmegiana', categoria: 'prato',     preco: 4200 },
    { id: 3, nome: 'Refrigerante',      categoria: 'bebida',    preco: 600 },
    { id: 4, nome: 'Suco natural',      categoria: 'bebida',    preco: 800 },
    { id: 5, nome: 'Cerveja long neck', categoria: 'bebida',    preco: 1000 },
    { id: 6, nome: 'Pudim',             categoria: 'sobremesa', preco: 1200 }
];

const QTD_MESAS_PADRAO = 6;

function carregar(chave, padrao) {
    try {
        const texto = localStorage.getItem(chave);
        return texto ? JSON.parse(texto) : padrao;
    } catch (e) {
        return padrao;
    }
}

function gerarMesas(n) {
    const lista = [];
    for (let i = 1; i <= n; i++) {
        lista.push({ numero: i, status: 'livre', inicio: null });
    }
    return lista;
}

let mesas = [];
let comandas = [];
let proximoIdComanda = 1;

async function recarregarDados() {
    const resposta = await fetch('/api/estado')
    const estado = await resposta.json()
    mesas = await estado.mesas || []
    comandas = estado.comandas || []
    proximoIdComanda = estado.proximoIdComanda || 1
}

function salvar() {
    fetch('/api/estado', {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({mesas, comandas, proximoIdComanda})
    })
}
function ouvirMudancas(aoMudar) {
    const protocolo = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(protocolo + '://' + location.host);
    ws.onmessage = aoMudar;
    ws.onclose = () => setTimeout(() => ouvirMudancas(aoMudar), 2000);
}
function acharMesa(numero) {
    return mesas.find(m => m.numero === numero);
}

function comandaAberta(numeroMesa) {
    return comandas.find(c => c.mesaNumero === numeroMesa && c.status !== 'paga');
}

function mudarStatusMesa(numero, status) {
    const mesa = acharMesa(numero);
    if (!mesa) return;
    mesa.status = status;
    mesa.inicio = status === 'livre' ? null : (mesa.inicio || Date.now());
}

function abrirComanda(numeroMesa, pessoas) {
    const existente = comandaAberta(numeroMesa);
    if (existente) return existente;

    const comanda = {
        id: proximoIdComanda++,
        mesaNumero: numeroMesa,
        pessoas: pessoas,
        status: 'aberta',
        abertaEm: Date.now(),
        itens: []
    };
    comandas.push(comanda);
    mudarStatusMesa(numeroMesa, 'ocupada');
    salvar();
    return comanda;
}

function adicionarItem(comanda, produto, quantidade = 1) {
    if (comanda.status !== 'aberta') return false;

    const existente = comanda.itens.find(i => i.produtoId === produto.id);
    if (existente) {
        existente.quantidade += quantidade;
    } else {
        comanda.itens.push({
            produtoId: produto.id,
            nome: produto.nome,
            preco: produto.preco,
            quantidade: quantidade,
            status: 'pedido'
        });
    }
    mudarStatusMesa(comanda.mesaNumero, 'espera');
    salvar();
    return true;
}

function alterarQuantidade(comanda, produtoId, delta) {
    if (comanda.status !== 'aberta') return;

    const item = comanda.itens.find(i => i.produtoId === produtoId);
    if (!item) return;

    item.quantidade += delta;
    if (item.quantidade <= 0) {
        comanda.itens = comanda.itens.filter(i => i.produtoId !== produtoId);
    }
    if (comanda.itens.length === 0) {
        mudarStatusMesa(comanda.mesaNumero, 'ocupada');
    }
    salvar();
}

function marcarEntregue(comanda) {
    comanda.itens.forEach(i => { i.status = 'entregue'; });
    mudarStatusMesa(comanda.mesaNumero, 'consumo');
    salvar();
}

function pedirConta(comanda) {
    comanda.status = 'conta';
    mudarStatusMesa(comanda.mesaNumero, 'pendente');
    salvar();
}

function pagarComanda(comanda) {
    comanda.status = 'paga';
    mudarStatusMesa(comanda.mesaNumero, 'livre');
    salvar();
}

function calcularTotal(comanda) {
    return comanda.itens.reduce((soma, i) => soma + i.preco * i.quantidade, 0);
}

function formatarPreco(centavos) {
    return 'R$ ' + (centavos / 100).toFixed(2).replace('.', ',');
}

function formatarTempo(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
}
