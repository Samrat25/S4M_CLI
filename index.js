#!/usr/bin/env node
import chalk from "chalk";
import boxen from "boxen";
import terminalLink from "terminal-link";
import gradient from "gradient-string";
import cfonts from "cfonts";
import stripAnsi from "strip-ansi";

// Brand gradients
const primaryGradient = gradient(["#00D9FF", "#FF6B9D"]);

// ----------------------
// UTILITY HELPERS
// ----------------------

function getWidth()  { return Math.max(40, process.stdout.columns || 80); }
function getHeight() { return Math.max(10, process.stdout.rows    || 24); }

/** Centre a single-line string (may contain ANSI). */
function printCentered(str) {
  const pad = Math.max(0, Math.floor((getWidth() - stripAnsi(str).length) / 2));
  console.log(" ".repeat(pad) + str);
}

/**
 * Centre a multi-line block (e.g. a boxen box or cfonts output).
 * Pads every line by the same amount, derived from the widest visible line.
 */
function printBlockCentered(block) {
  const w     = getWidth();
  const lines  = block.split("\n");
  // Strip trailing empty line that cfonts often appends
  while (lines.length && stripAnsi(lines[lines.length - 1]).trim() === "") lines.pop();
  const maxLen = Math.max(...lines.map(l => stripAnsi(l).length));
  const pad    = Math.max(0, Math.floor((w - maxLen) / 2));
  lines.forEach(l => console.log(" ".repeat(pad) + l));
}

/** Word-wrap plain text to maxLen chars per line → string[]. */
function wordWrap(text, maxLen) {
  maxLen = Math.max(10, maxLen);
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (test.length <= maxLen) { cur = test; }
    else { if (cur) lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Clamp a desired box width so it never overflows the terminal. */
function safeBoxWidth(desired = 80, min = 36) {
  return Math.max(min, Math.min(desired, getWidth() - 4));
}

// ----------------------
// CFONTS HELPER
// ----------------------

/**
 * Try to render `text` with cfonts at `font`.
 * Renders left-aligned, measures actual pixel width, returns the string
 * ONLY if it fits within `maxW` columns.  Returns null otherwise.
 */
function tryFont(text, font, maxW, color = "#00D9FF") {
  try {
    const out   = cfonts.render(text, { font, align: "left", colors: [color], space: false });
    const lines = out.string.split("\n").filter(l => l.length);
    const wide  = Math.max(...lines.map(l => stripAnsi(l).length));
    return wide <= maxW ? out.string : null;
  } catch { return null; }
}

/**
 * Return the best cfonts rendering that fits, or null if nothing fits.
 * Candidates are tried largest → smallest.
 */
function bestFont(text, candidates, color = "#00D9FF") {
  const w = getWidth();
  const h = getHeight();
  for (const { font, minH } of candidates) {
    if (h < minH) continue;
    const s = tryFont(text, font, w, color);
    if (s) return s;
  }
  return null;
}

// Font candidates shared across headers and banners
const HEADER_FONTS  = [
  { font: "block", minH: 26 },
  { font: "tiny",  minH: 14 },
];

// ----------------------
// LOADING ANIMATION
// ----------------------
async function showLoader() {
  console.clear();
  const barWidth = Math.min(50, getWidth() - 20);
  printCentered(chalk.hex("#7FFF00").bold("Loading Portfolio"));
  console.log(""); console.log(""); console.log("");

  for (const pct of [10, 20, 30, 50, 90, 100]) {
    process.stdout.write("\x1B[2A\x1B[0J");
    const filled = Math.floor((pct / 100) * barWidth);
    printCentered(primaryGradient("█".repeat(filled) + "░".repeat(barWidth - filled)));
    printCentered(chalk.hex("#FF6B9D").bold(`${pct}%`));
    await new Promise(r => setTimeout(r, 200));
  }
  await new Promise(r => setTimeout(r, 400));
}

// ----------------------
// STATIC DATA
// ----------------------
const DATA = {
  projects: [
    { name: "DeFi Dashboard",       description: "Real-time cryptocurrency analytics platform with Web3 integration", live: "https://defi-dashboard.samrat.dev",  github: "https://github.com/samrat/defi-dashboard" },
    { name: "AI Content Generator", description: "Smart AI-powered content creation tool using GPT-4",                live: "https://ai-content.samrat.dev",       github: "https://github.com/samrat/ai-content"     },
    { name: "NFT Marketplace",      description: "Decentralized marketplace for digital assets",                      live: "https://nft-market.samrat.dev",       github: "https://github.com/samrat/nft-market"     },
    { name: "Web3 Portfolio",       description: "Interactive portfolio with blockchain integration",                  live: "https://samrat.dev",                  github: "https://github.com/samrat/portfolio"      },
  ],
  skills: [
    "React","Next.js","TypeScript","JavaScript",
    "Node.js","Express","Python","Django",
    "Solidity","Web3.js","Ethers.js","Smart Contracts",
    "TensorFlow","PyTorch","OpenAI API","LangChain",
    "MongoDB","PostgreSQL","Redis","Firebase",
    "Docker","AWS","CI/CD","Kubernetes",
    "Tailwind CSS","GraphQL","REST APIs",
  ],
  experience: [
    { role: "Senior Full Stack Developer", company: "TechCorp",      period: "2022 - Present", description: "Leading development of scalable web applications" },
    { role: "Blockchain Developer",        company: "CryptoStartup", period: "2021 - 2022",    description: "Built DeFi protocols and smart contracts"         },
    { role: "Full Stack Developer",        company: "WebAgency",     period: "2019 - 2021",    description: "Developed client projects using modern tech stack" },
  ],
  hackathons: [
    "🥇 ETHGlobal 2023 - 1st Place Best DeFi Project",
    "🥈 AI Hackathon 2023 - 2nd Place Innovation Award",
    "🥉 Web3 Summit 2022 - 3rd Place Best Smart Contract",
    "🏆 DevFest 2022 - Winner Best Overall Project",
  ],
  education: [
    "B.Tech in Computer Science",
    "Tech University | 2015-2019",
    "CGPA: 8.9/10",
  ],
};

// ----------------------
// STATE
// ----------------------
let currentTab  = 0;
const tabs      = ["HOME", "Skills", "Experience", "Projects", "Terminal"];
let terminalMode = false;

// ----------------------
// NAVBAR
// ----------------------
function drawNavbar() {
  let nav = "[ ";
  tabs.forEach((t, i) => {
    nav += i === currentTab ? chalk.hex("#00D9FF").bold(t) : chalk.gray(t);
    if (i < tabs.length - 1) nav += " ]    [ ";
  });
  nav += " ]";
  printCentered(nav);
  console.log("");
}

// ----------------------
// SECTION HEADER
// ----------------------
function drawHeader(text) {
  const rendered = bestFont(text, HEADER_FONTS);
  if (rendered) { printBlockCentered(rendered); }
  else          { printCentered(chalk.hex("#00D9FF").bold(`══ ${text} ══`)); console.log(""); }
}

// ----------------------
// RENDER HOME
// ----------------------
function renderHome() {
  const w = getWidth();

  // ── Banner ──
  const banner = bestFont("SAMRAT", HEADER_FONTS);
  if (banner) { printBlockCentered(banner); }
  else        { printCentered(primaryGradient("[ SAMRAT ]")); console.log(""); }

  // ── Tagline ──
  const long  = "Full Stack Developer | Web3 Builder | AI Enthusiast";
  const short = "FS Dev | Web3 | AI";
  printCentered(chalk.hex("#C792EA").italic(long.length <= w - 4 ? long : short));
  console.log("");

  // ── About box ──
  const bw       = safeBoxWidth(80, 36);
  const contentW = Math.max(10, bw - 6);
  const aboutText = "I'm Samrat 👋 - a confident, creative developer who builds things that actually matter. I turn ideas into reality with code, specializing in full-stack development, Web3, and AI. When I'm not coding, I'm exploring new technologies and pushing boundaries. My philosophy: Don't just use tech, bend it to your will.";
  const wrapped  = wordWrap(aboutText, contentW).map(l => chalk.white(l)).join("\n");

  printBlockCentered(boxen(wrapped, { padding: 1, borderStyle: "round", borderColor: "#00D9FF", width: bw }));
  console.log("");

  // ── Connect box ──
  const cbw      = safeBoxWidth(60, 36);
  const cContentW = Math.max(10, cbw - 6);
  const hdr      = chalk.hex("#00D9FF").bold("CONNECT WITH ME");
  const hPad     = Math.max(0, Math.floor((cContentW - stripAnsi(hdr).length) / 2));

  const connectLines = [
    " ".repeat(hPad) + hdr, "",
    chalk.hex("#FF6B9D")("📧 Email:    ") + terminalLink(chalk.white("samrat@example.com"), "mailto:samrat@example.com"),
    chalk.hex("#00D9FF")("🌐 Web:      ") + terminalLink(chalk.white("samrat.dev"),         "https://samrat.dev"),
    chalk.hex("#7FFF00")("🐙 Github:   ") + terminalLink(chalk.white("samrat"),             "https://github.com/samrat"),
    chalk.hex("#C792EA")("💼 LinkedIn: ") + terminalLink(chalk.white("samrat"),             "https://linkedin.com/in/samrat"),
    chalk.hex("#FF6B9D")("🐦 X:        ") + terminalLink(chalk.white("samrat"),             "https://x.com/samrat"),
  ];
  printBlockCentered(boxen(connectLines.join("\n"), { padding: 1, borderStyle: "round", borderColor: "#FF6B9D", width: cbw }));
}

// ----------------------
// RENDER SKILLS
// ----------------------
function renderSkills() {
  drawHeader("SKILLS");

  const bw       = safeBoxWidth(100, 36);
  const contentW = Math.max(10, bw - 6);
  const cols     = contentW >= 70 ? 4 : contentW >= 50 ? 3 : contentW >= 30 ? 2 : 1;
  const colW     = Math.floor(contentW / cols);

  const rows = Math.ceil(DATA.skills.length / cols);
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const items = DATA.skills.slice(r * cols, (r + 1) * cols);
    grid.push(items.map(s => {
      const max   = colW - 3;
      const label = s.length > max ? s.substring(0, max - 1) + "…" : s.padEnd(max);
      return chalk.hex("#FF6B9D")("▸ ") + chalk.hex("#00D9FF")(label);
    }).join("  "));
  }

  printBlockCentered(boxen(grid.join("\n"), { padding: 1, borderStyle: "round", borderColor: "#FF6B9D", width: bw }));
}

// ----------------------
// RENDER EXPERIENCE
// ----------------------
function renderExperience() {
  drawHeader("EXPERIENCE");

  const bw       = safeBoxWidth(100, 36);
  const contentW = Math.max(10, bw - 6);

  const content = DATA.experience.map(item => {
    const role    = chalk.hex("#00D9FF").bold("▸ " + item.role);
    const company = chalk.hex("#FF6B9D")(item.company) + chalk.gray(" • " + item.period);
    const desc    = wordWrap(item.description, contentW - 2).map(l => chalk.gray("  " + l)).join("\n");
    return role + "\n  " + company + "\n" + desc;
  }).join("\n\n");

  printBlockCentered(boxen(content, { padding: 1, borderStyle: "round", borderColor: "#FF6B9D", width: bw }));
}

// ----------------------
// RENDER PROJECTS
// ----------------------
function renderProjects() {
  drawHeader("PROJECTS");

  const bw       = safeBoxWidth(100, 36);
  const contentW = Math.max(10, bw - 6);

  const content = DATA.projects.map(item => {
    const name  = chalk.hex("#00D9FF").bold("▸ " + item.name);
    const desc  = wordWrap(item.description, contentW - 2).map(l => chalk.gray("  " + l)).join("\n");
    const links = `  ${chalk.hex("#7FFF00")("🌐")} ${terminalLink(chalk.hex("#FF6B9D")("Live"), item.live)}  ${chalk.gray("│")}  ${chalk.hex("#7FFF00")("🐙")} ${terminalLink(chalk.hex("#FF6B9D")("GitHub"), item.github)}`;
    return name + "\n" + desc + "\n" + links;
  }).join("\n\n");

  printBlockCentered(boxen(content, { padding: 1, borderStyle: "round", borderColor: "#FF6B9D", width: bw }));
}

// ----------------------
// RENDER TERMINAL
// ----------------------
function renderTerminal() {
  drawHeader("TERMINAL");
  printCentered(chalk.hex("#7FFF00")("Terminal mode — Type commands to navigate"));
  console.log("");

  const bw = safeBoxWidth(80, 36);
  const cmds = [
    chalk.hex("#00D9FF").bold("Available Commands:"), "",
    chalk.hex("#FF6B9D")("▸ ") + chalk.hex("#00D9FF")("home      ") + chalk.gray("- View home page"),
    chalk.hex("#FF6B9D")("▸ ") + chalk.hex("#00D9FF")("skills    ") + chalk.gray("- View skills"),
    chalk.hex("#FF6B9D")("▸ ") + chalk.hex("#00D9FF")("experience") + chalk.gray("- View experience"),
    chalk.hex("#FF6B9D")("▸ ") + chalk.hex("#00D9FF")("projects  ") + chalk.gray("- View projects"),
    chalk.hex("#FF6B9D")("▸ ") + chalk.hex("#00D9FF")("hackathons") + chalk.gray("- View hackathons"),
    chalk.hex("#FF6B9D")("▸ ") + chalk.hex("#00D9FF")("education ") + chalk.gray("- View education"),
    chalk.hex("#FF6B9D")("▸ ") + chalk.hex("#00D9FF")("clear     ") + chalk.gray("- Clear terminal"), "",
    chalk.gray("Press ESC to exit terminal mode"),
  ];

  printBlockCentered(boxen(cmds.join("\n"), { padding: 1, borderStyle: "round", borderColor: "#FF6B9D", width: bw }));
  console.log("");

  if (!terminalMode) { terminalMode = true; startTerminalInput(); }
}

// ----------------------
// TERMINAL I/O
// ----------------------
function startTerminalInput() {
  const pad = Math.max(0, Math.floor((getWidth() - 60) / 2));
  process.stdout.write(" ".repeat(pad) + chalk.hex("#FF6B9D").bold("❯ "));
}

function handleTerminalCommand(cmd) {
  const navMap = { home: 0, skills: 1, experience: 2, projects: 3 };
  if (cmd in navMap)   { currentTab = navMap[cmd]; terminalMode = false; render(); return; }
  if (cmd === "clear") { terminalMode = false; render(); return; }
  if (cmd === "")      { startTerminalInput(); return; }

  if (cmd === "hackathons" || cmd === "education") {
    const items = cmd === "hackathons" ? DATA.hackathons : DATA.education;
    const label = cmd === "hackathons" ? "HACKATHONS" : "EDUCATION";
    clearScreen(); drawNavbar(); drawHeader(label);

    const bw      = safeBoxWidth(75, 36);
    const content = items.map(i => chalk.hex("#FF6B9D")("▸ ") + chalk.white(i)).join("\n");
    printBlockCentered(boxen(content, { padding: 1, borderStyle: "round", borderColor: "#FF6B9D", width: bw }));
    console.log("");
    printCentered(chalk.gray("Press ESC to return to terminal"));
    return;
  }

  printCentered(chalk.hex("#FF6B9D")(`Command '${cmd}' not found. Press ESC or type a valid command.`));
  console.log("");
  startTerminalInput();
}

// ----------------------
// RENDER / CLEAR
// ----------------------
function clearScreen() {
  process.stdout.write("\x1B[2J\x1B[3J\x1B[H");
  console.clear();
}

function render() {
  clearScreen();
  drawNavbar();
  switch (currentTab) {
    case 0: renderHome();       break;
    case 1: renderSkills();     break;
    case 2: renderExperience(); break;
    case 3: renderProjects();   break;
    case 4: renderTerminal();   return;
  }
  console.log("");
  printCentered(chalk.gray("Tab: Navigate    Ctrl+C: Exit"));
}

// ----------------------
// KEYBOARD
// ----------------------
let inputBuffer = "";
process.stdin.setRawMode(true);
process.stdin.resume();
process.stdin.setEncoding("utf8");

process.stdin.on("data", key => {
  if (key === "\u0003") {                       // Ctrl+C
    clearScreen();
    const bye = bestFont("GOODBYE", HEADER_FONTS, "#FF6B9D");
    if (bye) printBlockCentered(bye);
    else     printCentered(chalk.hex("#FF6B9D").bold("[ GOODBYE ]"));
    console.log("");
    printCentered(chalk.hex("#00D9FF")("Thanks for visiting! 👋"));
    console.log("");
    process.exit();
  }

  if (key === "\u001b") {                       // ESC
    if (terminalMode) { inputBuffer = ""; terminalMode = false; render(); }
    return;
  }

  if (terminalMode && currentTab === 4) {
    if (key === "\r" || key === "\n") {
      process.stdout.write("\n");
      const cmd = inputBuffer.trim().toLowerCase();
      inputBuffer = "";
      handleTerminalCommand(cmd);
    } else if (key === "\u007f" || key === "\b") {
      if (inputBuffer.length > 0) { inputBuffer = inputBuffer.slice(0, -1); process.stdout.write("\b \b"); }
    } else if (key >= " " && key <= "~") {
      inputBuffer += key;
      process.stdout.write(key);
    }
    return;
  }

  if (key === "\t" && !terminalMode) {
    currentTab = (currentTab + 1) % tabs.length;
    inputBuffer = "";
    render();
  }
});

// ----------------------
// RESIZE
// ----------------------
let resizeTimer; let resizing = false;
process.stdout.on("resize", () => {
  if (resizing) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    resizing = true;
    if (terminalMode) inputBuffer = "";
    render();
    setTimeout(() => { resizing = false; }, 200);
  }, 150);
});

// ----------------------
// INIT
// ----------------------
(async () => { await showLoader(); render(); })();