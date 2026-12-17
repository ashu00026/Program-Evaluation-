/**
 * Adds realistic dummy data for demos / testing:
 *   - CSE department, semester 3, sections A and B
 *   - 5 teachers, each teaching one subject to both sections
 *   - 24 students (12 per section)
 *   - 6 coding questions per subject, with real test cases
 *   - a result sheet for every student x subject, with varied marks
 *
 *   npm run seed:dummy            add the data (safe to run again, skips what exists)
 *   npm run seed:dummy -- --clean remove everything this script added
 *
 * All dummy users have emails ending in "@panicodes.demo", so they are easy to
 * spot and remove. Existing (non-dummy) data is never modified.
 *
 * Logins (role passwords are shared per role, see `npm run seed`):
 *   teacher  anita.rao@panicodes.demo   / staff
 *   student  rahul.verma@panicodes.demo / student
 *   admin    hod_cse@gmail.com          / admin   (created if missing)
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

const DOMAIN = "panicodes.demo";
const DEPARTMENT = "CSE";
const SEMESTER = 3;
const SECTIONS = ["A", "B"];
const PASSWORDS_RECORD_ID = "63d8ff2a763e582eb05f6bd8";

const log = (...a) => console.log("[dummy]", ...a);

// ---------------------------------------------------------------- teachers
const TEACHERS = [
  { name: "Anita Rao", id: "CSE101", subject: "PYTHON" },
  { name: "Vikram Sethi", id: "CSE102", subject: "JAVA" },
  { name: "Meera Iyer", id: "CSE103", subject: "C" },
  { name: "Arjun Nair", id: "CSE104", subject: "CPP" },
  { name: "Kavya Menon", id: "CSE105", subject: "DATA STRUCTURES" },
];

// ---------------------------------------------------------------- students
const STUDENT_NAMES = {
  A: [
    "Rahul Verma", "Priya Sharma", "Aditya Kumar", "Sneha Reddy",
    "Karan Mehta", "Ananya Gupta", "Rohan Das", "Ishita Singh",
    "Varun Joshi", "Pooja Nair", "Siddharth Rao", "Neha Patel",
  ],
  B: [
    "Amit Chauhan", "Divya Menon", "Harsh Agarwal", "Kriti Bansal",
    "Manish Yadav", "Nikita Jain", "Pranav Kulkarni", "Riya Kapoor",
    "Sahil Malhotra", "Tanvi Desai", "Uday Bhat", "Zoya Khan",
  ],
};

// ---------------------------------------------------------------- questions
// Language independent problems: read from stdin, print to stdout.
const PROBLEMS = {
  sum: {
    statement: "Read two integers a and b separated by a space and print their sum.",
    cases: [["2 3", "5"], ["10 -4", "6"], ["0 0", "0"], ["123 877", "1000"], ["-5 -7", "-12"]],
  },
  factorial: {
    statement: "Read an integer n (0 <= n <= 12) and print n! (the factorial of n).",
    cases: [["5", "120"], ["0", "1"], ["1", "1"], ["7", "5040"], ["10", "3628800"]],
  },
  evenOdd: {
    statement: "Read an integer n and print EVEN if it is even, otherwise print ODD.",
    cases: [["4", "EVEN"], ["7", "ODD"], ["0", "EVEN"], ["-3", "ODD"], ["100", "EVEN"]],
  },
  palindromeNumber: {
    statement: "Read a non-negative integer n and print YES if it is a palindrome, otherwise NO.",
    cases: [["121", "YES"], ["123", "NO"], ["7", "YES"], ["1221", "YES"], ["10", "NO"]],
  },
  fibonacci: {
    statement: "Read an integer n (1 <= n <= 40) and print the n-th Fibonacci number, where F(1) = 1 and F(2) = 1.",
    cases: [["1", "1"], ["2", "1"], ["10", "55"], ["20", "6765"], ["30", "832040"]],
  },
  prime: {
    statement: "Read an integer n (n >= 1) and print PRIME if it is a prime number, otherwise NOT PRIME.",
    cases: [["2", "PRIME"], ["15", "NOT PRIME"], ["17", "PRIME"], ["1", "NOT PRIME"], ["97", "PRIME"]],
  },
  reverseString: {
    statement: "Read a single word and print it reversed.",
    cases: [["hello", "olleh"], ["a", "a"], ["panicodes", "sedocinap"], ["racecar", "racecar"]],
  },
  countVowels: {
    statement: "Read a single lowercase word and print the number of vowels (a, e, i, o, u) in it.",
    cases: [["hello", "2"], ["sky", "0"], ["education", "5"], ["programming", "3"]],
  },
  gcd: {
    statement: "Read two positive integers a and b and print their greatest common divisor.",
    cases: [["12 18", "6"], ["7 13", "1"], ["100 75", "25"], ["9 9", "9"], ["48 180", "12"]],
  },
  digitSum: {
    statement: "Read a non-negative integer n and print the sum of its digits.",
    cases: [["123", "6"], ["0", "0"], ["9999", "36"], ["1005", "6"]],
  },
  maxOfArray: {
    statement: "The first line has n. The second line has n integers. Print the largest of them.",
    cases: [["5\n1 9 3 7 2", "9"], ["3\n-1 -5 -3", "-1"], ["1\n42", "42"], ["4\n8 8 8 8", "8"]],
  },
  sortArray: {
    statement: "The first line has n. The second line has n integers. Print them in ascending order separated by spaces.",
    cases: [["5\n5 3 1 4 2", "1 2 3 4 5"], ["3\n10 -2 7", "-2 7 10"], ["1\n9", "9"], ["4\n2 2 1 1", "1 1 2 2"]],
  },
  binarySearch: {
    statement: "First line: n and x. Second line: n sorted integers. Print the 0-based index of x, or -1 if it is not present.",
    cases: [["5 7\n1 3 5 7 9", "3"], ["4 2\n1 3 5 7", "-1"], ["1 4\n4", "0"], ["6 1\n1 2 3 4 5 6", "0"]],
  },
  balancedBrackets: {
    statement: "Read a string of brackets ()[]{} and print YES if it is balanced, otherwise NO.",
    cases: [["()[]{}", "YES"], ["([)]", "NO"], ["{[()]}", "YES"], ["((", "NO"], ["", "YES"]],
  },
  secondLargest: {
    statement: "The first line has n (n >= 2). The second line has n distinct integers. Print the second largest.",
    cases: [["5\n4 9 1 7 3", "7"], ["2\n1 2", "1"], ["4\n-1 -2 -3 -4", "-2"]],
  },
};

const SUBJECT_PROBLEMS = {
  PYTHON: ["sum", "evenOdd", "reverseString", "countVowels", "palindromeNumber", "fibonacci"],
  JAVA: ["sum", "factorial", "prime", "gcd", "digitSum", "maxOfArray"],
  C: ["evenOdd", "factorial", "digitSum", "palindromeNumber", "gcd", "prime"],
  CPP: ["maxOfArray", "sortArray", "secondLargest", "fibonacci", "reverseString", "binarySearch"],
  "DATA STRUCTURES": ["maxOfArray", "sortArray", "binarySearch", "balancedBrackets", "secondLargest", "countVowels"],
};

// ---------------------------------------------------------------- helpers
// deterministic pseudo random, so re-running gives the same marks
let seed = 20261217;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const slug = (name) => name.toLowerCase().replace(/[^a-z]+/g, ".");
const emailFor = (name) => `${slug(name)}@${DOMAIN}`;

/** Builds the 19 slot result array the app uses:
 *  [0..14] marks per question (out of 15), [15] average, [16] augmented (<=5),
 *  [17] extra (<=5), [18] grand total */
const buildResults = (skill, questionCount) => {
  const arr = new Array(19).fill(0);
  for (let q = 0; q < questionCount; q++) {
    // later questions are harder; strong students solve more
    const attempted = rand() < 0.35 + skill * 0.7 - q * 0.07;
    if (!attempted) continue;
    const totalCases = 5;
    const passed = Math.max(1, Math.min(totalCases, Math.round(totalCases * (skill + (rand() - 0.5) * 0.5))));
    arr[q] = Math.max(1, Math.ceil(passed * (15 / totalCases)));
  }
  const total = arr.slice(0, 15).reduce((a, b) => a + b, 0);
  arr[15] = questionCount ? Number((total / questionCount).toFixed(2)) : 0;
  arr[16] = rand() < 0.6 ? Math.round(rand() * 5) : 0;
  arr[17] = 0;
  arr[18] = Math.ceil(arr[15] + arr[16] + arr[17]);
  return arr;
};

// ---------------------------------------------------------------- clean
const clean = async () => {
  const emailRe = new RegExp(`@${DOMAIN.replace(".", "\\.")}$`);
  const students = await studentDatabase.find({ email: emailRe }, { studentId: 1 });
  const ids = students.map((s) => s.studentId);
  const r1 = await resultsDatabase.deleteMany({ studentid: { $in: ids }, department: DEPARTMENT });
  const r2 = await studentDatabase.deleteMany({ email: emailRe });
  const r3 = await staffDatabase.deleteMany({ email: emailRe });
  const r4 = await subjectsDatabase.deleteMany({
    department: DEPARTMENT,
    name: { $in: TEACHERS.map((t) => t.name) },
  });
  const r5 = await questionsDatabase.deleteMany({
    department: DEPARTMENT,
    semester: SEMESTER,
    subject: { $in: Object.keys(SUBJECT_PROBLEMS) },
  });
  log(
    `removed ${r2.deletedCount} students, ${r3.deletedCount} teachers, ${r4.deletedCount} class assignments, ` +
      `${r5.deletedCount} questions, ${r1.deletedCount} result sheets`
  );
};

// ---------------------------------------------------------------- seed
const ensurePasswords = async () => {
  const existing =
    (await passwordsDatabase.findById(PASSWORDS_RECORD_ID)) || (await passwordsDatabase.findOne({}));
  if (existing) return;
  await passwordsDatabase.create({
    _id: PASSWORDS_RECORD_ID,
    adminPass: process.env.SEED_ADMIN_PASS || "admin",
    staffPass: process.env.SEED_STAFF_PASS || "staff",
    studentPass: process.env.SEED_STUDENT_PASS || "student",
    jwtSecret: process.env.JWT_SECRET || "jwtSecret",
  });
  log("created role passwords (admin / staff / student)");
};

const add = async () => {
  await ensurePasswords();
  const counts = { admins: 0, teachers: 0, classes: 0, students: 0, questions: 0, results: 0 };

  // admin for the department
  if (!(await adminsDatabase.findOne({ department: DEPARTMENT }))) {
    await adminsDatabase.create({
      name: "hod",
      email: "hod_cse@gmail.com",
      id: "100311",
      mobileNumber: 7000000001,
      department: DEPARTMENT,
    });
    counts.admins++;
  }

  // teachers + class assignments
  let phone = 7100000000;
  for (const t of TEACHERS) {
    phone++;
    const email = emailFor(t.name);
    if (!(await staffDatabase.findOne({ email }))) {
      if (await staffDatabase.findOne({ id: t.id })) {
        throw new Error(`staff id ${t.id} is already used by someone else; change it in this script`);
      }
      await staffDatabase.create({ name: t.name, id: t.id, email, mobileNumber: phone, department: DEPARTMENT });
      counts.teachers++;
    }
    for (const section of SECTIONS) {
      const filter = { name: t.name, department: DEPARTMENT, "details.semester": SEMESTER, "details.section": section };
      const rec = await subjectsDatabase.findOne(filter);
      if (!rec) {
        await subjectsDatabase.create({
          name: t.name,
          department: DEPARTMENT,
          details: { semester: SEMESTER, section, subjects: [t.subject] },
        });
        counts.classes++;
      } else if (!rec.details.subjects.includes(t.subject)) {
        rec.details.subjects.push(t.subject);
        await rec.save();
        counts.classes++;
      }
    }
  }

  // questions
  for (const [subject, keys] of Object.entries(SUBJECT_PROBLEMS)) {
    for (let i = 0; i < keys.length; i++) {
      const problemName = `EXP${i + 1}`;
      const exists = await questionsDatabase.findOne({ subject, semester: SEMESTER, department: DEPARTMENT, problemName });
      if (exists) continue;
      const p = PROBLEMS[keys[i]];
      await questionsDatabase.create({
        problemName,
        questionNumber: i + 1,
        problemStatement: p.statement,
        sampleInput: p.cases[0][0],
        sampleOutput: p.cases[0][1],
        testCases: p.cases.map(([input, output]) => ({ input, output })),
        testCasesCount: p.cases.length,
        subject,
        semester: SEMESTER,
        department: DEPARTMENT,
      });
      counts.questions++;
    }
  }

  // students + result sheets
  let studentPhone = 7200000000;
  for (const section of SECTIONS) {
    const names = STUDENT_NAMES[section];
    for (let i = 0; i < names.length; i++) {
      studentPhone++;
      const name = names[i];
      const email = emailFor(name);
      const studentId = (section === "A" ? 3100 : 3200) + i + 1;
      let student = await studentDatabase.findOne({ email });
      if (!student) {
        if (await studentDatabase.findOne({ studentId })) {
          throw new Error(`student id ${studentId} is already used by someone else; change it in this script`);
        }
        student = await studentDatabase.create({
          studentId,
          name,
          semester: SEMESTER,
          section,
          email,
          mobileNumber: studentPhone,
          department: DEPARTMENT,
        });
        counts.students++;
      }
      // a stable "skill" per student between 0.35 and 0.95
      const skill = 0.35 + ((i * 37 + (section === "A" ? 52 : 29)) % 60) / 100;
      for (const t of TEACHERS) {
        const subjectName = t.subject;
        const hasSheet = await resultsDatabase.findOne({ studentid: student.studentId, subjectName });
        if (hasSheet) continue;
        await resultsDatabase.create({
          studentid: student.studentId,
          studentName: student.name,
          semester: SEMESTER,
          section,
          department: DEPARTMENT,
          subjectName,
          results: buildResults(skill, SUBJECT_PROBLEMS[subjectName].length),
        });
        counts.results++;
      }
    }
  }

  log("added:", counts);
  log("try:  teacher anita.rao@panicodes.demo / staff");
  log("      student rahul.verma@panicodes.demo / student");
  log("      admin   hod_cse@gmail.com / admin");
};

const main = async () => {
  await connectDB(process.env.URL || process.env.MONGO_URI);
  if (process.argv.includes("--clean")) await clean();
  else await add();
};

main()
  .catch((e) => {
    console.error("[dummy] failed:", e.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
