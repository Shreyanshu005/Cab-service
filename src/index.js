require("dotenv").config();

const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const { errorHandler } = require("./middleware/errorHandler");
const { setupSocketHandlers } = require("./socket/locationHandler");
const { startCommissionCron } = require("./cron/releaseCommissions");

const bookingRoutes = require("./routes/booking.routes");
const walletRoutes = require("./routes/wallet.routes");
const nearbyServicesRoutes = require("./routes/nearbyServices.routes");

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
    res.json({
        message: "🚕 Quick Cab API Server",
        version: "1.0.0",
        endpoints: {
            bookings: "/bookings",
            wallet: "/wallet",
            nearby_services: "/nearby-services",
        },
        socket_events: {
            "driver:update-location": "Driver emits: { driver_id, lat, lng }",
            "driver:location-updated": "Server broadcasts: { driver_id, lat, lng, timestamp }",
            "booking:join": "Client emits: { booking_id }",
            "booking:leave": "Client emits: { booking_id }",
        },
    });
});

app.use("/bookings", bookingRoutes);
app.use("/wallet", walletRoutes);
app.use("/nearby-services", nearbyServicesRoutes);

app.use(errorHandler);

const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
    },
});

setupSocketHandlers(io);

startCommissionCron();

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`\n🚕 Quick Cab API Server running on port ${PORT}`);
    console.log(`   REST API:   http://localhost:${PORT}`);
    console.log(`   Socket.IO:  ws://localhost:${PORT}`);
    console.log(`   Health:     http://localhost:${PORT}/\n`);
});

module.exports = { app, server, io };
