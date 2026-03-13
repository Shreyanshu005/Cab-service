const express = require("express");
const router = express.Router();
const nearbyServicesController = require("../controllers/nearbyServices.controller");
router.get("/", nearbyServicesController.getNearbyServices);
module.exports = router;
