const cron = require("node-cron");
const { releasePendingCommissions } = require("../services/commission.service");

function startCommissionCron() {
    cron.schedule("0 * * * *", async () => {
        console.log("Running commission release job...");
        try {
            await releasePendingCommissions();
        } catch (err) {
            console.error("Commission release failed:", err.message);
        }
    });

    console.log("Commission release job scheduled");
}

module.exports = { startCommissionCron };
