const walletService = require("../services/wallet.service");

async function addMoney(req, res, next) {
    try {
        const { user_id, amount } = req.body;
        if (!user_id || !amount) {
            return res.status(400).json({
                success: false,
                error: "user_id and amount are required",
            });
        }
        const result = await walletService.addMoney({
            user_id,
            amount: parseFloat(amount),
        });
        res.json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

async function getBalance(req, res, next) {
    try {
        const { user_id } = req.query;
        if (!user_id) {
            return res.status(400).json({
                success: false,
                error: "user_id query parameter is required",
            });
        }
        const result = await walletService.getBalance(user_id);
        res.json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

async function getTransactions(req, res, next) {
    try {
        const { user_id, page, limit } = req.query;
        if (!user_id) {
            return res.status(400).json({
                success: false,
                error: "user_id query parameter is required",
            });
        }
        const result = await walletService.getTransactions(user_id, {
            page: page ? parseInt(page) : 1,
            limit: limit ? parseInt(limit) : 20,
        });
        res.json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

module.exports = { addMoney, getBalance, getTransactions };
