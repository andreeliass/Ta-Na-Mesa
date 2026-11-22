const express = require('express');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORTA = 3000;
const ARQUIVO = path.join(__dirname, 'dados.json');

function lerEstado() {
    try {
        return JSON.parse(fs.readFileSync(ARQUIVO, 'utf8'));
    } catch (e) {
        return { mesas: [], comandas: [], proximoIdComanda: 1 };
    }
}

function gravarEstado(estado) {
    fs.writeFileSync(ARQUIVO, JSON.stringify(estado, null, 2));
}

const app = express();
app.use(express.json());
app.use('/pc', express.static(path.join(__dirname, '..', 'Desktop', 'frontend')));
app.use('/mobile', express.static(path.join(__dirname, '..', 'Mobile', 'frontend')));

app.get('/api/estado', (req, res) => {
    res.json(lerEstado());
});

app.put('/api/estado', (req, res) => {
    console.log('PUT recebido às', new Date().toLocaleTimeString());
    gravarEstado(req.body);
    avisarTodos();
    res.json({ ok: true });
});

const servidor = http.createServer(app);
const wss = new WebSocketServer({ server: servidor });

function avisarTodos() {
    wss.clients.forEach(cliente => {
        if (cliente.readyState === 1) cliente.send('mudou');
    });
}

servidor.listen(PORTA, '0.0.0.0', () => {
    console.log('Servidor no ar na porta ' + PORTA);
});