import "dotenv/config";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/password";

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const passwordHash = await hashPassword("Password123!");

  const batches = await prisma.batch.findMany({ orderBy: { yearSemester: "asc" } });
  console.log("Found batches:", batches.map((b) => ({ id: b.id, name: b.name, ys: b.yearSemester })));

  const findBatch = (needle: string) =>
    batches.find(
      (b) =>
        b.yearSemester.toLowerCase().includes(needle.toLowerCase()) ||
        b.name.toLowerCase().includes(needle.toLowerCase())
    );

  const b1 = findBatch("1Y") || findBatch("1st");
  const b2 = findBatch("2Y") || findBatch("2nd");
  const b3 = findBatch("3Y") || findBatch("3rd");
  const b4 = findBatch("4Y") || findBatch("4th");
  const bM = findBatch("MSc") || findBatch("Master");

  // Ensure all 5 CR accounts exist
  const crs = [
    { phone: "01722000001", name: "Md. Rakibul Islam (CR 1Y)", batch: b1, desig: "CR — 1st Year" },
    { phone: "01722000002", name: "Sadia Afrin (CR 2Y)", batch: b2, desig: "CR — 2nd Year" },
    { phone: "01722000003", name: "Nusrat Jahan Mim (CR 3Y)", batch: b3, desig: "CR — 3rd Year" },
    { phone: "01722000004", name: "Mehedi Hasan (CR 4Y)", batch: b4, desig: "CR — 4th Year" },
    { phone: "01722000005", name: "Ariful Islam (CR MSc)", batch: bM, desig: "CR — Master's" },
  ];

  for (const cr of crs) {
    if (!cr.batch) {
      console.warn("Skipping CR (no batch found):", cr.name);
      continue;
    }
    await prisma.user.upsert({
      where: { phone: cr.phone },
      update: {
        role: "CR",
        batchId: cr.batch.id,
        isVerified: true,
      },
      create: {
        phone: cr.phone,
        passwordHash,
        name: cr.name,
        role: "CR",
        designation: cr.desig,
        batchId: cr.batch.id,
        isVerified: true,
      },
    });
    console.log("CR ready:", cr.phone, cr.batch.yearSemester);
  }

  // Ensure all 5 Student accounts exist
  const students = [
    { phone: "01733000001", name: "Imran Hossain (Student 1Y)", batch: b1, roll: "2410876101" },
    { phone: "01733000002", name: "Mim Akter (Student 2Y)", batch: b2, roll: "2310876101" },
    { phone: "01733000003", name: "Tanvir Ahmed (Student 3Y)", batch: b3, roll: "2210876101" },
    { phone: "01733000004", name: "Farhana Akter (Student 4Y)", batch: b4, roll: "2110876101" },
    { phone: "01733000005", name: "Shakib Al Mamun (Student MSc)", batch: bM, roll: "2010876101" },
  ];

  for (const st of students) {
    if (!st.batch) {
      console.warn("Skipping Student (no batch found):", st.name);
      continue;
    }
    await prisma.user.upsert({
      where: { phone: st.phone },
      update: {
        role: "STUDENT",
        batchId: st.batch.id,
        rollNumber: st.roll,
        isVerified: true,
      },
      create: {
        phone: st.phone,
        passwordHash,
        name: st.name,
        role: "STUDENT",
        batchId: st.batch.id,
        rollNumber: st.roll,
        isVerified: true,
      },
    });
    console.log("Student ready:", st.phone, st.batch.yearSemester, st.roll);
  }

  // Ensure 1 sample Guest / External Dept Teacher exists for testing
  await prisma.user.upsert({
    where: { phone: "01711000009" },
    update: {
      role: "TEACHER",
      isExternal: true,
      homeDepartment: "Department of Psychology, RU",
      isVerified: true,
    },
    create: {
      phone: "01711000009",
      passwordHash,
      name: "Dr. Nasrin Sultana (Guest)",
      role: "TEACHER",
      designation: "Guest Professor (Psychology)",
      isExternal: true,
      homeDepartment: "Department of Psychology, RU",
      isVerified: true,
    },
  });
  console.log("Guest Teacher ready: 01711000009");

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
