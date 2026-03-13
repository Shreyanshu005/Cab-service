const prisma = require("../config/db");

async function releasePendingCommissions() {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    try {
        const result = await prisma.commission.updateMany({
            where: {
                status: "pending",
                booking: {
                    created_at: { lt: twentyFourHoursAgo },
                },
            },
            data: {
                status: "released",
                released_at: new Date(),
            },
        });

        if (result.count > 0) {
            console.log(`Released ${result.count} pending commission(s)`);
        }

        return result;
    } catch (err) {
        console.error("Error releasing commissions:", err.message);
        throw err;
    }
}

module.exports = { releasePendingCommissions };
