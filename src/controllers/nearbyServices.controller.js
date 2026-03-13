const nearbyServicesService = require("../services/nearbyServices.service");

async function getNearbyServices(req, res, next) {
    try {
        const { lat, lng, type, radius_km } = req.query;
        if (!lat || !lng) {
            return res.status(400).json({
                success: false,
                error: "lat and lng query parameters are required",
            });
        }
        const services = await nearbyServicesService.getNearbyServices({
            lat: parseFloat(lat),
            lng: parseFloat(lng),
            type,
            radius_km: radius_km ? parseFloat(radius_km) : undefined,
        });
        res.json({ success: true, data: services, count: services.length });
    } catch (err) {
        next(err);
    }
}

module.exports = { getNearbyServices };
