/**
 * Idempotent seed: makes sure the role passwords and the demo accounts shown on
 * the login page exist. Safe to run many times - it never overwrites or deletes
 * existing data (it only creates what is missing).
 *
 *   npm run seed
 *
 * Role passwords (shared by every user of that role) default to
 *   student / staff / admin
 * and can be changed with SEED_STUDENT_PASS, SEED_STAFF_PASS, SEED_ADMIN_PASS
 * *before the first seed* of a new database.
 */
require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../db/connect");
const {
  studentDatabase,
  staffDatabase,
  resultsDatabase,
  subjectsDatabase,
  questionsDatabase,
  passwordsDatabase,
  adminsDatabase,
} = require("../model/schema");

const PASSWORDS_RECORD_ID = "63d8ff2a763e582eb05f6bd8";

const DEMO = {
  department: "IT",
  semester: 5,
  section: "A",
  subject: "PROGRAMING",
  admin: { name: "hod", email: "hod_it@gmail.com", id: "100121", mobileNumber: 9000000001 },
  staff: { name: "smith", email: "smith@gmail.com", id: "10001", mobileNumber: 9000000002 },
  student: { name: "dinesh", email: "dinesh@gmail.com", studentId: 1201, mobileNumber: 9000000003 },
};

const log = (...a) => console.log("[seed]", ...a);

const run = async () => {
  await connectDB(process.env.URL || process.env.MONGO_URI);
  log("connected");

  // 1. role passwords
  const existing =
    (await passwordsDatabase.findById(PASSWORDS_RECORD_ID)) ||
    (await passwordsDatabase.findOne({}));
  if (existing) {
    log("role passwords already configured (left unchanged)");
  } else {
    await passwordsDatabase.create({
      _id: PASSWORDS_RECORD_ID,
      adminPass: process.env.SEED_ADMIN_PASS || "admin",
      staffPass: process.env.SEED_STAFF_PASS || "staff",
      studentPass: process.env.SEED_STUDENT_PASS || "student",
      jwtSecret: process.env.JWT_SECRET || "jwtSecret",
    });
    log("created role passwords");
  }

  const { department, semester, section, subject } = DEMO;

  // 2. admin
  if (!(await adminsDatabase.findOne({ email: DEMO.admin.email }))) {
    await adminsDatabase.create({ ...DEMO.admin, department });
    log("created demo admin", DEMO.admin.email);
  }

  // 3. teacher (staff)
  if (!(await staffDatabase.findOne({ email: DEMO.staff.email }))) {
    await staffDatabase.create({ ...DEMO.staff, department });
    log("created demo teacher", DEMO.staff.email);
  }

  // 4. class (subject assigned to teacher for a semester/section)
  const subjectRecord = await subjectsDatabase.findOne({
    name: DEMO.staff.name,
    department,
    "details.semester": semester,
    "details.section": section,
  });
  if (!subjectRecord) {
    await subjectsDatabase.create({
      name: DEMO.staff.name,
      department,
      details: { semester, section, subjects: [subject] },
    });
    log("assigned", subject, "to", DEMO.staff.name);
  } else if (!subjectRecord.details.subjects.includes(subject)) {
    subjectRecord.details.subjects.push(subject);
    await subjectRecord.save();
    log("assigned", subject, "to", DEMO.staff.name);
  }

  // 5. student in that class
  if (!(await studentDatabase.findOne({ email: DEMO.student.email }))) {
    await studentDatabase.create({ ...DEMO.student, semester, section, department });
    log("created demo student", DEMO.student.email);
  }
  const student = await studentDatabase.findOne({ email: DEMO.student.email });
  if (
    !(await resultsDatabase.findOne({
      studentid: student.studentId,
      subjectName: subject,
    }))
  ) {
    await resultsDatabase.create({
      studentid: student.studentId,
      studentName: student.name,
      semester: student.semester,
      section: student.section,
      department: student.department,
      subjectName: subject,
      results: new Array(19).fill(0),
    });
    log("created result sheet for", student.name);
  }

  // 6. one sample question so the student has something to solve
  const anyQuestion = await questionsDatabase.findOne({ subject, semester, department });
  if (!anyQuestion) {
    await questionsDatabase.create({
      problemName: "EXP1",
      questionNumber: 1,
      problemStatement:
        "Read two integers a and b from input and print their sum.",
      sampleInput: "2 3",
      sampleOutput: "5",
      testCases: [
        { input: "2 3", output: "5" },
        { input: "10 -4", output: "6" },
      ],
      testCasesCount: 2,
      subject,
      semester,
      department,
    });
    log("created sample question EXP1");
  }

  log("done");
};

run()
  .catch((e) => {
    console.error("[seed] failed:", e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
