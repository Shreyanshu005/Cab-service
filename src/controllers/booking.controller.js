const bookingService = require("../services/booking.service");

async function requestBooking(req, res, next) {
    try {
        const { passenger_id, pickup, dropoff } = req.body;
        if (!passenger_id || !pickup || !dropoff) {
            return res.status(400).json({
                success: false,
                error: "passenger_id, pickup, and dropoff are required",
            });
        }
        const booking = await bookingService.requestBooking({ passenger_id, pickup, dropoff });
        res.status(201).json({ success: true, data: booking });
    } catch (err) {
        next(err);
    }
}

async function getAvailableBookings(req, res, next) {
    try {
        const { lat, lng, radius_km } = req.query;
        const bookings = await bookingService.getAvailableBookings({
            lat: lat ? parseFloat(lat) : undefined,
            lng: lng ? parseFloat(lng) : undefined,
            radius_km: radius_km ? parseFloat(radius_km) : undefined,
        });
        res.json({ success: true, data: bookings, count: bookings.length });
    } catch (err) {
        next(err);
    }
}

async function acceptBooking(req, res, next) {
    try {
        const { id } = req.params;
        const { driver_id } = req.body;
        if (!driver_id) {
            return res.status(400).json({ success: false, error: "driver_id is required" });
        }
        const booking = await bookingService.acceptBooking(id, driver_id);
        res.json({ success: true, data: booking });
    } catch (err) {
        next(err);
    }
}

async function startRide(req, res, next) {
    try {
        const { id } = req.params;
        const booking = await bookingService.startRide(id);
        res.json({ success: true, data: booking });
    } catch (err) {
        next(err);
    }
}

async function completeRide(req, res, next) {
    try {
        const { id } = req.params;
        const { fare } = req.body;
        if (!fare) {
            return res.status(400).json({ success: false, error: "fare is required" });
        }
        const booking = await bookingService.completeRide(id, { fare: parseFloat(fare) });
        res.json({ success: true, data: booking });
    } catch (err) {
        next(err);
    }
}

async function cancelBooking(req, res, next) {
    try {
        const { id } = req.params;
        const { reason, cancelled_by } = req.body;
        const booking = await bookingService.cancelBooking(id, { reason, cancelled_by });
        res.json({ success: true, data: booking });
    } catch (err) {
        next(err);
    }
}

async function getBookingById(req, res, next) {
    try {
        const { id } = req.params;
        const booking = await bookingService.getBookingById(id);
        res.json({ success: true, data: booking });
    } catch (err) {
        next(err);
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
