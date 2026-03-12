const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Clean existing data
  await prisma.order.deleteMany();
  await prisma.dailySales.deleteMany();
  await prisma.tenantMember.deleteMany();
  await prisma.tenant.deleteMany();
  await prisma.user.deleteMany();

  const hashedAdmin = await bcrypt.hash("admin123", 10);
  const hashedPassword = await bcrypt.hash("password123", 10);

  // Create admin user
  const admin = await prisma.user.create({
    data: {
      email: "admin@restaurant-saas.com",
      name: "Ann (Admin)",
      password: hashedAdmin,
      isAdmin: true,
    },
  });
  console.log("Created admin:", admin.email);

  // Create tenants
  const bobs = await prisma.tenant.create({
    data: {
      name: "Bob's Burgers",
      slug: "bobs-burgers",
      ownerEmail: "bob@burgers.com",
      plan: "pro",
    },
  });

  const taco = await prisma.tenant.create({
    data: {
      name: "Taco Palace",
      slug: "taco-palace",
      ownerEmail: "maria@tacopalace.com",
      plan: "free",
    },
  });

  const sushi = await prisma.tenant.create({
    data: {
      name: "Sushi Express",
      slug: "sushi-express",
      ownerEmail: "kenji@sushiexpress.com",
      plan: "pro",
    },
  });
  console.log("Created 3 tenants");

  // Create users for Bob's Burgers
  const bob = await prisma.user.create({
    data: { email: "bob@burgers.com", name: "Bob Belcher", password: hashedPassword },
  });
  const linda = await prisma.user.create({
    data: { email: "linda@burgers.com", name: "Linda Belcher", password: hashedPassword },
  });
  const tina = await prisma.user.create({
    data: { email: "tina@burgers.com", name: "Tina Belcher", password: hashedPassword },
  });
  const gene = await prisma.user.create({
    data: { email: "gene@burgers.com", name: "Gene Belcher", password: hashedPassword },
  });

  // Create users for Taco Palace
  const maria = await prisma.user.create({
    data: { email: "maria@tacopalace.com", name: "Maria Garcia", password: hashedPassword },
  });
  const carlos = await prisma.user.create({
    data: { email: "carlos@tacopalace.com", name: "Carlos Ramirez", password: hashedPassword },
  });

  // Create users for Sushi Express
  const kenji = await prisma.user.create({
    data: { email: "kenji@sushiexpress.com", name: "Kenji Tanaka", password: hashedPassword },
  });
  const yuki = await prisma.user.create({
    data: { email: "yuki@sushiexpress.com", name: "Yuki Sato", password: hashedPassword },
  });
  console.log("Created 8 restaurant users");

  // Assign memberships
  await prisma.tenantMember.createMany({
    data: [
      { tenantId: bobs.id, userId: bob.id, role: "owner" },
      { tenantId: bobs.id, userId: linda.id, role: "manager" },
      { tenantId: bobs.id, userId: tina.id, role: "staff" },
      { tenantId: bobs.id, userId: gene.id, role: "staff" },
      { tenantId: taco.id, userId: maria.id, role: "owner" },
      { tenantId: taco.id, userId: carlos.id, role: "manager" },
      { tenantId: sushi.id, userId: kenji.id, role: "owner" },
      { tenantId: sushi.id, userId: yuki.id, role: "manager" },
    ],
  });
  console.log("Assigned memberships");

  // Create sample orders for Bob's Burgers
  const burgersMenu = [
    { name: "Classic Burger", price: 8.99 },
    { name: "Cheese Burger", price: 9.99 },
    { name: "Bacon Burger", price: 11.99 },
    { name: "Veggie Burger", price: 9.49 },
    { name: "Fries", price: 3.99 },
    { name: "Onion Rings", price: 4.99 },
    { name: "Milkshake", price: 5.99 },
    { name: "Soda", price: 1.99 },
  ];

  const statuses = ["new", "confirmed", "preparing", "ready", "completed", "completed", "completed"];

  // Generate orders for the past 7 days
  for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    date.setHours(10, 0, 0, 0);

    const numOrders = Math.floor(Math.random() * 8) + 5; // 5-12 orders per day
    for (let i = 0; i < numOrders; i++) {
      const numItems = Math.floor(Math.random() * 3) + 1;
      const items = [];
      for (let j = 0; j < numItems; j++) {
        const menuItem = burgersMenu[Math.floor(Math.random() * burgersMenu.length)];
        items.push({ ...menuItem, qty: Math.floor(Math.random() * 2) + 1 });
      }
      const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
      const tax = Math.round(subtotal * 0.1 * 100) / 100;
      const total = Math.round((subtotal + tax) * 100) / 100;
      const orderDate = new Date(date);
      orderDate.setHours(10 + Math.floor(Math.random() * 10), Math.floor(Math.random() * 60));

      const status = daysAgo === 0 ? statuses[Math.floor(Math.random() * statuses.length)] : "completed";
      const staffList = [tina.id, gene.id];
      const assignedTo = staffList[Math.floor(Math.random() * staffList.length)];
      const customers = ["Alice", "Charlie", "Dave", "Eve", "Frank", "Grace", "Henry", null];
      const customerName = customers[Math.floor(Math.random() * customers.length)];

      await prisma.order.create({
        data: {
          tenantId: bobs.id,
          status,
          customerName,
          items,
          subtotal,
          tax,
          total,
          assignedTo,
          createdAt: orderDate,
          updatedAt: orderDate,
        },
      });
    }
  }
  console.log("Created orders for Bob's Burgers");

  // Create some orders for Taco Palace
  const tacoMenu = [
    { name: "Beef Taco", price: 3.49 },
    { name: "Chicken Burrito", price: 8.99 },
    { name: "Quesadilla", price: 7.49 },
    { name: "Nachos", price: 6.99 },
    { name: "Churros", price: 4.99 },
  ];

  for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    const numOrders = Math.floor(Math.random() * 5) + 2;
    for (let i = 0; i < numOrders; i++) {
      const items = [tacoMenu[Math.floor(Math.random() * tacoMenu.length)]].map((m) => ({
        ...m,
        qty: Math.floor(Math.random() * 3) + 1,
      }));
      const subtotal = items.reduce((s, item) => s + item.price * item.qty, 0);
      const tax = Math.round(subtotal * 0.1 * 100) / 100;
      const total = Math.round((subtotal + tax) * 100) / 100;
      const orderDate = new Date(date);
      orderDate.setHours(11 + Math.floor(Math.random() * 8), Math.floor(Math.random() * 60));

      await prisma.order.create({
        data: {
          tenantId: taco.id,
          status: daysAgo === 0 ? statuses[Math.floor(Math.random() * statuses.length)] : "completed",
          customerName: ["Juan", "Sofia", "Miguel", null][Math.floor(Math.random() * 4)],
          items,
          subtotal,
          tax,
          total,
          assignedTo: carlos.id,
          createdAt: orderDate,
          updatedAt: orderDate,
        },
      });
    }
  }
  console.log("Created orders for Taco Palace");

  // Create some orders for Sushi Express
  const sushiMenu = [
    { name: "California Roll", price: 12.99 },
    { name: "Salmon Sashimi", price: 15.99 },
    { name: "Dragon Roll", price: 14.99 },
    { name: "Miso Soup", price: 3.99 },
    { name: "Edamame", price: 4.99 },
    { name: "Ramen", price: 13.99 },
  ];

  for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    const numOrders = Math.floor(Math.random() * 10) + 5;
    for (let i = 0; i < numOrders; i++) {
      const numItems = Math.floor(Math.random() * 3) + 1;
      const items = [];
      for (let j = 0; j < numItems; j++) {
        items.push({
          ...sushiMenu[Math.floor(Math.random() * sushiMenu.length)],
          qty: Math.floor(Math.random() * 2) + 1,
        });
      }
      const subtotal = items.reduce((s, item) => s + item.price * item.qty, 0);
      const tax = Math.round(subtotal * 0.1 * 100) / 100;
      const total = Math.round((subtotal + tax) * 100) / 100;
      const orderDate = new Date(date);
      orderDate.setHours(11 + Math.floor(Math.random() * 10), Math.floor(Math.random() * 60));

      await prisma.order.create({
        data: {
          tenantId: sushi.id,
          status: daysAgo === 0 ? statuses[Math.floor(Math.random() * statuses.length)] : "completed",
          customerName: ["Akira", "Hana", "Takeshi", "Yuri", null][Math.floor(Math.random() * 5)],
          items,
          subtotal,
          tax,
          total,
          assignedTo: yuki.id,
          createdAt: orderDate,
          updatedAt: orderDate,
        },
      });
    }
  }
  console.log("Created orders for Sushi Express");

  console.log("\n✅ Seeding complete!");
  console.log("\nLogin credentials:");
  console.log("  Admin: admin@restaurant-saas.com / admin123");
  console.log("  Bob (Owner): bob@burgers.com / password123");
  console.log("  Linda (Manager): linda@burgers.com / password123");
  console.log("  Tina (Staff): tina@burgers.com / password123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
