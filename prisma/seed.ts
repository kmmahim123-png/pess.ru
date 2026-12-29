import "dotenv/config";
import { PrismaClient, DayOfWeek } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import fs from "fs/promises";
import path from "path";
import { jsPDF } from "jspdf";
import JSZip from "jszip";

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DIRECT_URL or DATABASE_URL is required to run seed.ts");
}

const pgPool = new Pool({
  connectionString,
  ssl:
    connectionString.includes("supabase.co") ||
    connectionString.includes("supabase.com")
      ? { rejectUnauthorized: false }
      : undefined,
});

const adapter = new PrismaPg(pgPool);
const prisma = new PrismaClient({ adapter });

async function createSampleSlideFiles() {
  const dir = path.join(process.cwd(), "storage", "materials");
  await fs.mkdir(dir, { recursive: true });

  const samples = [
    {
      slug: "pess-3101-lec1-sports-nutrition",
      course: "3101: SN",
      title: "Lecture 01 — Macronutrients & Hydration for Endurance Athletes",
      bullets: [
        "Energy expenditure and carbohydrate loading before competition",
        "Protein timing & muscle glycogen resynthesis windows",
        "Electrolyte balance & fluid replacement protocols in humid climates",
        "Practical diet plan design for Rajshahi University athletes",
      ],
    },
    {
      slug: "pess-1203-lec1-human-anatomy",
      course: "1203: HAP",
      title: "Lecture 01 — Musculoskeletal System & Cardiovascular Physiology",
      bullets: [
        "Structure and classification of synovial joints in human movement",
        "Skeletal muscle fiber types (Type I, IIa, IIx) and recruitment",
        "Cardiac output, stroke volume, and arterial blood pressure regulation",
        "Applied anatomical planes and axes in sports technique",
      ],
    },
    {
      slug: "pess-502-lec1-advanced-exercise-physiology",
      course: "502: AEP",
      title: "Lecture 01 — VO2 Max Kinetics & Lactate Threshold Analysis",
      bullets: [
        "Aerobic vs Anaerobic ATP resynthesis pathways in elite athletes",
        "Fick Equation: VO2 = Cardiac Output (Q) x (a-v)O2 difference",
        "Lactate Threshold (LT) & Onset of Blood Lactate Accumulation (OBLA)",
        "Laboratory protocol on Treadmill & Cycle Ergometer at RU PESS Lab",
      ],
    },
    {
      slug: "pess-3101-prev-2024-25-ergogenics",
      course: "3101: SN (Archive 2024-25)",
      title: "Ergogenic Aids, Supplements & WADA Anti-Doping Rules (2024-25 Archive)",
      bullets: [
        "Evidence-based ergogenic aids: Creatine, Caffeine, Beta-Alanine",
        "WADA Prohibited List categories & Therapeutic Use Exemptions (TUE)",
        "Risks of contaminated sports supplements for collegiate athletes",
        "Reusable reference deck from previous academic session 2024-25",
      ],
    },
  ];

  for (const s of samples) {
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const w = doc.internal.pageSize.getWidth();
    doc.setFillColor(11, 34, 57);
    doc.rect(0, 0, w, 22, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(
      "UNIVERSITY OF RAJSHAHI — Dept. of Physical Education & Sports Science",
      14,
      10
    );
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`${s.course}  |  DeptSync RU Official Slide Handout`, 14, 17);

    doc.setTextColor(11, 34, 57);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(19);
    doc.text(s.title, 16, 38);

    doc.setDrawColor(19, 122, 85);
    doc.line(16, 43, w - 16, 43);

    doc.setTextColor(35, 45, 55);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(13);
    let y = 56;
    for (const b of s.bullets) {
      doc.text(`•  ${b}`, 18, y);
      y += 11;
    }

    const pdfBytes = Buffer.from(doc.output("arraybuffer"));
    const pdfPath = path.join(dir, `${s.slug}.pdf`);
    await fs.writeFile(pdfPath, pdfBytes);
    await prisma.materialBlob.upsert({
      where: { filename: `${s.slug}.pdf` },
      update: {
        mimeType: "application/pdf",
        base64Data: pdfBytes.toString("base64"),
        sizeBytes: pdfBytes.length,
      },
      create: {
        filename: `${s.slug}.pdf`,
        mimeType: "application/pdf",
        base64Data: pdfBytes.toString("base64"),
        sizeBytes: pdfBytes.length,
      },
    });

    const zip = new JSZip();
    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree>
    <p:sp><p:txBody>
      <a:p><a:r><a:t>${s.title}</a:t></a:r></a:p>
      ${s.bullets.map((b) => `<a:p><a:r><a:t>${b}</a:t></a:r></a:p>`).join("")}
    </p:txBody></p:sp>
  </p:spTree></p:cSld>
</p:sld>`;
    zip.file("ppt/slides/slide1.xml", slideXml);
    const pptxBuffer = await zip.generateAsync({ type: "nodebuffer" });
    await fs.writeFile(path.join(dir, `${s.slug}.pptx`), pptxBuffer);
    await prisma.materialBlob.upsert({
      where: { filename: `${s.slug}.pptx` },
      update: {
        mimeType:
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        base64Data: pptxBuffer.toString("base64"),
        sizeBytes: pptxBuffer.length,
      },
      create: {
        filename: `${s.slug}.pptx`,
        mimeType:
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        base64Data: pptxBuffer.toString("base64"),
        sizeBytes: pptxBuffer.length,
      },
    });
  }
}

const FIRST_NAMES = [
  "Md. Rakibul", "Nusrat Jahan", "Md. Mahmudul", "Sadia Afrin", "Tanvir Ahmed",
  "Farhana Akter", "Mehedi Hasan", "Jannatul Ferdous", "Ariful Islam", "Sumaiya Khatun",
  "Shakil Hossain", "Tasnim Tabassum", "Sabbir Rahman", "Mst. Roksana", "Nayeem Uddin",
  "Habibur Rahman", "Tanjila Sultana", "Ashraful Alam", "Sanjida Parvin", "Zahidul Islam",
];

const LAST_NAMES = [
  "Islam", "Mim", "Hasan", "Sultana", "Hossain",
  "Parvin", "Nobel", "Khatun", "Rahman", "Akter",
  "Shanto", "Nishi", "Uzzaman", "Begum", "Sarker",
  "Mondol", "Yasmin", "Kabir", "Jerin", "Siddique",
];

function getStudentName(idx: number, batchIdx: number): string {
  const fn = FIRST_NAMES[(idx + batchIdx * 3) % FIRST_NAMES.length];
  const ln = LAST_NAMES[(idx * 2 + batchIdx) % LAST_NAMES.length];
  if (fn.includes(ln)) return fn;
  return `${fn} ${ln}`;
}

async function main() {
  console.log(
    "🌱 Seeding Official RU PESS B.Sc. (Hons) & M.Sc. Class Routine (Effective 20 Dec 2026)..."
  );

  await createSampleSlideFiles();

  // Clear existing records in safe FK order
  await prisma.notificationLog.deleteMany();
  await prisma.roomIssue.deleteMany();
  await prisma.message.deleteMany();
  await prisma.assessmentMark.deleteMany();
  await prisma.assessment.deleteMany();
  await prisma.attendanceRecord.deleteMany();
  await prisma.attendanceSession.deleteMany();
  await prisma.student.deleteMany();
  await prisma.studyMaterial.deleteMany();
  await prisma.scheduleChange.deleteMany();
  await prisma.routineSlot.deleteMany();
  await prisma.facultyDuty.deleteMany();
  await prisma.thesisStudent.deleteMany();
  await prisma.course.deleteMany();
  await prisma.room.deleteMany();
  await prisma.pushSubscription.deleteMany();
  await prisma.otpVerification.deleteMany();
  await prisma.user.deleteMany();
  await prisma.batch.deleteMany();

  const passwordHash = await bcrypt.hash("Password123!", 10);

  // 1. Official 5 Batches from RU PESS Routine (1Y2S, 2Y1S, 3Y1S, 4Y1S, MSc)
  const batch1Y2S = await prisma.batch.create({
    data: {
      name: "1Y2S (1st Year 2nd Sem)",
      session: "2024-25",
      yearSemester: "1Y2S",
    },
  });
  const batch2Y1S = await prisma.batch.create({
    data: {
      name: "2Y1S (2nd Year 1st Sem)",
      session: "2023-24",
      yearSemester: "2Y1S",
    },
  });
  const batch3Y1S = await prisma.batch.create({
    data: {
      name: "3Y1S (3rd Year 1st Sem)",
      session: "2022-23",
      yearSemester: "3Y1S",
    },
  });
  const batch4Y1S = await prisma.batch.create({
    data: {
      name: "4Y1S (4th Year 1st Sem)",
      session: "2021-22",
      yearSemester: "4Y1S",
    },
  });
  const batchMSc = await prisma.batch.create({
    data: {
      name: "MSc (Master's)",
      session: "2024-25",
      yearSemester: "MSc",
    },
  });

  const batchMap = {
    "1Y2S": batch1Y2S,
    "2Y1S": batch2Y1S,
    "3Y1S": batch3Y1S,
    "4Y1S": batch4Y1S,
    MSc: batchMSc,
  };

  // 2. Official Faculty Accounts (Departmental + Part-Time + Physical Instructor + TBA Pool)
  const facultySpecs = [
    // Chairman / Admin
    { code: "MR", phone: "01700000000", name: "Dr. Md. Matiar Rahman (MR)", role: "ADMIN" as const, designation: "Chairman & Departmental Teacher (MR)" },
    // Departmental Teachers
    { code: "RKR", phone: "01711000001", name: "Mrs. Rajoana Karim Rimi (RKR)", role: "TEACHER" as const, designation: "Departmental Teacher (RKR)" },
    { code: "JH", phone: "01711000002", name: "Mr. G M Jakir Hossain (JH)", role: "TEACHER" as const, designation: "Departmental Teacher (JH)" },
    { code: "HBH", phone: "01711000003", name: "Mr. Haydar Bin Habib (HBH)", role: "TEACHER" as const, designation: "Departmental Teacher (HBH)" },
    { code: "MAR", phone: "01711000004", name: "Mrs. Mahpara Akther Rifat (MAR)", role: "TEACHER" as const, designation: "Departmental Teacher (MAR)" },
    { code: "RI", phone: "01711000005", name: "Mr. Md. Raihan Islam (RI)", role: "TEACHER" as const, designation: "Departmental Teacher (RI)" },
    { code: "MAA", phone: "01711000006", name: "Mr. Md. Al Azim (MAA)", role: "TEACHER" as const, designation: "Departmental Teacher (MAA)" },
    { code: "FRO", phone: "01711000007", name: "Mrs. Farzana Rahman Omi (FRO)", role: "TEACHER" as const, designation: "Departmental Teacher (FRO)" },
    // Part-time Teachers & Physical Instructors appearing in Routine
    { code: "ARS", phone: "01712000001", name: "Prof. Dr. Abdur Razzak Sarkar (ARS)", role: "TEACHER" as const, designation: "Part-time Teacher (ARS)" },
    { code: "KMH", phone: "01712000002", name: "Khandker Mahmudul Hasan (KMH)", role: "TEACHER" as const, designation: "Part-time Teacher (KMH)" },
    { code: "MSR", phone: "01712000003", name: "Mr. Md. Saifur Rahman (MSR)", role: "TEACHER" as const, designation: "Part-time Teacher (MSR)" },
    { code: "NIM", phone: "01712000004", name: "Prof. M Nazrul Islam Mondal (NIM)", role: "TEACHER" as const, designation: "Part-time Teacher (NIM)" },
    { code: "RK2", phone: "01712000005", name: "Prof. M Rezaul Karim-2 (RK2)", role: "TEACHER" as const, designation: "Part-time Teacher (RK2)" },
    { code: "MMU", phone: "01712000006", name: "Mr. Md. Mahfuz Uddin (MMU)", role: "TEACHER" as const, designation: "Part-time Teacher (MMU)" },
    { code: "RL", phone: "01712000007", name: "Mrs. Runa Lila (RL)", role: "TEACHER" as const, designation: "Physical Instructor (RL)" },
    { code: "TBA", phone: "01712000008", name: "Dept. Pool / Physical Instructor (TBA)", role: "TEACHER" as const, designation: "TBA / Departmental Pool" },
  ];

  const teacherMap: Record<string, Awaited<ReturnType<typeof prisma.user.create>>> = {};
  for (const f of facultySpecs) {
    teacherMap[f.code] = await prisma.user.create({
      data: {
        phone: f.phone,
        passwordHash,
        name: f.name,
        role: f.role,
        designation: f.designation,
        department: "Physical Education and Sports Science",
        reminderMinutes: 20,
        isVerified: true,
      },
    });
  }

  // 3. Batch CR Accounts (5 CRs — 1 per active batch)
  const cr1 = await prisma.user.create({
    data: {
      phone: "01722000001",
      passwordHash,
      name: "Md. Rakibul Islam",
      role: "CR",
      designation: "Class Representative (1Y2S · Roll: 2410876101)",
      batchId: batch1Y2S.id,
      isVerified: true,
    },
  });
  const cr2 = await prisma.user.create({
    data: {
      phone: "01722000002",
      passwordHash,
      name: "Sadia Afrin Sultana",
      role: "CR",
      designation: "Class Representative (2Y1S · Roll: 2310876101)",
      batchId: batch2Y1S.id,
      isVerified: true,
    },
  });
  const cr3 = await prisma.user.create({
    data: {
      phone: "01722000003",
      passwordHash,
      name: "Nusrat Jahan Mim",
      role: "CR",
      designation: "Class Representative (3Y1S · Roll: 2210876101)",
      batchId: batch3Y1S.id,
      isVerified: true,
    },
  });
  const cr4 = await prisma.user.create({
    data: {
      phone: "01722000004",
      passwordHash,
      name: "Tanvir Ahmed Hossain",
      role: "CR",
      designation: "Class Representative (4Y1S · Roll: 2110876101)",
      batchId: batch4Y1S.id,
      isVerified: true,
    },
  });
  const crMS = await prisma.user.create({
    data: {
      phone: "01722000005",
      passwordHash,
      name: "Md. Mahmudul Hasan",
      role: "CR",
      designation: "Class Representative (MSc · Roll: 2010876101)",
      batchId: batchMSc.id,
      isVerified: true,
    },
  });

  // 4. Official RU PESS Rooms & Venues from the Routine PDF
  const roomSpecs = [
    { key: "303", roomNumber: "Room 303", building: "Academic Building (PESS 3rd Floor)", capacity: 60, hasProjector: true, isLab: false },
    { key: "304", roomNumber: "Room 304", building: "Academic Building (PESS 3rd Floor)", capacity: 55, hasProjector: true, isLab: false },
    { key: "406", roomNumber: "Room 406", building: "Academic Building (PESS 4th Floor)", capacity: 65, hasProjector: true, isLab: false },
    { key: "413", roomNumber: "Room 413", building: "Academic Building (PESS 4th Floor)", capacity: 65, hasProjector: true, isLab: false },
    { key: "GROUND", roomNumber: "RU Sports Ground / Gym", building: "University Central Stadium & Gymnasium", capacity: 120, hasProjector: false, isLab: true },
    { key: "LAB", roomNumber: "Sports Science Lab", building: "PESS Academic Complex", capacity: 40, hasProjector: true, isLab: true },
  ];

  const roomMap: Record<string, Awaited<ReturnType<typeof prisma.room.create>>> = {};
  for (const r of roomSpecs) {
    roomMap[r.key] = await prisma.room.create({
      data: {
        roomNumber: r.roomNumber,
        building: r.building,
        capacity: r.capacity,
        hasProjector: r.hasProjector,
        isLab: r.isLab,
      },
    });
  }

  // 5. Official Course Catalog from the RU PESS Routine PDF
  const courseSpecs: Array<{
    key: string;
    code: string;
    title: string;
    batch: keyof typeof batchMap;
    leadTeacher: string;
    syllabus: Array<{ id: string; title: string; completed: boolean }>;
  }> = [
    // 1Y2S Courses
    {
      key: "1201", code: "1201: HE", title: "Health Education in Sports", batch: "1Y2S", leadTeacher: "HBH",
      syllabus: [
        { id: "t1", title: "Ch 1: Concept & Dimensions of Personal Health in Athletics", completed: true },
        { id: "t2", title: "Ch 2: Communicable & Non-Communicable Disease Prevention", completed: true },
        { id: "t3", title: "Ch 3: Hygiene, Sleep Hygiene & Athlete Recovery", completed: false },
        { id: "t4", title: "Ch 4: Community Health & First Aid in Sports", completed: false },
      ],
    },
    {
      key: "1202", code: "1202: FoP", title: "Fundamentals of Physics", batch: "1Y2S", leadTeacher: "RI",
      syllabus: [
        { id: "t1", title: "Ch 1: Units, Vectors & Kinematics in Sports", completed: true },
        { id: "t2", title: "Ch 2: Newton's Laws of Motion & Friction", completed: true },
        { id: "t3", title: "Ch 3: Work, Energy, Power & Momentum", completed: false },
        { id: "t4", title: "Ch 4: Projectile Motion & Fluid Resistance", completed: false },
      ],
    },
    {
      key: "1203", code: "1203: HAP", title: "Human Anatomy & Physiology", batch: "1Y2S", leadTeacher: "RKR",
      syllabus: [
        { id: "t1", title: "Ch 1: Skeletal System & Joint Articulations", completed: true },
        { id: "t2", title: "Ch 2: Muscular System & Sliding Filament Theory", completed: true },
        { id: "t3", title: "Ch 3: Cardiovascular & Respiratory Physiology", completed: true },
        { id: "t4", title: "Ch 4: Nervous & Endocrine Regulation During Exercise", completed: false },
      ],
    },
    {
      key: "1204", code: "1204: BN", title: "Basic Nutrition", batch: "1Y2S", leadTeacher: "RKR",
      syllabus: [
        { id: "t1", title: "Ch 1: Carbohydrates, Proteins & Lipids", completed: true },
        { id: "t2", title: "Ch 2: Vitamins, Minerals & Micronutrient Deficiencies", completed: true },
        { id: "t3", title: "Ch 3: Basal Metabolic Rate (BMR) & Balanced Diet", completed: false },
      ],
    },
    {
      key: "1205", code: "1205: SS", title: "Sports Sociology", batch: "1Y2S", leadTeacher: "MAR",
      syllabus: [
        { id: "t1", title: "Ch 1: Sport as a Social Institution in Bangladesh", completed: true },
        { id: "t2", title: "Ch 2: Gender, Inclusion & Youth Participation in Sports", completed: true },
        { id: "t3", title: "Ch 3: Media, Commercialization & Sports Culture", completed: false },
      ],
    },
    { key: "1206", code: "1206: BH (Prac)", title: "Basketball / Handball Practical", batch: "1Y2S", leadTeacher: "TBA", syllabus: [] },
    { key: "1207", code: "1207: HAP (Prac)", title: "Human Anatomy & Physiology Practical", batch: "1Y2S", leadTeacher: "RKR", syllabus: [] },
    { key: "1208", code: "1208: PBP (Prac)", title: "Practical Sports & Conditioning (PBP)", batch: "1Y2S", leadTeacher: "RI", syllabus: [] },

    // 2Y1S Courses
    {
      key: "2101", code: "2101: EPh", title: "Exercise Physiology", batch: "2Y1S", leadTeacher: "JH",
      syllabus: [
        { id: "t1", title: "Ch 1: Bioenergetics & Metabolic Pathways (ATP-PCr, Glycolysis)", completed: true },
        { id: "t2", title: "Ch 2: Neuromuscular Adaptations to Resistance Training", completed: true },
        { id: "t3", title: "Ch 3: Cardiorespiratory Responses & VO2 Max", completed: true },
        { id: "t4", title: "Ch 4: Thermoregulation & Environmental Stress", completed: false },
      ],
    },
    {
      key: "2102", code: "2102: TVE", title: "Therapeutic Values of Exercise", batch: "2Y1S", leadTeacher: "JH",
      syllabus: [
        { id: "t1", title: "Ch 1: Exercise Prescription for Metabolic Syndrome", completed: true },
        { id: "t2", title: "Ch 2: Postural Deformities & Corrective Exercises", completed: true },
        { id: "t3", title: "Ch 3: Cardiac Rehabilitation & Physical Therapy", completed: false },
      ],
    },
    {
      key: "2103", code: "2103: SPs", title: "Sports Psychology", batch: "2Y1S", leadTeacher: "MAR",
      syllabus: [
        { id: "t1", title: "Ch 1: Motivation, Personality & Goal Setting", completed: true },
        { id: "t2", title: "Ch 2: Arousal, Anxiety & Performance Stress", completed: true },
        { id: "t3", title: "Ch 3: Team Cohesion, Leadership & Imagery", completed: false },
      ],
    },
    {
      key: "2104", code: "2104: SST", title: "Science of Sports Training", batch: "2Y1S", leadTeacher: "MAR",
      syllabus: [
        { id: "t1", title: "Ch 1: Principles of Overload, Specificity & Progression", completed: true },
        { id: "t2", title: "Ch 2: Strength, Speed & Endurance Training Methods", completed: false },
        { id: "t3", title: "Ch 3: Periodization (Macro, Meso & Microcycles)", completed: false },
      ],
    },
    {
      key: "2105", code: "2105: BS/CIA", title: "Computer Application & Basic Statistics", batch: "2Y1S", leadTeacher: "RI",
      syllabus: [
        { id: "t1", title: "Ch 1: IT Fundamentals & Spreadsheets for Sports Data", completed: true },
        { id: "t2", title: "Ch 2: Descriptive Statistics & Visualization", completed: true },
        { id: "t3", title: "Ch 3: Video Analysis Software in Physical Education", completed: false },
      ],
    },
    { key: "2106", code: "2106: AG (Pract)", title: "Athletics & Gymnastics Practical", batch: "2Y1S", leadTeacher: "TBA", syllabus: [] },
    { key: "2107", code: "2107: Games (Prac)", title: "Indigenous & Martial Sports (Kabaddi / Kho-Kho / Taekwondo)", batch: "2Y1S", leadTeacher: "TBA", syllabus: [] },

    // 3Y1S Courses
    {
      key: "3101", code: "3101: SN", title: "Sports Nutrition", batch: "3Y1S", leadTeacher: "RKR",
      syllabus: [
        { id: "t1", title: "Ch 1: Energy Balance & Carbohydrate Loading", completed: true },
        { id: "t2", title: "Ch 2: Protein Requirements & Recovery Nutrition", completed: true },
        { id: "t3", title: "Ch 3: Hydration & Electrolytes in Endurance Sports", completed: true },
        { id: "t4", title: "Ch 4: Ergogenic Aids & Anti-Doping Compliance", completed: false },
      ],
    },
    {
      key: "3102", code: "3102: Stat", title: "Statistics in PESS (SPE)", batch: "3Y1S", leadTeacher: "MAR",
      syllabus: [
        { id: "t1", title: "Ch 1: Measures of Central Tendency & Dispersion", completed: true },
        { id: "t2", title: "Ch 2: Normal Distribution, Z-Scores & Percentiles", completed: true },
        { id: "t3", title: "Ch 3: Correlation, Regression & Hypothesis Testing (t-test, ANOVA)", completed: false },
      ],
    },
    {
      key: "3103", code: "3103: SST", title: "Science of Sports Training", batch: "3Y1S", leadTeacher: "MAA",
      syllabus: [
        { id: "t1", title: "Ch 1: Training Load, Fatigue & Supercompensation", completed: true },
        { id: "t2", title: "Ch 2: Tactical & Technical Preparation", completed: true },
        { id: "t3", title: "Ch 3: Peaking, Tapering & Overtraining Prevention", completed: false },
      ],
    },
    {
      key: "3104", code: "3104: Kin", title: "Kinesiology", batch: "3Y1S", leadTeacher: "HBH",
      syllabus: [
        { id: "t1", title: "Ch 1: Anatomical Planes, Axes & Joint Mechanics", completed: true },
        { id: "t2", title: "Ch 2: Muscular Analysis of Upper & Lower Extremities", completed: true },
        { id: "t3", title: "Ch 3: Gait, Posture & Motor Skill Analysis", completed: false },
      ],
    },
    {
      key: "3105", code: "3105: DS", title: "Drug in Sports", batch: "3Y1S", leadTeacher: "JH",
      syllabus: [
        { id: "t1", title: "Ch 1: History of Doping & WADA Code", completed: true },
        { id: "t2", title: "Ch 2: Anabolic Agents, Stimulants & Blood Doping", completed: true },
        { id: "t3", title: "Ch 3: Doping Control Testing Procedures & Sanctions", completed: false },
      ],
    },
    { key: "3106", code: "3106: CC", title: "Coaching & Conditioning (MAR/RKR/HBH)", batch: "3Y1S", leadTeacher: "MAR", syllabus: [] },
    { key: "3107", code: "3107: Practical", title: "3rd Year Morning Sports Practical", batch: "3Y1S", leadTeacher: "TBA", syllabus: [] },
    { key: "3108", code: "3108: Officiating", title: "Sports Rules & Officiating", batch: "3Y1S", leadTeacher: "MAR", syllabus: [] },

    // 4Y1S Courses
    {
      key: "4101", code: "4101: TME", title: "Test, Measurement & Evaluation in Physical Education", batch: "4Y1S", leadTeacher: "JH",
      syllabus: [
        { id: "t1", title: "Ch 1: Validity, Reliability & Objectivity of Motor Tests", completed: true },
        { id: "t2", title: "Ch 2: Health-Related & Skill-Related Fitness Batteries", completed: true },
        { id: "t3", title: "Ch 3: Sports Skill Testing & Norm Construction", completed: false },
      ],
    },
    {
      key: "4102", code: "4102: BoS", title: "Biomechanics of Sports", batch: "4Y1S", leadTeacher: "KMH",
      syllabus: [
        { id: "t1", title: "Ch 1: Linear & Angular Kinematics in Track & Field", completed: true },
        { id: "t2", title: "Ch 2: Force, Torque, Impulse & Angular Momentum", completed: true },
        { id: "t3", title: "Ch 3: Aerodynamics, Drag & Magnus Effect", completed: false },
      ],
    },
    {
      key: "4103", code: "4103: MT", title: "Methods of Training", batch: "4Y1S", leadTeacher: "FRO",
      syllabus: [
        { id: "t1", title: "Ch 1: Plyometric, Circuit & Interval Training", completed: true },
        { id: "t2", title: "Ch 2: High-Intensity Interval Training (HIIT) Design", completed: true },
        { id: "t3", title: "Ch 3: Sport-Specific Conditioning Programs", completed: false },
      ],
    },
    {
      key: "4104", code: "4104: PP", title: "Professional Preparation", batch: "4Y1S", leadTeacher: "MAA",
      syllabus: [
        { id: "t1", title: "Ch 1: Curriculum Design & Pedagogy in Physical Education", completed: true },
        { id: "t2", title: "Ch 2: Lesson Planning & Micro-Teaching Practice", completed: true },
        { id: "t3", title: "Ch 3: Sports Leadership & Career Pathways", completed: false },
      ],
    },
    {
      key: "4105", code: "4105: ASSDP", title: "Applied Stat & Sports Data Processing", batch: "4Y1S", leadTeacher: "TBA",
      syllabus: [
        { id: "t1", title: "Ch 1: Experimental Research Designs in Sports Science", completed: true },
        { id: "t2", title: "Ch 2: SPSS / Excel Statistical Processing for Research", completed: false },
      ],
    },
    { key: "4106", code: "4106: CF (Prac)", title: "Conditioning & Fitness Practical (CF)", batch: "4Y1S", leadTeacher: "MAA", syllabus: [] },
    { key: "4107", code: "4107: TCPS (Prac)", title: "Track, Field & Team Sports Practical (TCPS)", batch: "4Y1S", leadTeacher: "RL", syllabus: [] },
    { key: "4108", code: "4108: TME (Prac)", title: "Test, Measurement & Evaluation Practical (HBH/JH)", batch: "4Y1S", leadTeacher: "HBH", syllabus: [] },

    // MSc Courses
    {
      key: "501", code: "501: ASB", title: "Advanced Sports Biomechanics", batch: "MSc", leadTeacher: "ARS",
      syllabus: [
        { id: "t1", title: "Module 1: 3D Motion Capture & Inverse Dynamics", completed: true },
        { id: "t2", title: "Module 2: Force Plate & Ground Reaction Force Modeling", completed: true },
        { id: "t3", title: "Module 3: Tissue Mechanics & Injury Biomechanics", completed: false },
      ],
    },
    {
      key: "502", code: "502: AEP", title: "Advanced Exercise Physiology & Metabolism", batch: "MSc", leadTeacher: "RKR",
      syllabus: [
        { id: "t1", title: "Module 1: Cellular Bioenergetics & Mitochondrial Biogenesis", completed: true },
        { id: "t2", title: "Module 2: Cardiopulmonary Stress Testing & VO2 Kinetics", completed: true },
        { id: "t3", title: "Module 3: Altitude, Heat Acclimatization & Endocrine Responses", completed: false },
      ],
    },
    {
      key: "503", code: "503: ASP", title: "Advanced Sports Psychology", batch: "MSc", leadTeacher: "MAR",
      syllabus: [
        { id: "t1", title: "Module 1: Cognitive-Behavioral Interventions for Elite Athletes", completed: true },
        { id: "t2", title: "Module 2: Psychophysiology, Biofeedback & Flow States", completed: false },
      ],
    },
    {
      key: "504", code: "504: ACR", title: "Athletic Care & Rehabilitation", batch: "MSc", leadTeacher: "HBH",
      syllabus: [
        { id: "t1", title: "Module 1: Acute Sports Injury Assessment & Emergency Care", completed: true },
        { id: "t2", title: "Module 2: Therapeutic Modalities & Return-to-Play Protocols", completed: true },
        { id: "t3", title: "Module 3: ACL, Hamstring & Shoulder Rehabilitation", completed: false },
      ],
    },
    {
      key: "505", code: "505: EI", title: "Exercise Immunology", batch: "MSc", leadTeacher: "JH",
      syllabus: [
        { id: "t1", title: "Module 1: Innate & Adaptive Immune Response to Acute Exercise", completed: true },
        { id: "t2", title: "Module 2: J-Curve Model, Overtraining & Mucosal Immunity", completed: false },
      ],
    },
    {
      key: "506", code: "506: SJ", title: "Sports Journalism", batch: "MSc", leadTeacher: "MAA",
      syllabus: [
        { id: "t1", title: "Module 1: Sports Reporting, Match Analysis & Ethics", completed: true },
        { id: "t2", title: "Module 2: Broadcast Media & Digital Sports Storytelling", completed: false },
      ],
    },
    {
      key: "507", code: "507: ST", title: "Sports Technology", batch: "MSc", leadTeacher: "RI",
      syllabus: [
        { id: "t1", title: "Module 1: Wearable Sensors, GPS & Athlete Tracking Systems", completed: true },
        { id: "t2", title: "Module 2: Sports Equipment Engineering & Performance Analytics", completed: false },
      ],
    },
    { key: "509", code: "509: SBK (Prac)", title: "Sports Biomechanics & Kinesiology Practical", batch: "MSc", leadTeacher: "HBH", syllabus: [] },
    { key: "510", code: "510: AEP (Prac)", title: "Advanced Exercise Physiology Practical", batch: "MSc", leadTeacher: "RKR", syllabus: [] },
    { key: "511", code: "511: ACR (P)", title: "Athletic Care & Rehabilitation Practical", batch: "MSc", leadTeacher: "TBA", syllabus: [] },
  ];

  const courseMap: Record<string, Awaited<ReturnType<typeof prisma.course.create>>> = {};
  for (const cs of courseSpecs) {
    courseMap[cs.key] = await prisma.course.create({
      data: {
        code: cs.code,
        title: cs.title,
        credits: cs.code.includes("Prac") || cs.code.includes("(P)") ? 2.0 : 4.0,
        batchId: batchMap[cs.batch].id,
        teacherId: teacherMap[cs.leadTeacher].id,
        attendanceMaxMarks: 10,
        syllabusTopics: cs.syllabus,
      },
    });
  }

  // 6. COMPLETE OFFICIAL SUNDAY–THURSDAY ROUTINE SLOTS (Exact Transcription from RU PESS PDF)
  const officialRoutineSlots: Array<{
    day: DayOfWeek;
    start: string;
    end: string;
    course: string;
    teacher: string;
    room: keyof typeof roomMap;
  }> = [
    // ================= SUNDAY =================
    // 1Y2S
    { day: "SUN", start: "10:00", end: "11:00", course: "1203", teacher: "RKR", room: "413" },
    { day: "SUN", start: "11:00", end: "12:00", course: "1204", teacher: "FRO", room: "413" },
    { day: "SUN", start: "12:00", end: "13:00", course: "1202", teacher: "RI", room: "413" },
    // 2Y1S
    { day: "SUN", start: "10:00", end: "11:00", course: "2101", teacher: "JH", room: "406" },
    { day: "SUN", start: "11:00", end: "12:00", course: "2105", teacher: "RI", room: "406" },
    { day: "SUN", start: "12:00", end: "13:00", course: "2103", teacher: "MAR", room: "406" },
    { day: "SUN", start: "15:00", end: "16:00", course: "2107", teacher: "TBA", room: "GROUND" }, // Kabaddi
    // 3Y1S
    { day: "SUN", start: "10:00", end: "11:00", course: "3103", teacher: "MAA", room: "303" },
    { day: "SUN", start: "11:00", end: "12:00", course: "3101", teacher: "RKR", room: "303" },
    { day: "SUN", start: "12:00", end: "13:00", course: "3102", teacher: "MAR", room: "303" },
    { day: "SUN", start: "14:00", end: "15:00", course: "3106", teacher: "MAR", room: "GROUND" }, // CC MAR/RKR/HBH
    // 4Y1S
    { day: "SUN", start: "10:00", end: "11:00", course: "4102", teacher: "KMH", room: "303" },
    { day: "SUN", start: "11:00", end: "12:00", course: "4103", teacher: "FRO", room: "303" },
    { day: "SUN", start: "12:00", end: "13:00", course: "4104", teacher: "JH", room: "303" },
    // MSc
    { day: "SUN", start: "07:00", end: "10:00", course: "501", teacher: "ARS", room: "304" },
    { day: "SUN", start: "10:00", end: "11:00", course: "504", teacher: "TBA", room: "304" },
    { day: "SUN", start: "11:00", end: "12:00", course: "505", teacher: "TBA", room: "304" },
    { day: "SUN", start: "12:00", end: "13:00", course: "507", teacher: "MSR", room: "304" },
    { day: "SUN", start: "14:00", end: "15:00", course: "503", teacher: "TBA", room: "304" },

    // ================= MONDAY =================
    // 1Y2S
    { day: "MON", start: "07:00", end: "10:00", course: "1206", teacher: "TBA", room: "GROUND" },
    { day: "MON", start: "11:00", end: "12:00", course: "1201", teacher: "HBH", room: "413" },
    { day: "MON", start: "12:00", end: "13:00", course: "1205", teacher: "MAR", room: "413" },
    { day: "MON", start: "14:00", end: "15:00", course: "1203", teacher: "RKR", room: "413" },
    // 2Y1S
    { day: "MON", start: "07:00", end: "10:00", course: "2106", teacher: "TBA", room: "GROUND" },
    { day: "MON", start: "11:00", end: "12:00", course: "2102", teacher: "RKR", room: "406" },
    { day: "MON", start: "12:00", end: "13:00", course: "2104", teacher: "NIM", room: "406" },
    { day: "MON", start: "15:00", end: "16:00", course: "2107", teacher: "TBA", room: "GROUND" }, // Kho-Kho
    // 3Y1S
    { day: "MON", start: "10:00", end: "11:00", course: "3105", teacher: "JH", room: "406" },
    { day: "MON", start: "11:00", end: "12:00", course: "3104", teacher: "HBH", room: "413" },
    { day: "MON", start: "12:00", end: "13:00", course: "3104", teacher: "RI", room: "413" },
    { day: "MON", start: "14:00", end: "15:00", course: "3102", teacher: "TBA", room: "413" },
    // 4Y1S
    { day: "MON", start: "07:00", end: "10:00", course: "4107", teacher: "RL", room: "GROUND" },
    { day: "MON", start: "11:00", end: "12:00", course: "4102", teacher: "RI", room: "303" },
    { day: "MON", start: "12:00", end: "13:00", course: "4103", teacher: "FRO", room: "303" },
    // MSc
    { day: "MON", start: "10:00", end: "11:00", course: "504", teacher: "TBA", room: "304" },
    { day: "MON", start: "11:00", end: "12:00", course: "502", teacher: "RK2", room: "304" },
    { day: "MON", start: "12:00", end: "13:00", course: "507", teacher: "MSR", room: "304" },
    { day: "MON", start: "14:00", end: "15:00", course: "506", teacher: "MAA", room: "304" },
    { day: "MON", start: "15:00", end: "16:00", course: "509", teacher: "HBH", room: "304" },

    // ================= TUESDAY =================
    // 1Y2S
    { day: "TUE", start: "07:00", end: "10:00", course: "1206", teacher: "TBA", room: "GROUND" },
    { day: "TUE", start: "11:00", end: "12:00", course: "1203", teacher: "HBH", room: "413" },
    { day: "TUE", start: "14:00", end: "16:00", course: "1208", teacher: "RI", room: "406" },
    // 2Y1S
    { day: "TUE", start: "10:00", end: "11:00", course: "2105", teacher: "MMU", room: "406" },
    { day: "TUE", start: "11:00", end: "12:00", course: "2104", teacher: "MAR", room: "406" },
    { day: "TUE", start: "12:00", end: "13:00", course: "2103", teacher: "FRO", room: "406" },
    { day: "TUE", start: "14:00", end: "15:00", course: "2102", teacher: "JH", room: "406" },
    { day: "TUE", start: "15:00", end: "16:00", course: "2107", teacher: "TBA", room: "GROUND" }, // Taekwondo
    // 3Y1S
    { day: "TUE", start: "10:00", end: "11:00", course: "3105", teacher: "RKR", room: "413" },
    { day: "TUE", start: "11:00", end: "12:00", course: "3101", teacher: "MR", room: "413" },
    { day: "TUE", start: "12:00", end: "13:00", course: "3104", teacher: "HBH", room: "413" },
    { day: "TUE", start: "14:00", end: "15:00", course: "3103", teacher: "MAA", room: "303" },
    // 4Y1S
    { day: "TUE", start: "10:00", end: "11:00", course: "4101", teacher: "JH", room: "303" },
    { day: "TUE", start: "11:00", end: "12:00", course: "4104", teacher: "MAA", room: "303" },
    { day: "TUE", start: "12:00", end: "13:00", course: "4101", teacher: "HBH", room: "303" },
    { day: "TUE", start: "15:00", end: "16:00", course: "4106", teacher: "MAA", room: "GROUND" },
    // MSc
    { day: "TUE", start: "07:00", end: "10:00", course: "511", teacher: "TBA", room: "304" },
    { day: "TUE", start: "10:00", end: "11:00", course: "505", teacher: "TBA", room: "304" },
    { day: "TUE", start: "11:00", end: "12:00", course: "504", teacher: "TBA", room: "304" },
    { day: "TUE", start: "12:00", end: "13:00", course: "507", teacher: "RI", room: "304" },
    { day: "TUE", start: "14:00", end: "15:00", course: "506", teacher: "MAR", room: "304" },
    { day: "TUE", start: "15:00", end: "16:00", course: "510", teacher: "RKR", room: "304" },

    // ================= WEDNESDAY =================
    // 1Y2S
    { day: "WED", start: "10:00", end: "11:00", course: "1202", teacher: "RI", room: "413" },
    { day: "WED", start: "11:00", end: "12:00", course: "1204", teacher: "RKR", room: "413" },
    { day: "WED", start: "12:00", end: "13:00", course: "1205", teacher: "MAA", room: "413" },
    { day: "WED", start: "15:00", end: "16:00", course: "1207", teacher: "RKR", room: "GROUND" },
    // 2Y1S
    { day: "WED", start: "07:00", end: "10:00", course: "2106", teacher: "TBA", room: "GROUND" },
    { day: "WED", start: "10:00", end: "11:00", course: "2101", teacher: "JH", room: "406" },
    { day: "WED", start: "12:00", end: "13:00", course: "2104", teacher: "NIM", room: "406" },
    // 3Y1S
    { day: "WED", start: "07:00", end: "10:00", course: "3107", teacher: "TBA", room: "GROUND" },
    { day: "WED", start: "11:00", end: "12:00", course: "3108", teacher: "MAR", room: "GROUND" },
    { day: "WED", start: "12:00", end: "13:00", course: "3106", teacher: "MAR", room: "GROUND" },
    // 4Y1S
    { day: "WED", start: "10:00", end: "11:00", course: "4105", teacher: "TBA", room: "303" },
    { day: "WED", start: "11:00", end: "12:00", course: "4103", teacher: "MAR", room: "303" },
    { day: "WED", start: "15:00", end: "16:00", course: "4108", teacher: "HBH", room: "GROUND" },
    // MSc
    { day: "WED", start: "07:00", end: "10:00", course: "502", teacher: "RK2", room: "304" },
    { day: "WED", start: "10:00", end: "11:00", course: "503", teacher: "MAR", room: "304" },
    { day: "WED", start: "11:00", end: "12:00", course: "504", teacher: "HBH", room: "304" },
    { day: "WED", start: "12:00", end: "13:00", course: "501", teacher: "RI", room: "304" },
    { day: "WED", start: "14:00", end: "15:00", course: "503", teacher: "TBA", room: "304" },

    // ================= THURSDAY =================
    // 1Y2S
    { day: "THU", start: "10:00", end: "11:00", course: "1201", teacher: "JH", room: "413" },
    { day: "THU", start: "11:00", end: "12:00", course: "1202", teacher: "TBA", room: "413" },
    { day: "THU", start: "12:00", end: "13:00", course: "1201", teacher: "HBH", room: "413" },
    // 2Y1S
    { day: "THU", start: "10:00", end: "11:00", course: "2102", teacher: "JH", room: "406" },
    { day: "THU", start: "11:00", end: "12:00", course: "2101", teacher: "HBH", room: "406" },
    { day: "THU", start: "12:00", end: "13:00", course: "2103", teacher: "MAR", room: "406" },
    // 3Y1S
    { day: "THU", start: "10:00", end: "11:00", course: "3103", teacher: "MAR", room: "406" },
    { day: "THU", start: "11:00", end: "12:00", course: "3101", teacher: "RKR", room: "413" },
    { day: "THU", start: "12:00", end: "13:00", course: "3102", teacher: "TBA", room: "413" },
    // 4Y1S
    { day: "THU", start: "10:00", end: "11:00", course: "4102", teacher: "KMH", room: "303" },
    { day: "THU", start: "11:00", end: "12:00", course: "4104", teacher: "MAA", room: "303" },
    { day: "THU", start: "12:00", end: "13:00", course: "4105", teacher: "TBA", room: "303" },
    // MSc
    { day: "THU", start: "10:00", end: "11:00", course: "501", teacher: "ARS", room: "304" },
    { day: "THU", start: "11:00", end: "12:00", course: "505", teacher: "JH", room: "304" },
    { day: "THU", start: "12:00", end: "13:00", course: "502", teacher: "RKR", room: "304" },
  ];

  for (const r of officialRoutineSlots) {
    const course = courseMap[r.course];
    const teacher = teacherMap[r.teacher];
    const room = roomMap[r.room];
    await prisma.routineSlot.create({
      data: {
        courseId: course.id,
        teacherId: teacher.id,
        batchId: course.batchId,
        roomId: room.id,
        dayOfWeek: r.day,
        startTime: r.start,
        endTime: r.end,
      },
    });
  }

  // Active Schedule Changes (Realistic Department Notices)
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const tomorrow = new Date(now.getTime() + 86400000);
  const tomorrowIso = tomorrow.toISOString().slice(0, 10);

  const extraChange = await prisma.scheduleChange.create({
    data: {
      courseId: courseMap["3101"].id,
      teacherId: teacherMap["RKR"].id,
      batchId: batch3Y1S.id,
      roomId: roomMap["413"].id,
      type: "EXTRA",
      targetDate: new Date(`${todayIso}T00:00:00.000Z`),
      newStartTime: "14:30",
      newEndTime: "15:30",
      reason: "Sports Nutrition Incourse-1 Review & Diet Chart Practical",
      smsSent: true,
    },
  });

  await prisma.scheduleChange.create({
    data: {
      courseId: courseMap["1203"].id,
      teacherId: teacherMap["RKR"].id,
      batchId: batch1Y2S.id,
      roomId: roomMap["413"].id,
      type: "EXTRA",
      targetDate: new Date(`${tomorrowIso}T00:00:00.000Z`),
      newStartTime: "14:00",
      newEndTime: "15:00",
      reason: "Makeup lecture on Cardiovascular Physiology",
      crAcknowledgedAt: new Date(),
      acknowledgedByName: cr1.name,
    },
  });

  // 7. Create 20 Students per Batch (100 Students across all 5 RU PESS Batches)
  const batchConfigs = [
    { batch: batch1Y2S, cr: cr1, prefix: "24108761", idx: 0, attCourses: [courseMap["1203"], courseMap["1201"], courseMap["1202"]] },
    { batch: batch2Y1S, cr: cr2, prefix: "23108761", idx: 1, attCourses: [courseMap["2101"], courseMap["2102"], courseMap["2103"]] },
    { batch: batch3Y1S, cr: cr3, prefix: "22108761", idx: 2, attCourses: [courseMap["3101"], courseMap["3103"], courseMap["3104"]] },
    { batch: batch4Y1S, cr: cr4, prefix: "21108761", idx: 3, attCourses: [courseMap["4101"], courseMap["4104"]] },
    { batch: batchMSc, cr: crMS, prefix: "20108761", idx: 4, attCourses: [courseMap["502"], courseMap["504"], courseMap["505"]] },
  ];

  for (const cfg of batchConfigs) {
    const students = [];
    for (let i = 1; i <= 20; i++) {
      const roll = `${cfg.prefix}${String(i).padStart(2, "0")}`;
      const name = i === 1 ? cfg.cr.name : getStudentName(i - 1, cfg.idx);
      const st = await prisma.student.create({
        data: { rollNumber: roll, name, batchId: cfg.batch.id },
      });
      students.push(st);
    }

    // Seed 8 Attendance Sessions + Assessments for featured courses per batch
    for (const course of cfg.attCourses) {
      for (let s = 1; s <= 8; s++) {
        const sessionDate = new Date(now.getTime() - (9 - s) * 3 * 86400000);
        const dateOnly = new Date(`${sessionDate.toISOString().slice(0, 10)}T00:00:00.000Z`);

        const attSession = await prisma.attendanceSession.create({
          data: {
            courseId: course.id,
            teacherId: course.teacherId,
            batchId: cfg.batch.id,
            date: dateOnly,
            topic: `Lecture ${s}: Syllabus Unit Discussion`,
            sessionLabel: `Lecture ${s}`,
          },
        });

        await prisma.attendanceRecord.createMany({
          data: students.map((st, idx) => {
            let isPresent = true;
            if (idx === 18) isPresent = s <= 3; // 37.5% Dis-Collegiate
            else if (idx === 19) isPresent = s <= 4; // 50% Dis-Collegiate
            else if (idx >= 15 && idx <= 17) isPresent = s <= 5; // 62.5% Non-Collegiate
            else if (idx % 4 === 0 && s === 4) isPresent = false; // 87.5% Collegiate
            else if (idx % 3 === 0 && (s === 2 || s === 6)) isPresent = false; // 75% Collegiate
            return { sessionId: attSession.id, studentId: st.id, isPresent };
          }),
        });
      }

      const incourse1 = await prisma.assessment.create({
        data: {
          courseId: course.id,
          title: "Incourse Exam 1",
          type: "INCOURSE",
          maxMarks: 15,
          examDate: new Date(now.getTime() - 10 * 86400000),
        },
      });
      const tutorial1 = await prisma.assessment.create({
        data: {
          courseId: course.id,
          title: "Tutorial & Presentation",
          type: "PRESENTATION",
          maxMarks: 5,
          examDate: new Date(now.getTime() - 4 * 86400000),
        },
      });

      await prisma.assessmentMark.createMany({
        data: students.map((st, idx) => ({
          assessmentId: incourse1.id,
          studentId: st.id,
          marksObtained: Math.max(6, Math.min(15, 14 - (idx % 6))),
        })),
      });
      await prisma.assessmentMark.createMany({
        data: students.map((st, idx) => ({
          assessmentId: tutorial1.id,
          studentId: st.id,
          marksObtained: Math.max(2.5, Math.min(5, 5 - (idx % 3) * 0.5)),
        })),
      });
    }
  }

  // 8. Sample Study Materials
  await prisma.studyMaterial.createMany({
    data: [
      {
        courseId: courseMap["3101"].id,
        teacherId: teacherMap["RKR"].id,
        title: "Lecture 01 — Macronutrients & Hydration for Endurance Athletes",
        topic: "Chapter 1: Sports Nutrition",
        originalFileName: "pess-3101-lec1-sports-nutrition.pptx",
        originalFileUrl: "/api/materials/file/pess-3101-lec1-sports-nutrition.pptx",
        pdfFileUrl: "/api/materials/file/pess-3101-lec1-sports-nutrition.pdf",
        fileType: "pptx",
        fileSize: 48200,
        conversionMethod: "fallback-pdf",
        sessionYear: "2022-23",
      },
      {
        courseId: courseMap["3101"].id,
        teacherId: teacherMap["RKR"].id,
        title: "Ergogenic Aids, Supplements & WADA Anti-Doping Rules",
        topic: "Chapter 4: Ergogenic Aids",
        originalFileName: "pess-3101-prev-2024-25-ergogenics.pptx",
        originalFileUrl: "/api/materials/file/pess-3101-prev-2024-25-ergogenics.pptx",
        pdfFileUrl: "/api/materials/file/pess-3101-prev-2024-25-ergogenics.pdf",
        fileType: "pptx",
        fileSize: 51400,
        conversionMethod: "fallback-pdf",
        sessionYear: "2024-25",
      },
      {
        courseId: courseMap["1203"].id,
        teacherId: teacherMap["RKR"].id,
        title: "Lecture 01 — Musculoskeletal System & Cardiovascular Physiology",
        topic: "Chapter 1 & 2: Human Anatomy",
        originalFileName: "pess-1203-lec1-human-anatomy.pptx",
        originalFileUrl: "/api/materials/file/pess-1203-lec1-human-anatomy.pptx",
        pdfFileUrl: "/api/materials/file/pess-1203-lec1-human-anatomy.pdf",
        fileType: "pptx",
        fileSize: 46100,
        conversionMethod: "fallback-pdf",
        sessionYear: "2024-25",
      },
      {
        courseId: courseMap["502"].id,
        teacherId: teacherMap["RKR"].id,
        title: "Lecture 01 — VO2 Max Kinetics & Lactate Threshold Analysis",
        topic: "Module 2: Cardiopulmonary Testing",
        originalFileName: "pess-502-lec1-advanced-exercise-physiology.pptx",
        originalFileUrl: "/api/materials/file/pess-502-lec1-advanced-exercise-physiology.pptx",
        pdfFileUrl: "/api/materials/file/pess-502-lec1-advanced-exercise-physiology.pdf",
        fileType: "pptx",
        fileSize: 52900,
        conversionMethod: "fallback-pdf",
        sessionYear: "2024-25",
      },
    ],
  });

  // 9. Departmental Duties, Exam Guard & Thesis Records
  await prisma.facultyDuty.createMany({
    data: [
      {
        teacherId: teacherMap["RKR"].id,
        category: "MEETING",
        title: "Thursday Departmental Seminar / Workshop",
        description: "Weekly PESS Seminar & Practical Research Workshop (02:00 PM – 04:00 PM).",
        dueDateTime: new Date(`${todayIso}T14:00:00+06:00`),
        location: "Room 304 / Seminar Library, Dept. of PESS",
      },
      {
        teacherId: teacherMap["RKR"].id,
        category: "INVIGILATION",
        title: "B.Sc. (Hons) Incourse Hall Guard Duty",
        description: "Invigilation duty for 3Y1S & 1Y2S Incourse Examination.",
        dueDateTime: new Date(now.getTime() + 2 * 86400000),
        location: "Room 413",
      },
      {
        teacherId: teacherMap["RKR"].id,
        category: "EXAM_COMMITTEE",
        title: "3rd Year Examination Question Moderation Meeting",
        description: "Moderation of 3101: Sports Nutrition & 1203: HAP manuscripts.",
        dueDateTime: new Date(now.getTime() + 4 * 86400000),
        location: "Chairman's Chamber, Dept. of PESS",
      },
      {
        teacherId: teacherMap["JH"].id,
        category: "INVIGILATION",
        title: "2Y1S & 4Y1S Examination Hall Guard Duty",
        description: "Morning session exam invigilation.",
        dueDateTime: new Date(now.getTime() + 2 * 86400000),
        location: "Room 406",
      },
      {
        teacherId: teacherMap["HBH"].id,
        category: "SCRIPT_DEADLINE",
        title: "Answer Script Evaluation & Tabulation Submission",
        description: "Submit 3104: Kinesiology scripts to Exam Committee.",
        dueDateTime: new Date(now.getTime() + 5 * 86400000),
        location: "Dept. of PESS Office",
      },
      {
        teacherId: teacherMap["MR"].id,
        category: "MEETING",
        title: "Departmental Academic Committee Meeting",
        description: "Review of December 2026 Class Routine & Practical Ground Allocation.",
        dueDateTime: new Date(now.getTime() + 1 * 86400000),
        location: "Chairman's Chamber, Dept. of PESS",
      },
    ],
  });

  await prisma.thesisStudent.createMany({
    data: [
      {
        teacherId: teacherMap["RKR"].id,
        studentName: "Md. Mahmudul Hasan",
        rollNumber: "2010876101",
        batchName: "MSc (Master's)",
        topicTitle: "Nutritional Status & Hydration Profiles of Rajshahi University Inter-Hall Athletes",
        status: "ANALYSIS",
        nextMeetingAt: new Date(now.getTime() + 3 * 86400000),
        notes: "Dietary recall data compiled for 45 athletes; reviewing SPSS outputs next meeting.",
      },
      {
        teacherId: teacherMap["JH"].id,
        studentName: "Sadia Afrin Sultana",
        rollNumber: "2010876104",
        batchName: "MSc (Master's)",
        topicTitle: "Effect of 8-Week Aerobic Interval Training on VO2 Max & Resting Heart Rate",
        status: "DATA_COLLECTION",
        nextMeetingAt: new Date(now.getTime() + 4 * 86400000),
        notes: "Post-test Cooper 12-minute run scheduled at University Central Stadium.",
      },
      {
        teacherId: teacherMap["HBH"].id,
        studentName: "Tanvir Ahmed Hossain",
        rollNumber: "2010876105",
        batchName: "MSc (Master's)",
        topicTitle: "Return-to-Play Rehabilitation Outcomes for Collegiate Football Knee Injuries",
        status: "DRAFT_REVIEW",
        nextMeetingAt: new Date(now.getTime() + 2 * 86400000),
        notes: "Chapter 3 Methodology reviewed; refine ROM measurement tables.",
      },
    ],
  });

  // 10. Sample Teacher–CR Messages, Notifications & Room Issue
  await prisma.message.createMany({
    data: [
      {
        courseId: courseMap["3101"].id,
        senderId: teacherMap["RKR"].id,
        receiverId: cr3.id,
        content: "Assalamu Alaikum Nusrat, please inform 3Y1S batch that today's 3101: Sports Nutrition class will be held in Room 413 at 11:00 AM.",
        readAt: new Date(),
      },
      {
        courseId: courseMap["3101"].id,
        senderId: cr3.id,
        receiverId: teacherMap["RKR"].id,
        content: "Walaikum Assalam Ma'am! Informed everyone in our 3Y1S group and shared the Lecture 01 PDF.",
      },
    ],
  });

  await prisma.notificationLog.createMany({
    data: [
      {
        userId: cr3.id,
        title: "Extra Class Scheduled: 3101: SN",
        body: `Mrs. Rajoana Karim Rimi (RKR) scheduled an extra class on ${todayIso} (02:30 PM – 03:30 PM) in Room 413.`,
        type: "SCHEDULE_CHANGE",
        link: "/dashboard/cr",
        scheduleChangeId: extraChange.id,
        isUrgent: true,
      },
      {
        userId: teacherMap["RKR"].id,
        title: "Official PESS Routine Loaded (20 Dec 2026)",
        body: "All B.Sc. (Hons) 1Y2S–4Y1S & M.Sc. slots are active on your Dashboard Timeline and Master Routine.",
        type: "SYSTEM",
        link: "/dashboard/routine",
      },
    ],
  });

  await prisma.roomIssue.create({
    data: {
      roomId: roomMap["413"].id,
      reportedById: cr3.id,
      courseId: courseMap["3101"].id,
      category: "PROJECTOR",
      description: "HDMI cable in Room 413 needs replacement before 11:00 AM lecture.",
      status: "OPEN",
    },
  });

  console.log("\n✅ Official RU PESS Routine Seeded Successfully to Supabase!");
  console.log(`   • Batches: 5 (1Y2S, 2Y1S, 3Y1S, 4Y1S, MSc)`);
  console.log(`   • Courses: ${courseSpecs.length} official PESS courses`);
  console.log(`   • Weekly Routine Slots: ${officialRoutineSlots.length} (Sun–Thu, Effective 20 Dec 2026)`);
  console.log(`   • Students: 100 (20 per batch)`);
  console.log("================================================================");
  console.log("  DEMO LOGIN CREDENTIALS (Password for all: Password123!)");
  console.log("================================================================");
  console.log("  CHAIRMAN/ADMIN : 01700000000  | Dr. Md. Matiar Rahman (MR)");
  console.log("  TEACHER (RKR)  : 01711000001  | Mrs. Rajoana Karim Rimi (RKR)");
  console.log("  TEACHER (JH)   : 01711000002  | Mr. G M Jakir Hossain (JH)");
  console.log("  TEACHER (HBH)  : 01711000003  | Mr. Haydar Bin Habib (HBH)");
  console.log("  TEACHER (MAR)  : 01711000004  | Mrs. Mahpara Akther Rifat (MAR)");
  console.log("  TEACHER (RI)   : 01711000005  | Mr. Md. Raihan Islam (RI)");
  console.log("  TEACHER (MAA)  : 01711000006  | Mr. Md. Al Azim (MAA)");
  console.log("  TEACHER (FRO)  : 01711000007  | Mrs. Farzana Rahman Omi (FRO)");
  console.log("  CR (1Y2S)      : 01722000001  | Md. Rakibul Islam");
  console.log("  CR (2Y1S)      : 01722000002  | Sadia Afrin Sultana");
  console.log("  CR (3Y1S)      : 01722000003  | Nusrat Jahan Mim");
  console.log("  CR (4Y1S)      : 01722000004  | Tanvir Ahmed Hossain");
  console.log("  CR (MSc)       : 01722000005  | Md. Mahmudul Hasan");
  console.log("================================================================\n");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
