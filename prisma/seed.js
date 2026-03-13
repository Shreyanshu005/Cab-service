require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");

// Use PrismaPg adapter with connection config object
const connectionString = process.env.DIRECT_DATABASE_URL;
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
    console.log("🌱 Seeding Quick Cab database...\n");

    // ─── Seed Users ─────────────────────────────────────────
    const passenger1 = await prisma.user.upsert({
        where: { phone: "9876543210" },
        update: {},
        create: {
            name: "Rahul Sharma",
            phone: "9876543210",
            role: "passenger",
            wallet_balance: 500,
        },
    });

    const passenger2 = await prisma.user.upsert({
        where: { phone: "9876543211" },
        update: {},
        create: {
            name: "Priya Patel",
            phone: "9876543211",
            role: "passenger",
            wallet_balance: 1000,
        },
    });

    const driverUser1 = await prisma.user.upsert({
        where: { phone: "9876543212" },
        update: {},
        create: {
            name: "Amit Kumar",
            phone: "9876543212",
            role: "driver",
            wallet_balance: 2000,
        },
    });

    const driverUser2 = await prisma.user.upsert({
        where: { phone: "9876543213" },
        update: {},
        create: {
            name: "Suresh Yadav",
            phone: "9876543213",
            role: "driver",
            wallet_balance: 1500,
        },
    });

    const adminUser = await prisma.user.upsert({
        where: { phone: "9876543214" },
        update: {},
        create: {
            name: "Admin User",
            phone: "9876543214",
            role: "admin",
            wallet_balance: 0,
        },
    });

    console.log("✅ Users seeded");

    // ─── Seed Drivers ───────────────────────────────────────
    const driver1 = await prisma.driver.upsert({
        where: { user_id: driverUser1.id },
        update: {},
        create: {
            user_id: driverUser1.id,
            vehicle_number: "DL01AB1234",
            is_available: true,
            current_lat: 28.6139,
            current_lng: 77.209,
            subscription_type: "premium",
        },
    });

    const driver2 = await prisma.driver.upsert({
        where: { user_id: driverUser2.id },
        update: {},
        create: {
            user_id: driverUser2.id,
            vehicle_number: "DL02CD5678",
            is_available: true,
            current_lat: 28.6129,
            current_lng: 77.2295,
            subscription_type: "basic",
        },
    });

    console.log("✅ Drivers seeded");

    // ─── Seed Subscriptions ─────────────────────────────────
    await prisma.subscription.createMany({
        data: [
            {
                driver_id: driver1.id,
                plan_type: "premium",
                start_date: new Date(),
                end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                is_active: true,
            },
            {
                driver_id: driver2.id,
                plan_type: "basic",
                start_date: new Date(),
                end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                is_active: true,
            },
        ],
        skipDuplicates: true,
    });

    console.log("✅ Subscriptions seeded");

    // ─── Seed Nearby Services (5 dummy providers) ──────────
    await prisma.nearbyService.createMany({
        data: [
            {
                name: "Quick Fix Puncture Shop",
                phone: "9811001001",
                lat: 28.6145,
                lng: 77.2085,
                service_type: "puncture",
            },
            {
                name: "Sharma Auto Mechanic",
                phone: "9811001002",
                lat: 28.6155,
                lng: 77.211,
                service_type: "mechanic",
            },
            {
                name: "Delhi Towing Services",
                phone: "9811001003",
                lat: 28.618,
                lng: 77.215,
                service_type: "towing",
            },
            {
                name: "Bharat Fuel Station",
                phone: "9811001004",
                lat: 28.61,
                lng: 77.205,
                service_type: "fuel",
            },
            {
                name: "Sparkle Car Wash",
                phone: "9811001005",
                lat: 28.62,
                lng: 77.22,
                service_type: "car_wash",
            },
        ],
        skipDuplicates: true,
    });

    console.log("✅ Nearby services seeded (5 providers)");

    // ─── Print Summary ──────────────────────────────────────
    console.log("\n📊 Seed Summary:");
    console.log(`   Passengers: ${passenger1.name}, ${passenger2.name}`);
    console.log(`   Drivers:    ${driverUser1.name} (${driver1.vehicle_number}), ${driverUser2.name} (${driver2.vehicle_number})`);
    console.log(`   Admin:      ${adminUser.name}`);
    console.log(`   Services:   5 nearby service providers\n`);

    // Print IDs for Postman testing
    console.log("🔑 IDs for API Testing:");
    console.log(`   Passenger 1 ID: ${passenger1.id}`);
    console.log(`   Passenger 2 ID: ${passenger2.id}`);
    console.log(`   Driver 1 ID:    ${driver1.id}`);
    console.log(`   Driver 2 ID:    ${driver2.id}`);
    console.log(`   Admin ID:       ${adminUser.id}\n`);
}

main()
    .catch((e) => {
        console.error("❌ Seed failed:", e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
