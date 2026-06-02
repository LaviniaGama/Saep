const express = require('express');
const router = express.Router();
const db = require('../db');

//listar produtos
router.get('/listar', (req, res) => {
    db.query('SELECT * FROM produtos', (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao buscar produtos'});
        }
        res.json(results);
    })
})

//cadastrar produtos
router.post('/cadastrar', (req, res) => {
    const { nome, quantidade, valor, categoria, unidade_media} = req.body;
    if (!nome || quantidade ==null || valor == null || !categoria) {
        return res.status(400).json({ error: 'Cadastro inválido'});
    }
    
    db.query('INSERT INTO produtos (nome, valor, quantidade, categoria, unidade_media) VALUES (?, ?, ?, ?, ?)', 
        [nome, valor, quantidade, categoria, unidade_media],
        (err, results) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: 'Erro ao cadatrar produto'});
             }
             return res.status(201).json({ message: 'Produto cadastrado com sucesso', id: results.insertId});
        }
    );
});

//Registrar entrada

router.post('/entrada', (req, res) => {
    const { id, quantidade } = req.body;
    if (id == null || quantidade == null) {
        return res.status(400).json({ error: 'Entrada inválida' });
    }
    db.query('UPDATE produtos SET quantidade = quantidade + ? WHERE id = ?',
        [quantidade, id],
        (err, results) => {
            if (err) {
                return res.status(500).json({ error: 'Erro ao registrar entrada de produtos' });
            }
            if (results.affectedRows === 0) {
                return res.status(404).json({ error: 'Produto não encontrado' });
            }
            return res.status(200).json({ message: 'Entrada registrada!' });
        }
    );
});

//Valor total
router.get('/valor-total', (req, res) => {
    db.query('SELECT categoria, SUM(quantidade * valor) AS valor_total FROM produtos GROUP BY categoria', (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao buscar valor'});
        }
        res.json(results);
    });
});

//saidas
router.get('/saidas', (req, res) => {
    db.query('SELECT * FROM movimentacoes WHERE tipo = "saida" ORDER BY datas DESC', (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Erro ao buscar saidas dos produtos'});
        }
        res.json(results);
    });
});

//limites
router. get('/limites', (req, res) => {
    db.query('SELECT id, nome, quantidade, valor, categoria, (quantidade / 100) * 100 AS percentual FROM produtos WHERE quantidade <= 0 OR quantidade >= 100', (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Erro ao buscar produtos'});
        }
        res.json(results);
    });
});

//listar movimentacoes de entradae saida no periodo informado
router.get('/movimentacoes', (req, res) => {
    const { data_inicial, data_final } = req.query;

    if (!data_inicial || !data_final) {
        return res.status(400).json({ error: 'Deu erro' });
    }
    
    const querySQL = `
    SELECT
        p.nome AS nome_do_produto,
        p.unidade_medida,
        SUM(CASE WHEN m.tipo = 'entrada' THEN m.quantidade ELSE 0 END) AS total_entrada,
        SUM(CASE WHEN m.tipo = 'saida' THEN m.quantidade ELSE 0 END) AS total_saida,
        SUM(CASE WHEN m.tipo = 'saida' THEN m.quantidade ELSE 0 END) AS saida_no_periodo.
        SUM(CASE WHEN m.tipo = 'entrada' THEN m.quantidade ELSE 0 END) AS valor_total_fianceiro_das_entradas,
        SUM(CASE WHEN m.tipo - 'saida' THEN m.quantidade * p.valor ELSE 0 END) AS valor_financeiro_das_saidas
        FROM produtos p
        INNER JOIN movimentacoes m ON p.id = m.produtos_id
        WHERE m.datas BETWEEN ? AND ?
        GROUP BY p.id, p.nome, p.unidade_media;
    `;

    db.query(querySQL, [data_inicial, data_final], (err, results) => {
        if (err) {
            console.error('Erro no SQL:', err);
            return res.status(500).json({ error: 'Erro ao buscar movimentacoes'});
        }
        res.json(results);
    })
});

//Listar todos os produtos com maior volume de saida
router.get('/maiores-saidas', (req, res) => {
    const { data_inicial, data_final } = req.query;

    if (!data_inicial || !data_final) {
        return res.status(400).json({ error: 'Deu erro' });
    }

    const querySQL = `
    SELECT
        p.nome AS nome_do_produto,
        SUM(m.quantidade) AS quantidade_total_saidas,
        SUM(m.quantidade * p.valor) AS valor_total_saidas,
        FROM produtos p 
        INNER JOIN movimentacoes m ON p.id = m.produtos_id
        WHERE m.tipo = 'saida' AND m.datas BETWEEN ? AND ?
        GROUP BY p.id, p.nome
        ORDER BY quantidade_total_saidas DESC;
    `;

    db.query(querySQL, [data_inicial, data_final], (err, results) => {
        if (err) {
            console.error('Erro no SQL:', err);
            return res.status(500).json({ error: 'Erro ao buscar maiores saidas' });
        }
        res.json(results);
    });
});
module.exports = router;