// ===== TELAS E EVENTOS =====
const $ = id => document.getElementById(id);

let mesaAtual = null;
let categoriaAtual = 'todos';
let pessoasModal = 2;
let mesaParaAbrir = null;
let timerToast = null;

function mostrarTela(id) {
    document.querySelectorAll('.tela').forEach(t => {
        t.classList.toggle('ativa', t.id === id);
    });
    window.scrollTo(0, 0);
}

function avisar(texto) {
    const toast = $('toast');
    toast.textContent = texto;
    toast.classList.add('visivel');
    clearTimeout(timerToast);
    timerToast = setTimeout(() => toast.classList.remove('visivel'), 1600);
}

// ----- TELA 1: MESAS -----
function desenharContadores() {
    const ordem = ['livre', 'ocupada', 'espera', 'consumo', 'pendente'];
    $('contadores').innerHTML = ordem.map(chave => {
        const qtd = mesas.filter(m => m.status === chave).length;
        return `<span class="contador ${STATUS[chave].classe}"><b>${qtd}</b> ${STATUS[chave].titulo}</span>`;
    }).join('');
}

function criarCardMesa(mesa) {
    const info = STATUS[mesa.status];
    const comanda = comandaAberta(mesa.numero);
    const total = comanda ? formatarPreco(calcularTotal(comanda)) : '';

    const card = document.createElement('button');
    card.className = 'mesa ' + info.classe;
    card.innerHTML = `
        <b>Mesa ${String(mesa.numero).padStart(2, '0')}</b>
        <span class="titulo-status">${info.titulo}</span>
        <span class="selo">${info.selo}</span>
        <span class="total-mesa">${total}</span>`;
    card.addEventListener('click', () => abrirMesa(mesa));
    return card;
}

function desenharMesas() {
    const grade = $('gradeMesas');
    grade.innerHTML = '';
    mesas.forEach(m => grade.appendChild(criarCardMesa(m)));
    desenharContadores();
}

function abrirMesa(mesa) {
    const comanda = comandaAberta(mesa.numero);
    if (comanda) {
        mesaAtual = mesa;
        desenharComanda();
        mostrarTela('tela-comanda');
        return;
    }
    if (mesa.status === 'livre') {
        mesaParaAbrir = mesa;
        pessoasModal = 2;
        $('qtdPessoas').textContent = pessoasModal;
        $('modalTitulo').textContent = 'Abrir Mesa ' + mesa.numero;
        $('modalPessoas').hidden = false;
    }
}

// ----- JANELA: PESSOAS -----
$('menosPessoas').addEventListener('click', () => {
    if (pessoasModal > 1) pessoasModal--;
    $('qtdPessoas').textContent = pessoasModal;
});

$('maisPessoas').addEventListener('click', () => {
    if (pessoasModal < 30) pessoasModal++;
    $('qtdPessoas').textContent = pessoasModal;
});

$('cancelarAbrir').addEventListener('click', () => {
    $('modalPessoas').hidden = true;
    mesaParaAbrir = null;
});

$('confirmarAbrir').addEventListener('click', () => {
    if (!mesaParaAbrir) return;
    abrirComanda(mesaParaAbrir.numero, pessoasModal);
    mesaAtual = acharMesa(mesaParaAbrir.numero);
    $('modalPessoas').hidden = true;
    mesaParaAbrir = null;
    desenharMesas();
    desenharComanda();
    mostrarTela('tela-comanda');
});

// ----- TELA 2: COMANDA -----
function desenharComanda() {
    if (!mesaAtual) return;
    const comanda = comandaAberta(mesaAtual.numero);
    if (!comanda) {
        voltarParaMesas();
        return;
    }
    const mesa = acharMesa(mesaAtual.numero);
    const info = STATUS[mesa.status];

    $('tituloComanda').textContent = 'Mesa ' + String(mesa.numero).padStart(2, '0');
    $('seloComanda').textContent = info.titulo;
    $('seloComanda').className = 'selo ' + info.classe;
    $('infoComanda').textContent = comanda.pessoas + (comanda.pessoas === 1 ? ' pessoa' : ' pessoas');

    const lista = $('listaItens');
    if (comanda.itens.length === 0) {
        lista.innerHTML = '<p class="vazio">Nenhum item ainda. Toque em Adicionar item.</p>';
    } else {
        const bloqueado = comanda.status !== 'aberta';
        lista.innerHTML = comanda.itens.map(i => `
            <div class="item">
                <div class="item-texto">
                    <b>${i.nome}</b>
                    <span>${formatarPreco(i.preco)} cada</span>
                </div>
                <div class="item-qtd">
                    <button class="stp" data-id="${i.produtoId}" data-delta="-1" ${bloqueado ? 'disabled' : ''} aria-label="Diminuir ${i.nome}">−</button>
                    <b>${i.quantidade}</b>
                    <button class="stp" data-id="${i.produtoId}" data-delta="1" ${bloqueado ? 'disabled' : ''} aria-label="Aumentar ${i.nome}">+</button>
                </div>
                <b class="item-subtotal">${formatarPreco(i.preco * i.quantidade)}</b>
            </div>`).join('');
    }

    $('totalComanda').textContent = formatarPreco(calcularTotal(comanda));

    const aberta = comanda.status === 'aberta';
    $('btnAdicionar').hidden = !aberta;
    $('btnEntregue').hidden = !(aberta && mesa.status === 'espera');
    $('btnConta').hidden = !(aberta && comanda.itens.length > 0);
    $('avisoConta').hidden = aberta;
    $('btnPagar').hidden = aberta;

    atualizarTempo();
}

function atualizarTempo() {
    if (!mesaAtual) return;
    const comanda = comandaAberta(mesaAtual.numero);
    $('tempoComanda').textContent = comanda ? formatarTempo(Date.now() - comanda.abertaEm) : '00:00:00';
}

function voltarParaMesas() {
    mesaAtual = null;
    desenharMesas();
    mostrarTela('tela-mesas');
}

$('listaItens').addEventListener('click', e => {
    const botao = e.target.closest('button[data-id]');
    if (!botao || !mesaAtual) return;
    const comanda = comandaAberta(mesaAtual.numero);
    alterarQuantidade(comanda, parseInt(botao.dataset.id), parseInt(botao.dataset.delta));
    desenharComanda();
    desenharMesas();
});

$('voltarMesas').addEventListener('click', voltarParaMesas);

$('btnAdicionar').addEventListener('click', () => {
    desenharCardapio();
    mostrarTela('tela-cardapio');
});

$('btnEntregue').addEventListener('click', () => {
    const comanda = comandaAberta(mesaAtual.numero);
    marcarEntregue(comanda);
    desenharComanda();
    desenharMesas();
    avisar('Itens marcados como entregues');
});

$('btnConta').addEventListener('click', () => {
    if (!confirm('Pedir a conta da Mesa ' + mesaAtual.numero + '?')) return;
    pedirConta(comandaAberta(mesaAtual.numero));
    desenharComanda();
    desenharMesas();
    avisar('Conta pedida');
});

$('btnPagar').addEventListener('click', () => {
    if (!confirm('Registrar o pagamento da Mesa ' + mesaAtual.numero + '?')) return;
    pagarComanda(comandaAberta(mesaAtual.numero));
    avisar('Pagamento registrado. Mesa livre.');
    voltarParaMesas();
});

// ----- TELA 3: CARDÁPIO -----
function desenharFiltros() {
    const categorias = ['todos', 'prato', 'bebida', 'sobremesa'];
    const nomes = { todos: 'Todos', prato: 'Pratos', bebida: 'Bebidas', sobremesa: 'Sobremesas' };
    $('filtros').innerHTML = categorias.map(c =>
        `<button class="chip ${c === categoriaAtual ? 'ativo' : ''}" data-cat="${c}">${nomes[c]}</button>`
    ).join('');
}

function desenharProdutos() {
    const lista = categoriaAtual === 'todos'
        ? produtos
        : produtos.filter(p => p.categoria === categoriaAtual);

    const destino = $('listaProdutos');
    destino.innerHTML = '';
    lista.forEach(p => {
        const card = document.createElement('button');
        card.className = 'produto';
        card.innerHTML = `
            <span class="produto-texto">
                <b>${p.nome}</b>
                <span>${formatarPreco(p.preco)}</span>
            </span>
            <span class="produto-mais">+</span>`;
        card.addEventListener('click', () => {
            const comanda = comandaAberta(mesaAtual.numero);
            if (adicionarItem(comanda, p)) {
                avisar(p.nome + ' adicionado');
                desenharMesas();
                atualizarSubCardapio();
            }
        });
        destino.appendChild(card);
    });
}

function atualizarSubCardapio() {
    const comanda = comandaAberta(mesaAtual.numero);
    const qtd = comanda.itens.reduce((soma, i) => soma + i.quantidade, 0);
    $('subCardapio').textContent = 'Mesa ' + mesaAtual.numero + ' · ' + qtd + (qtd === 1 ? ' item' : ' itens');
}

function desenharCardapio() {
    desenharFiltros();
    desenharProdutos();
    atualizarSubCardapio();
}

$('filtros').addEventListener('click', e => {
    const botao = e.target.closest('button[data-cat]');
    if (!botao) return;
    categoriaAtual = botao.dataset.cat;
    desenharFiltros();
    desenharProdutos();
});

$('voltarComanda').addEventListener('click', () => {
    desenharComanda();
    mostrarTela('tela-comanda');
});

// ----- INÍCIO -----
desenharMesas();
setInterval(atualizarTempo, 1000);

// Se outra aba (ex.: a versão do recepcionista, no mesmo navegador) mudar os dados, redesenha.
window.addEventListener('storage', () => {
    recarregarDados();
    desenharMesas();
    if (mesaAtual && document.getElementById('tela-comanda').classList.contains('ativa')) {
        desenharComanda();
    }
});
