// Prints honest usage numbers for the README ("Used by N people").
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  const [users, realEvents, demoEvents, teams, byAction] = await Promise.all([
    prisma.user.count({ where: { email: { not: process.env.DEMO_EMAIL?.toLowerCase() ?? "" } } }),
    prisma.event.count({ where: { isDemo: false } }),
    prisma.event.count({ where: { isDemo: true } }),
    prisma.team.count(),
    prisma.usageEvent.groupBy({ by: ["action"], _count: { _all: true } }),
  ]);
  const activeUsers = await prisma.event.groupBy({ by: ["ownerId"], where: { isDemo: false } });

  console.table({
    "Users (signed up)": users,
    "Users who added a real event": activeUsers.length,
    "Real events": realEvents,
    "Demo events": demoEvents,
    Teams: teams,
  });
  console.table(Object.fromEntries(byAction.map((a) => [a.action, a._count._all])));
}

main().finally(() => prisma.$disconnect());
