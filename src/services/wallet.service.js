const prisma = require("../config/db");
const { ApiError } = require("../middleware/errorHandler");

async function addMoney({ user_id, amount }) {
    if (!user_id) throw new ApiError(400, "user_id is required");
    if (!amount || amount <= 0) throw new ApiError(400, "amount must be a positive number");

    const user = await prisma.user.findUnique({ where: { id: user_id } });
    if (!user) throw new ApiError(404, "User not found");

    const result = await prisma.$transaction(async (tx) => {
        const updatedUser = await tx.user.update({
            where: { id: user_id },
            data: { wallet_balance: { increment: amount } },
        });

        const transaction = await tx.transaction.create({
            data: {
                user_id,
                type: "credit",
                amount,
                reference_id: null,
            },
        });

        return { wallet_balance: updatedUser.wallet_balance, transaction };
    });

    return result;
}

async function getBalance(user_id) {
    if (!user_id) throw new ApiError(400, "user_id is required");

    const user = await prisma.user.findUnique({
        where: { id: user_id },
        select: { id: true, name: true, wallet_balance: true },
    });

    if (!user) throw new ApiError(404, "User not found");
    return user;
}

async function getTransactions(user_id, { page = 1, limit = 20 }) {
    if (!user_id) throw new ApiError(400, "user_id is required");

    const user = await prisma.user.findUnique({ where: { id: user_id } });
    if (!user) throw new ApiError(404, "User not found");

    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
        prisma.transaction.findMany({
            where: { user_id },
            orderBy: { created_at: "desc" },
            skip,
            take: limit,
        }),
        prisma.transaction.count({ where: { user_id } }),
    ]);

    return {
        transactions,
        pagination: {
            page,
            limit,
            total,
            total_pages: Math.ceil(total / limit),
        },
    };
}

module.exports = { addMoney, getBalance, getTransactions };
