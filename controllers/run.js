/**
 * POST /api/v1/run   { language, code, input }  ->  { output, error }
 *
 * The frontend used to call https://api.codex.jaagrav.in directly; that
 * service is gone, so code is now executed through a runner configured here.
 * Pick ONE provider in .env:
 *
 *   PISTON_URL=http://localhost:2000/api/v2/execute     (self-hosted Piston, free)
 *   JDOODLE_CLIENT_ID=...  JDOODLE_CLIENT_SECRET=...    (jdoodle.com API, free tier)
 *   JUDGE0_URL=https://judge0-ce.p.rapidapi.com  JUDGE0_KEY=...   (Judge0 / RapidAPI)
 *
 * `language` uses the short codes the frontend already sends:
 *   py, java, cpp, c, go, cs, js
 */
const { getBearerToken } = require("../utils/verifyToken");
const jwt = require("jsonwebtoken");

const LANGS = {
  py: { piston: "python", jdoodle: "python3", judge0: 71 },
  java: { piston: "java", jdoodle: "java", judge0: 62 },
  cpp: { piston: "c++", jdoodle: "cpp17", judge0: 54 },
  c: { piston: "c", jdoodle: "c", judge0: 50 },
  go: { piston: "go", jdoodle: "go", judge0: 60 },
  cs: { piston: "csharp", jdoodle: "csharp", judge0: 51 },
  js: { piston: "javascript", jdoodle: "nodejs", judge0: 63 },
};
// also accept the subject names used in the UI
const ALIASES = {
  python: "py", "c++": "cpp", "c sharp": "cs", csharp: "cs", "c#": "cs",
  "go lang": "go", golang: "go", "node js": "js", nodejs: "js", javascript: "js",
};

const TIMEOUT_MS = Number(process.env.RUNNER_TIMEOUT_MS || 20000);

const postJson = async (url, body, headers = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await r.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      data = { message: text };
    }
    if (!r.ok) {
      throw new Error(
        `Code runner responded ${r.status}: ${data.message || data.error || text}`.slice(0, 300)
      );
    }
    return data;
  } catch (e) {
    if (e.name === "AbortError") throw new Error("Code execution timed out");
    throw e;
  } finally {
    clearTimeout(timer);
  }
};

const runPiston = async (lang, code, input) => {
  const data = await postJson(process.env.PISTON_URL, {
    language: lang.piston,
    version: "*",
    files: [{ content: code }],
    stdin: input,
  });
  const compileErr = data.compile && data.compile.code ? data.compile.stderr || data.compile.output : "";
  const run = data.run || {};
  return {
    output: run.stdout || "",
    error: compileErr || (run.code ? run.stderr || run.output || "Runtime error" : run.stderr || ""),
  };
};

const runJdoodle = async (lang, code, input) => {
  const data = await postJson("https://api.jdoodle.com/v1/execute", {
    clientId: process.env.JDOODLE_CLIENT_ID,
    clientSecret: process.env.JDOODLE_CLIENT_SECRET,
    script: code,
    stdin: input,
    language: lang.jdoodle,
    versionIndex: "0",
  });
  if (data.error) return { output: "", error: String(data.error) };
  // jdoodle mixes stderr into output; a non-zero status code means failure
  const failed = data.statusCode && Number(data.statusCode) !== 200;
  return failed
    ? { output: "", error: data.output || "Execution failed" }
    : { output: data.output || "", error: "" };
};

const runJudge0 = async (lang, code, input) => {
  const base = process.env.JUDGE0_URL.replace(/\/$/, "");
  const headers = {};
  if (process.env.JUDGE0_KEY) {
    headers["X-RapidAPI-Key"] = process.env.JUDGE0_KEY;
    headers["X-RapidAPI-Host"] = new URL(base).host;
    headers["X-Auth-Token"] = process.env.JUDGE0_KEY;
  }
  const data = await postJson(
    `${base}/submissions?base64_encoded=false&wait=true`,
    { source_code: code, language_id: lang.judge0, stdin: input },
    headers
  );
  return {
    output: data.stdout || "",
    error: data.compile_output || data.stderr || (data.status && data.status.id > 4 ? data.status.description : "") || "",
  };
};

const runCode = async (req, res) => {
  // only logged in users may execute code
  const token = getBearerToken(req);
  try {
    if (!token) throw new Error();
    jwt.verify(token, process.env.JWT_SECRET);
  } catch (e) {
    return res.status(401).json({ msg: "Please login again to run code" });
  }

  const { code, input } = req.body || {};
  let language = String((req.body || {}).language || "").trim().toLowerCase();
  language = ALIASES[language] || language;
  const lang = LANGS[language];
  if (!lang) {
    return res.status(400).json({ msg: `Unsupported language "${language}"`, output: "", error: `Unsupported language "${language}"` });
  }
  if (!code || !String(code).trim()) {
    return res.status(400).json({ msg: "Please write some code first", output: "", error: "Please write some code first" });
  }

  let runner;
  if (process.env.PISTON_URL) runner = runPiston;
  else if (process.env.JDOODLE_CLIENT_ID && process.env.JDOODLE_CLIENT_SECRET) runner = runJdoodle;
  else if (process.env.JUDGE0_URL) runner = runJudge0;
  else {
    const msg =
      "Code runner is not configured on the server. Set PISTON_URL, JDOODLE_CLIENT_ID/SECRET or JUDGE0_URL in the backend .env";
    return res.status(503).json({ msg, output: "", error: msg });
  }

  try {
    const stdin = input === undefined || input === null ? "" : String(input);
    const result = await runner(lang, String(code), stdin);
    res.json(result);
  } catch (e) {
    console.error("[run]", e.message);
    res.status(502).json({ msg: e.message, output: "", error: e.message });
  }
};

module.exports = { runCode };
