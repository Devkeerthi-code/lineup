// Seeds clearly labelled DEMO events (isDemo = true, "Demo" in every name).
//
//   npm run db:seed                      -> demo@lineup.local / password "lineup-demo" (local only)
//   npm run db:seed -- you@college.edu   -> adds demo events to that account
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { demoEvents } from "../src/lib/demo-events";
import { nameKey } from "../src/lib/events/duplicates";
import { hashPassword } from "../src/lib/password";

const DEMO_EMAIL = "demo@lineup.local";
const DEMO_PASSWORD = "lineup-demo";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  const email = (process.argv[2] ?? DEMO_EMAIL).trim().toLowerCase();
  const isDemoAccount = email === DEMO_EMAIL;
  if (isDemoAccount && process.env.NODE_ENV === "production") {
    throw new Error("Refusing to create the shared demo login in production. Pass your own email instead.");
  }

  const user = await prisma.user.upsert({
    where: { email },
    create: { email, name: isDemoAccount ? "Demo Student" : null, passwordHash: isDemoAccount ? await hashPassword(DEMO_PASSWORD) : null },
    update: {},
  });

  const removed = await prisma.event.deleteMany({ where: { ownerId: user.id, isDemo: true } });
  for (const { status, data } of demoEvents()) {
    const { deadlines, ...columns } = data;
    await prisma.event.create({
      data: { ...columns, nameKey: nameKey(data.name), status, isDemo: true, ownerId: user.id, deadlines: { create: deadlines } },
    });
  }

  console.log(`Seeded ${demoEvents().length} DEMO events for ${email} (replaced ${removed.count}).`);
  if (isDemoAccount) console.log(`Sign in with ${DEMO_EMAIL} / ${DEMO_PASSWORD} using the Password tab.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
