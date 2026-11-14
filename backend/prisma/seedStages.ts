
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const DEFAULT_STAGES = [
  "Planned",
  "Applied",
  "Online Assessment",
  "Interview",
  "First Interview",
  "Second Interview",
  "HR Interview",
  "Offer",
  "Rejected",
];

async function main() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is missing.");
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    for (const name of DEFAULT_STAGES) {
      const existing = await prisma.stageDefinition.findFirst({
        where: { jobId: null, name },
      });

      if (!existing) {
        await prisma.stageDefinition.create({
          data: { name, jobId: null },
        });
      }
    }

    console.log("Default recruitment stages are ready.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
