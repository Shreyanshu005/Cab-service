const express = require("express");
const router = express.Router();
const walletController = require("../controllers/wallet.controller");
router.post("/add", walletController.addMoney);
router.get("/balance", walletController.getBalance);
router.get("/transactions", walletController.getTransactions);
module.exports = router;
