const prisma = require("../config/db");

function setupSocketHandlers(io) {
    io.on("connection", (socket) => {
        console.log(`Client connected: ${socket.id}`);

        socket.on("driver:update-location", async (data) => {
            try {
                const { driver_id, lat, lng } = data;

                if (!driver_id || lat === undefined || lng === undefined) {
                    socket.emit("error", { message: "driver_id, lat, and lng are required" });
                    return;
                }

                await prisma.driver.update({
                    where: { id: driver_id },
                    data: {
                        current_lat: parseFloat(lat),
                        current_lng: parseFloat(lng),
                    },
                });

                const activeBookings = await prisma.booking.findMany({
                    where: {
                        driver_id,
                        status: { in: ["accepted", "in_progress"] },
                    },
                    select: { id: true },
                });

                const locationPayload = {
                    driver_id,
                    lat: parseFloat(lat),
                    lng: parseFloat(lng),
                    timestamp: new Date().toISOString(),
                };

                activeBookings.forEach((booking) => {
                    io.to(`booking:${booking.id}`).emit("driver:location-updated", locationPayload);
                });

            } catch (err) {
                console.error("Location update error:", err.message);
                socket.emit("error", { message: "Failed to update location" });
            }
        });

        socket.on("booking:join", (data) => {
            const { booking_id } = data;
            if (!booking_id) {
                socket.emit("error", { message: "booking_id is required" });
                return;
            }

            const room = `booking:${booking_id}`;
            socket.join(room);
            console.log(`${socket.id} joined room ${room}`);
            socket.emit("booking:joined", { booking_id, room });
        });

        socket.on("booking:leave", (data) => {
            const { booking_id } = data;
            if (!booking_id) {
                socket.emit("error", { message: "booking_id is required" });
                return;
            }

            const room = `booking:${booking_id}`;
            socket.leave(room);
            console.log(`${socket.id} left room ${room}`);
            socket.emit("booking:left", { booking_id });
        });

        socket.on("disconnect", () => {
            console.log(`Client disconnected: ${socket.id}`);
        });
    });

    console.log("Location handler initialized");
}

module.exports = { setupSocketHandlers };
