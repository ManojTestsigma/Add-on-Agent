// api/narrative-pptx.js
// POST { accountName, repName, narrative: { execSummary, problemStatement, challenges, whyNow, whyTestsigma, roi, nextSteps } }
// Returns merged .pptx: static-intro + dynamic slides + static-outro

import PptxGenJS from "pptxgenjs";
import JSZip from "jszip";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

const ASSETS = join(process.cwd(), "api", "assets");

// ── Design system ──────────────────────────────────────────────────────────
const DS = {
  CYAN: "1EDC96", PINK: "F472B6", WHITE: "FFFFFF",
  ERROR_RED: "EF4444", WARNING: "FBBF24", MUTED: "94A3B8",
  BORDER_GRAY: "475569", BG: "060C18", CARD_BG: "1E293B",
  SOLID_CARD: "0F172A", FONT: "Inter",
};

// Load logo as base64
let LOGO_DATA = null;
try {
  const p = join(ASSETS, "testsigma-logo-white.png");
  if (existsSync(p)) LOGO_DATA = "data:image/png;base64," + readFileSync(p).toString("base64");
} catch {}

// ── PPTX merge helper ──────────────────────────────────────────────────────
// Merges multiple PPTX buffers into one by copying slide XML + media
async function mergePptxBuffers(buffers) {
  // Load all zips
  const zips = await Promise.all(buffers.map(b => JSZip.loadAsync(b)));

  // Use first zip as base
  const base = zips[0];
  const basePr = await base.file("ppt/presentation.xml").async("string");

  // Parse slide count in base
  let slideCount = (basePr.match(/<p:sldId /g) || []).length;
  let relCount   = 0;

  // Get base relationships
  const basePrRels = await base.file("ppt/_rels/presentation.xml.rels").async("string");
  let prRels = basePrRels;

  // Get base content types
  const baseCT = await base.file("[Content_Types].xml").async("string");
  let contentTypes = baseCT;

  // Get base presentation XML (we'll add sldId entries)
  let presentation = basePr;

  for (let zi = 1; zi < zips.length; zi++) {
    const zip = zips[zi];
    const files = Object.keys(zip.files);

    // Find all slides in this zip
    const slides = files
      .filter(f => f.match(/^ppt\/slides\/slide\d+\.xml$/) && !f.includes("_rels"))
      .sort((a, b) => {
        const na = parseInt(a.match(/\d+/)[0]);
        const nb = parseInt(b.match(/\d+/)[0]);
        return na - nb;
      });

    for (const slidePath of slides) {
      slideCount++;
      relCount++;
      const newSlideNum = slideCount;
      const newRelId    = `rId${200 + relCount}`;

      // Copy slide XML
      const slideXml = await zip.file(slidePath).async("string");
      base.file(`ppt/slides/slide${newSlideNum}.xml`, slideXml);

      // Copy slide rels
      const oldNum    = slidePath.match(/\d+/)[0];
      const relsPath  = `ppt/slides/_rels/slide${oldNum}.xml.rels`;
      if (zip.file(relsPath)) {
        let relsXml = await zip.file(relsPath).async("string");

        // Copy any media referenced in rels
        const mediaRefs = [...relsXml.matchAll(/Target="\.\.\/media\/([^"]+)"/g)];
        for (const ref of mediaRefs) {
          const mediaFile = ref[1];
          const mediaSrc  = `ppt/media/${mediaFile}`;
          if (zip.file(mediaSrc) && !base.file(mediaSrc)) {
            const mediaData = await zip.file(mediaSrc).async("nodebuffer");
            base.file(mediaSrc, mediaData);

            // Add to content types if image
            const ext = mediaFile.split(".").pop().toLowerCase();
            const mimeMap = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", svg: "image/svg+xml", wmf: "image/x-wmf", emf: "image/x-emf" };
            const mime = mimeMap[ext];
            if (mime && !contentTypes.includes(`Extension="${ext}"`)) {
              contentTypes = contentTypes.replace("</Types>", `<Default Extension="${ext}" ContentType="${mime}"/></Types>`);
            }
          }
        }

        base.file(`ppt/slides/_rels/slide${newSlideNum}.xml.rels`, relsXml);
      } else {
        // Create minimal rels file
        base.file(`ppt/slides/_rels/slide${newSlideNum}.xml.rels`,
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>`
        );
      }

      // Add slide to presentation sldIdLst
      const sldId = 256 + slideCount;
      presentation = presentation.replace(
        "</p:sldIdLst>",
        `<p:sldId id="${sldId}" r:id="${newRelId}"/></p:sldIdLst>`
      );

      // Add relationship to presentation.xml.rels
      prRels = prRels.replace(
        "</Relationships>",
        `<Relationship Id="${newRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${newSlideNum}.xml"/></Relationships>`
      );

      // Add to content types
      if (!contentTypes.includes(`PartName="/ppt/slides/slide${newSlideNum}.xml"`)) {
        contentTypes = contentTypes.replace("</Types>",
          `<Override PartName="/ppt/slides/slide${newSlideNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>`
        );
      }
    }
  }

  // Write updated files back
  base.file("ppt/presentation.xml", presentation);
  base.file("ppt/_rels/presentation.xml.rels", prRels);
  base.file("[Content_Types].xml", contentTypes);

  return base.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

// ── PptxGenJS helpers ──────────────────────────────────────────────────────
function newPptx() {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Testsigma";
  return pptx;
}

function addBg(slide) { slide.background = { fill: DS.BG }; }

function addLogo(slide) {
  if (LOGO_DATA) slide.addImage({ data: LOGO_DATA, x: 0.59, y: 0.20, w: 2.0, h: 0.46 });
}

function addEyebrow(slide, text, y = 0.50) {
  slide.addShape("rect", { x: 0.65, y, w: 0.04, h: 0.28, fill: { color: DS.PINK }, line: { type: "none" } });
  slide.addText(text.toUpperCase(), { x: 0.77, y, w: 11.0, h: 0.28, fontSize: 13, bold: true, color: DS.PINK, fontFace: DS.FONT, charSpacing: 2 });
}

function addFooter(slide, text = "Confidential · Testsigma") {
  slide.addText(text, { x: 0.65, y: 7.15, w: 12.0, h: 0.25, fontSize: 9, color: DS.MUTED, fontFace: DS.FONT, align: "right" });
}

function addCard(slide, x, y, w, h, title, body, accentColor = DS.CYAN) {
  slide.addShape("rect", { x, y, w, h, fill: { color: DS.CARD_BG, transparency: 35 }, line: { color: DS.BORDER_GRAY, width: 1.5 } });
  slide.addShape("rect", { x, y, w, h: 0.04, fill: { color: accentColor }, line: { type: "none" } });
  slide.addText(title, { x: x + 0.15, y: y + 0.12, w: w - 0.30, h: 0.30, fontSize: 13, bold: true, color: DS.WHITE, fontFace: DS.FONT });
  slide.addText(body, { x: x + 0.15, y: y + 0.46, w: w - 0.30, h: h - 0.60, fontSize: 12, color: DS.WHITE, fontFace: DS.FONT, valign: "top", wrap: true });
}

function parseBullets(text) {
  return text.split(/\n/).map(l => l.trim()).filter(Boolean).map(line => ({
    text: line.replace(/^[-•*]\s*/, ""),
    options: { bullet: { indent: 10 }, fontSize: 13, color: DS.WHITE, fontFace: DS.FONT, paraSpaceAfter: 4 },
  }));
}

// ── Dynamic slide builders ─────────────────────────────────────────────────
function slideExecSummary(pptx, accountName, content) {
  const slide = pptx.addSlide();
  addBg(slide); addLogo(slide); addFooter(slide);
  addEyebrow(slide, "Executive Summary");
  slide.addText(`Why ${accountName} & Testsigma`, { x: 0.65, y: 0.90, w: 12.0, h: 0.80, fontSize: 30, bold: true, color: DS.WHITE, fontFace: DS.FONT });
  slide.addShape("rect", { x: 0.65, y: 1.90, w: 12.0, h: 4.80, fill: { color: DS.CARD_BG, transparency: 40 }, line: { color: DS.BORDER_GRAY, width: 1 } });
  slide.addShape("rect", { x: 0.65, y: 1.90, w: 12.0, h: 0.04, fill: { color: DS.CYAN }, line: { type: "none" } });
  const bullets = parseBullets(content);
  if (bullets.length > 0) slide.addText(bullets, { x: 0.90, y: 2.05, w: 11.50, h: 4.50, valign: "top" });
  else slide.addText(content, { x: 0.90, y: 2.05, w: 11.50, h: 4.50, fontSize: 14, color: DS.WHITE, fontFace: DS.FONT, valign: "top", wrap: true });
}

function slideProblem(pptx, accountName, content) {
  const slide = pptx.addSlide();
  addBg(slide); addLogo(slide); addFooter(slide);
  addEyebrow(slide, "Current State");
  slide.addText("The Challenge Today", { x: 0.65, y: 0.90, w: 12.0, h: 0.80, fontSize: 32, bold: true, color: DS.WHITE, fontFace: DS.FONT });
  slide.addShape("rect", { x: 0.65, y: 1.95, w: 7.50, h: 4.75, fill: { color: DS.CARD_BG, transparency: 40 }, line: { color: DS.BORDER_GRAY, width: 1 } });
  slide.addShape("rect", { x: 0.65, y: 1.95, w: 7.50, h: 0.04, fill: { color: DS.ERROR_RED }, line: { type: "none" } });
  slide.addText("The problem", { x: 0.85, y: 2.08, w: 7.10, h: 0.30, fontSize: 12, bold: true, color: DS.ERROR_RED, fontFace: DS.FONT });
  const bullets = parseBullets(content);
  if (bullets.length > 0) slide.addText(bullets, { x: 0.85, y: 2.45, w: 7.10, h: 4.10, valign: "top" });
  else slide.addText(content, { x: 0.85, y: 2.45, w: 7.10, h: 4.10, fontSize: 13, color: DS.WHITE, fontFace: DS.FONT, valign: "top", wrap: true });
  slide.addShape("rect", { x: 8.40, y: 1.95, w: 4.25, h: 4.75, fill: { color: DS.SOLID_CARD }, line: { color: DS.ERROR_RED, width: 2 } });
  slide.addText("💥", { x: 8.40, y: 2.10, w: 4.25, h: 0.60, fontSize: 28, align: "center", fontFace: DS.FONT });
  slide.addText("Left unresolved:", { x: 8.55, y: 2.80, w: 3.90, h: 0.35, fontSize: 12, bold: true, color: DS.ERROR_RED, fontFace: DS.FONT, align: "center" });
  slide.addText("Slower releases\nMore manual effort\nHigher bug escape rate\nEngineer burnout", { x: 8.55, y: 3.25, w: 3.90, h: 3.20, fontSize: 13, color: DS.WHITE, fontFace: DS.FONT, valign: "top", align: "center" });
}

function slideChallenges(pptx, content) {
  const slide = pptx.addSlide();
  addBg(slide); addLogo(slide); addFooter(slide);
  addEyebrow(slide, "Discovery Insights");
  slide.addText("What We Heard From You", { x: 0.65, y: 0.90, w: 12.0, h: 0.80, fontSize: 30, bold: true, color: DS.WHITE, fontFace: DS.FONT });
  const lines = content.split(/\n/).map(l => l.trim()).filter(Boolean).slice(0, 6);
  const cols = [0.65, 6.75], rows = [2.00, 3.85, 5.60];
  const colors = [DS.CYAN, DS.PINK, "A78BFA", DS.WARNING, "38BDF8", DS.ERROR_RED];
  lines.forEach((line, i) => {
    const x = cols[i % 2], y = rows[Math.floor(i / 2)];
    const clean = line.replace(/^[-•*]\s*/, "");
    slide.addShape("rect", { x, y, w: 5.85, h: 1.70, fill: { color: DS.CARD_BG, transparency: 35 }, line: { color: DS.BORDER_GRAY, width: 1 } });
    slide.addShape("rect", { x, y, w: 0.04, h: 1.70, fill: { color: colors[i] }, line: { type: "none" } });
    slide.addText(`${i + 1}`, { x: x + 0.10, y: y + 0.08, w: 0.40, h: 0.40, fontSize: 22, bold: true, color: colors[i], fontFace: DS.FONT });
    slide.addText(clean, { x: x + 0.55, y: y + 0.10, w: 5.15, h: 1.50, fontSize: 13, color: DS.WHITE, fontFace: DS.FONT, valign: "middle", wrap: true });
  });
}

function slideWhyNow(pptx, content) {
  const slide = pptx.addSlide();
  addBg(slide); addLogo(slide); addFooter(slide);
  addEyebrow(slide, "The Urgency");
  slide.addText("Why Now?", { x: 0.65, y: 0.90, w: 12.0, h: 0.80, fontSize: 36, bold: true, color: DS.CYAN, fontFace: DS.FONT });
  const lines = content.split(/\n/).map(l => l.trim()).filter(Boolean).slice(0, 3);
  const icons = ["⏱️", "📈", "🚀"], colors = [DS.CYAN, DS.PINK, DS.WARNING];
  const cardX = [0.65, 4.70, 8.75];
  lines.forEach((line, i) => {
    const clean = line.replace(/^[-•*\d.]\s*/, "");
    slide.addShape("rect", { x: cardX[i], y: 2.00, w: 3.80, h: 4.55, fill: { color: DS.CARD_BG, transparency: 35 }, line: { color: colors[i], width: 2 } });
    slide.addText(icons[i], { x: cardX[i], y: 2.15, w: 3.80, h: 0.70, fontSize: 30, align: "center", fontFace: DS.FONT });
    slide.addText(clean, { x: cardX[i] + 0.15, y: 2.95, w: 3.50, h: 3.45, fontSize: 13, color: DS.WHITE, fontFace: DS.FONT, valign: "top", wrap: true, align: "center" });
  });
}

function slideWhyTestsigma(pptx, content) {
  const slide = pptx.addSlide();
  addBg(slide); addLogo(slide); addFooter(slide);
  addEyebrow(slide, "The Solution");
  slide.addText("Why Testsigma", { x: 0.65, y: 0.90, w: 12.0, h: 0.80, fontSize: 36, bold: true, color: DS.CYAN, fontFace: DS.FONT });
  slide.addShape("rect", { x: 0.65, y: 1.90, w: 7.60, h: 4.80, fill: { color: DS.CARD_BG, transparency: 40 }, line: { color: DS.CYAN, width: 1.5 } });
  slide.addShape("rect", { x: 0.65, y: 1.90, w: 7.60, h: 0.04, fill: { color: DS.CYAN }, line: { type: "none" } });
  const bullets = parseBullets(content);
  if (bullets.length > 0) slide.addText(bullets, { x: 0.85, y: 2.05, w: 7.20, h: 4.50, valign: "top" });
  else slide.addText(content, { x: 0.85, y: 2.05, w: 7.20, h: 4.50, fontSize: 13, color: DS.WHITE, fontFace: DS.FONT, valign: "top", wrap: true });
  const diffs = [
    { label: "AI-Native", desc: "Atto auto-generates & heals tests", color: DS.CYAN },
    { label: "No-Code / Low-Code", desc: "Any team member can build tests", color: "A78BFA" },
    { label: "Cross-Platform", desc: "Web, mobile, API, Salesforce", color: DS.PINK },
    { label: "Cloud-Native", desc: "No infra to manage, instant scale", color: DS.WARNING },
  ];
  diffs.forEach((d, i) => {
    const y = 1.90 + i * 1.22;
    slide.addShape("rect", { x: 8.50, y, w: 4.15, h: 1.10, fill: { color: DS.SOLID_CARD }, line: { color: d.color, width: 1.5 } });
    slide.addShape("rect", { x: 8.50, y, w: 0.04, h: 1.10, fill: { color: d.color }, line: { type: "none" } });
    slide.addText(d.label, { x: 8.65, y: y + 0.08, w: 3.85, h: 0.28, fontSize: 13, bold: true, color: d.color, fontFace: DS.FONT });
    slide.addText(d.desc, { x: 8.65, y: y + 0.40, w: 3.85, h: 0.60, fontSize: 11, color: DS.WHITE, fontFace: DS.FONT, wrap: true });
  });
}

function slideROI(pptx, accountName, content) {
  const slide = pptx.addSlide();
  addBg(slide); addLogo(slide); addFooter(slide);
  addEyebrow(slide, "Business Value");
  slide.addText(`The ROI for ${accountName}`, { x: 0.65, y: 0.90, w: 12.0, h: 0.80, fontSize: 30, bold: true, color: DS.WHITE, fontFace: DS.FONT });
  const lines   = content.split(/\n/).map(l => l.trim()).filter(Boolean);
  const metrics = lines.filter(l => /\d/.test(l)).slice(0, 3);
  const bodyTxt = lines.join("\n");
  if (metrics.length > 0) {
    const mW = 12.0 / metrics.length;
    metrics.forEach((m, i) => {
      slide.addShape("rect", { x: 0.65 + i * mW, y: 1.90, w: mW - 0.15, h: 1.55, fill: { color: DS.SOLID_CARD }, line: { color: DS.CYAN, width: 2 } });
      slide.addText(m.replace(/^[-•*]\s*/, ""), { x: 0.80 + i * mW, y: 2.00, w: mW - 0.40, h: 1.35, fontSize: 15, bold: true, color: DS.CYAN, fontFace: DS.FONT, align: "center", valign: "middle", wrap: true });
    });
  }
  const bodyY = metrics.length > 0 ? 3.60 : 1.90;
  const bodyH = metrics.length > 0 ? 3.10 : 4.80;
  slide.addShape("rect", { x: 0.65, y: bodyY, w: 12.0, h: bodyH, fill: { color: DS.CARD_BG, transparency: 40 }, line: { color: DS.BORDER_GRAY, width: 1 } });
  const bullets = parseBullets(bodyTxt);
  if (bullets.length > 0) slide.addText(bullets, { x: 0.85, y: bodyY + 0.15, w: 11.50, h: bodyH - 0.30, valign: "top" });
  else slide.addText(content, { x: 0.85, y: bodyY + 0.15, w: 11.50, h: bodyH - 0.30, fontSize: 13, color: DS.WHITE, fontFace: DS.FONT, valign: "top", wrap: true });
}

function slideNextSteps(pptx, content) {
  const slide = pptx.addSlide();
  addBg(slide); addLogo(slide); addFooter(slide);
  addEyebrow(slide, "Path Forward");
  slide.addText("Recommended Next Steps", { x: 0.65, y: 0.90, w: 12.0, h: 0.80, fontSize: 32, bold: true, color: DS.WHITE, fontFace: DS.FONT });
  const steps  = content.split(/\n/).map(l => l.trim()).filter(Boolean).slice(0, 4);
  const colors = [DS.CYAN, DS.PINK, "A78BFA", DS.WARNING];
  const stepX  = [0.65, 3.60, 6.55, 9.50];
  steps.forEach((step, i) => {
    const clean = step.replace(/^[-•*\d.]\s*/, "");
    slide.addShape("rect", { x: stepX[i], y: 2.00, w: 2.80, h: 4.55, fill: { color: DS.CARD_BG, transparency: 35 }, line: { color: colors[i], width: 2 } });
    slide.addText(`${i + 1}`, { x: stepX[i], y: 2.10, w: 2.80, h: 0.75, fontSize: 36, bold: true, color: colors[i], fontFace: DS.FONT, align: "center" });
    slide.addText(clean, { x: stepX[i] + 0.15, y: 2.95, w: 2.50, h: 3.45, fontSize: 12, color: DS.WHITE, fontFace: DS.FONT, valign: "top", wrap: true, align: "center" });
  });
  slide.addText("Let's build this together. 🚀", { x: 0.65, y: 6.70, w: 12.0, h: 0.35, fontSize: 16, bold: true, color: DS.PINK, fontFace: DS.FONT, align: "center", italic: true });
}

// ── MAIN HANDLER ───────────────────────────────────────────────────────────
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const { accountName, repName, narrative } = req.body || {};
  if (!accountName || !narrative) return res.status(400).json({ error: "accountName and narrative required" });

  const { execSummary = "", problemStatement = "", challenges = "", whyNow = "", whyTestsigma = "", roi = "", nextSteps = "" } = narrative;

  try {
    // ── 1. Load static intro + outro ──
    const introPath = join(ASSETS, "static-intro.pptx");
    const outroPath = join(ASSETS, "static-outro.pptx");

    const hasIntro = existsSync(introPath);
    const hasOutro = existsSync(outroPath);

    // ── 2. Build dynamic slides ──
    const pptx = newPptx();
    slideExecSummary(pptx, accountName, execSummary);
    slideProblem(pptx, accountName, problemStatement);
    if (challenges) slideChallenges(pptx, challenges);
    slideWhyNow(pptx, whyNow);
    slideWhyTestsigma(pptx, whyTestsigma);
    slideROI(pptx, accountName, roi);
    if (nextSteps) slideNextSteps(pptx, nextSteps);

    const dynamicBuf = await pptx.write({ outputType: "nodebuffer" });

    // ── 3. Merge: intro + dynamic + outro ──
    let finalBuffer;
    if (hasIntro || hasOutro) {
      const buffers = [];
      if (hasIntro) buffers.push(readFileSync(introPath));
      buffers.push(dynamicBuf);
      if (hasOutro) buffers.push(readFileSync(outroPath));
      finalBuffer = await mergePptxBuffers(buffers);
    } else {
      finalBuffer = dynamicBuf;
    }

    // ── 4. Send response ──
    const fileName = `Testsigma - ${accountName.replace(/[^a-zA-Z0-9 ]/g, "")}.pptx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.presentationml.presentation");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("Content-Length", finalBuffer.length);
    return res.status(200).send(finalBuffer);

  } catch (e) {
    console.error("PPTX generation error:", e);
    return res.status(500).json({ error: e.message });
  }
}
