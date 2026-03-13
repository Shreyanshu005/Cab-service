const prisma = require("../config/db");
const { haversineDistance } = require("../utils/distance");
const { ApiError } = require("../middleware/errorHandler");

async function getNearbyServices({ lat, lng, type, radius_km = 50 }) {
    if (!lat || !lng) throw new ApiError(400, "lat and lng are required");

    const whereClause = type ? { service_type: type } : {};

    const services = await prisma.nearbyService.findMany({
        where: whereClause,
    });

    const results = services
        .map((service) => ({
            id: service.id,
            name: service.name,
            phone: service.phone,
            service_type: service.service_type,
            distance_km: haversineDistance(lat, lng, service.lat, service.lng),
        }))
        .filter((s) => s.distance_km <= radius_km)
        .sort((a, b) => a.distance_km - b.distance_km);

    return results;
}

module.exports = { getNearbyServices };
