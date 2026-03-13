const prisma = require("../config/db");
const { ApiError } = require("../middleware/errorHandler");

const autoCancelTimers = new Map();

const AUTO_CANCEL_MS = (parseInt(process.env.AUTO_CANCEL_MINUTES) || 10) * 60 * 1000;
const COMMISSION_RATE = parseFloat(process.env.COMMISSION_RATE) || 0.15;

async function requestBooking({ passenger_id, pickup, dropoff }) {
    const passenger = await prisma.user.findUnique({ where: { id: passenger_id } });
    if (!passenger) throw new ApiError(404, "Passenger not found");
    if (passenger.role !== "passenger") throw new ApiError(400, "Only passengers can request bookings");

    const booking = await prisma.booking.create({
        data: {
            passenger_id,
            pickup,
            dropoff,
            status: "searching",
        },
        include: { passenger: true },
    });

    scheduleAutoCancel(booking.id);

    return booking;
}

async function getAvailableBookings({ lat, lng, radius_km }) {
    const bookings = await prisma.booking.findMany({
        where: { status: "searching" },
        include: {
            passenger: {
                select: { id: true, name: true, phone: true },
            },
        },
        orderBy: { created_at: "desc" },
    });

    return bookings;
}

async function acceptBooking(bookingId, driver_id) {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new ApiError(404, "Booking not found");
    if (booking.status !== "searching") {
        throw new ApiError(400, `Cannot accept booking with status '${booking.status}'. Only 'searching' bookings can be accepted.`);
    }

    const driver = await prisma.driver.findUnique({ where: { id: driver_id } });
    if (!driver) throw new ApiError(404, "Driver not found");
    if (!driver.is_available) throw new ApiError(400, "Driver is not available");

    const [updatedBooking] = await prisma.$transaction([
        prisma.booking.update({
            where: { id: bookingId },
            data: {
                status: "accepted",
                driver_id: driver_id,
            },
            include: { passenger: true, driver: true },
        }),
        prisma.driver.update({
            where: { id: driver_id },
            data: { is_available: false },
        }),
    ]);

    clearAutoCancel(bookingId);

    return updatedBooking;
}

async function startRide(bookingId) {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new ApiError(404, "Booking not found");
    if (booking.status !== "accepted") {
        throw new ApiError(400, `Cannot start ride with status '${booking.status}'. Only 'accepted' bookings can be started.`);
    }

    const updatedBooking = await prisma.booking.update({
        where: { id: bookingId },
        data: { status: "in_progress" },
        include: { passenger: true, driver: true },
    });

    return updatedBooking;
}

async function completeRide(bookingId, { fare }) {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new ApiError(404, "Booking not found");
    if (booking.status !== "in_progress") {
        throw new ApiError(400, `Cannot complete ride with status '${booking.status}'. Only 'in_progress' bookings can be completed.`);
    }
    if (!fare || fare <= 0) throw new ApiError(400, "Fare must be a positive number");

    const commissionAmount = Math.round(fare * COMMISSION_RATE * 100) / 100;
    const driverEarnings = fare - commissionAmount;

    const result = await prisma.$transaction(async (tx) => {
        const updatedBooking = await tx.booking.update({
            where: { id: bookingId },
            data: {
                status: "completed",
                fare,
                commission_amount: commissionAmount,
            },
        });

        await tx.commission.create({
            data: {
                booking_id: bookingId,
                amount: commissionAmount,
                status: "pending",
            },
        });

        const driver = await tx.driver.findUnique({ where: { id: booking.driver_id } });
        await tx.user.update({
            where: { id: driver.user_id },
            data: { wallet_balance: { increment: driverEarnings } },
        });

        await tx.transaction.create({
            data: {
                user_id: driver.user_id,
                type: "credit",
                amount: driverEarnings,
                reference_id: bookingId,
            },
        });

        await tx.driver.update({
            where: { id: booking.driver_id },
            data: { is_available: true },
        });

        return updatedBooking;
    });

    return {
        ...result,
        fare,
        commission_amount: commissionAmount,
        driver_earnings: driverEarnings,
    };
}

async function cancelBooking(bookingId, { reason, cancelled_by }) {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new ApiError(404, "Booking not found");

    const cancellableStatuses = ["searching", "accepted"];
    if (!cancellableStatuses.includes(booking.status)) {
        throw new ApiError(400, `Cannot cancel booking with status '${booking.status}'. Only 'searching' or 'accepted' bookings can be cancelled.`);
    }

    const updates = {
        status: "cancelled",
        cancel_reason: reason || "Cancelled by " + (cancelled_by || "user"),
    };

    if (booking.driver_id) {
        await prisma.driver.update({
            where: { id: booking.driver_id },
            data: { is_available: true },
        });
    }

    const updatedBooking = await prisma.booking.update({
        where: { id: bookingId },
        data: updates,
        include: { passenger: true, driver: true },
    });

    clearAutoCancel(bookingId);

    return updatedBooking;
}

async function getBookingById(bookingId) {
    const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
            passenger: { select: { id: true, name: true, phone: true, wallet_balance: true } },
            driver: {
                include: {
                    user: { select: { id: true, name: true, phone: true } },
                },
            },
            commission: true,
        },
    });

    if (!booking) throw new ApiError(404, "Booking not found");
    return booking;
}

function scheduleAutoCancel(bookingId) {
    const timer = setTimeout(async () => {
        try {
            const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
            if (booking && booking.status === "searching") {
                await prisma.booking.update({
                    where: { id: bookingId },
                    data: {
                        status: "cancelled",
                        cancel_reason: "auto_cancelled_no_driver",
                    },
                });
                console.log(`[Auto-Cancel] Booking ${bookingId} auto-cancelled after ${AUTO_CANCEL_MS / 60000} minutes`);
            }
        } catch (err) {
            console.error(`[Auto-Cancel] Error cancelling booking ${bookingId}:`, err.message);
        } finally {
            autoCancelTimers.delete(bookingId);
        }
    }, AUTO_CANCEL_MS);

    autoCancelTimers.set(bookingId, timer);
}

function clearAutoCancel(bookingId) {
    const timer = autoCancelTimers.get(bookingId);
    if (timer) {
        clearTimeout(timer);
        autoCancelTimers.delete(bookingId);
    }
}

module.exports = {
    requestBooking,
    getAvailableBookings,
    acceptBooking,
    startRide,
    completeRide,
    cancelBooking,
    getBookingById,
};
