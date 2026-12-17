/**
 * Shared WhatsApp-to-Workbook Parser (Pure JS — used by React Preview + Vercel Lambdas)
 * Transforms raw WhatsApp messages / lessons into a structured, clean textbook AST.
 */

const PRESERVE_TOKENS = {
  UFO: 'UFO',
  UFOs: 'UFOs',
  AI: 'AI',
  IA: 'AI',
  VR: 'VR',
  FOMO: 'FOMO',
  USA: 'USA',
  US: 'US',
  UK: 'UK',
  BC: 'BC',
  AD: 'AD',
  '1ST': '1st',
  '2ND': '2nd',
  '3RD': '3rd',
  '13TH': '13th',
  '70s': '70s',
  '80s': '80s',
  XIII: 'XIII',
  II: 'II',
  III: 'III',
  vs: 'vs.',
  VS: 'vs.',
  El: 'El',
  Niño: 'Niño',
  NIÑO: 'Niño',
  MAY: 'May',
  MIGHT: 'Might',
  "CAN'T": "Can't",
  "DON'T": "Don't",
  "YOU'RE": "You're",
  "DARWIN'S": "Darwin's",
  'PRE-COLUMBIAN': 'Pre-Columbian',
  DO: 'Do',
  IS: 'Is',
  ARE: 'Are',
  HOW: 'How',
  WHY: 'Why',
};

const EN_SMALL = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from',
  'in', 'into', 'nor', 'of', 'on', 'or', 'per', 'the', 'to', 'with',
]);

const PT_SMALL = new Set([
  'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'para',
  'por', 'e', 'o', 'a', 'os', 'as', 'um', 'uma', 'com',
]);

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

export function smartTitle(input, isPt = false) {
  const s = input.trim().replace(/\s+-\s+/g, ' — ');
  const words = s.split(/\s+/);
  const small = isPt ? PT_SMALL : EN_SMALL;
  const out = [];
  let afterPunct = true;

  for (let idx = 0; idx < words.length; idx++) {
    const w = words[idx];
    if (w === '—' || w === '-' || w === '/' || w === '|') {
      out.push(w);
      afterPunct = true;
      continue;
    }

    const m = w.match(/^(["'(\[]*)(.*?)([.,?!:;"')\]]*)$/);
    const lead = m ? m[1] : '';
    const core = m ? m[2] : w;
    const trail = m ? m[3] : '';
    const isLast = idx === words.length - 1 && !trail.startsWith('...');
    const upperCore = core.toUpperCase();
    const isAllUpper = core.length > 1 && core === upperCore && /[A-ZÀ-Ú]/.test(core);
    const isAllLower = core.length > 0 && core === core.toLowerCase() && /[a-zà-ú]/.test(core);

    let fixed = core;
    if (Object.prototype.hasOwnProperty.call(PRESERVE_TOKENS, core)) {
      fixed = PRESERVE_TOKENS[core];
    } else if (isAllUpper && Object.prototype.hasOwnProperty.call(PRESERVE_TOKENS, upperCore)) {
      fixed = PRESERVE_TOKENS[upperCore];
    } else if (core.includes('-') && !Object.prototype.hasOwnProperty.call(PRESERVE_TOKENS, upperCore)) {
      fixed = core
        .split('-')
        .map((p) => (p === p.toUpperCase() && p.length > 1 ? capitalize(p) : p))
        .join('-');
    } else {
      const low = core.toLowerCase();
      if (!afterPunct && !isLast && small.has(low)) {
        fixed = low;
      } else if (isAllUpper) {
        if (core.includes("'")) {
          const [p1, p2] = core.split("'");
          fixed = capitalize(p1) + "'" + p2.toLowerCase();
        } else {
          fixed = capitalize(core);
        }
      } else if (isAllLower && (afterPunct || !small.has(low))) {
        fixed = capitalize(core);
      }
    }

    out.push(lead + fixed + trail);
    afterPunct = /[:?!.—]$/.test(trail);
  }

  return out.join(' ');
}

export function cleanInlineText(raw) {
  if (!raw) return '';
  let s = raw;
  // Mangled WhatsApp blanks followed by italic verb prompt: *_*_ _verb_ -> ____________ (verb)
  s = s.replace(/\*_\*_\s+_([^_]+)_/g, '____________ ($1)');
  // Remaining mangled blanks
  s = s.replace(/\*_\*_/g, '____________');
  // Standardize 3+ underscores to 12 underscores
  s = s.replace(/_{3,}/g, '____________');
  // Clean ASCII arrows
  s = s.replace(/ -> /g, ' → ');
  // Known typo fix
  s = s.replace('Farmers have been used "terra preta"', 'Farmers have been using "terra preta"');
  // Clean "X Might I help you?"
  s = s.replace(/^_X\s+(Might I help you\?)_/, '_× $1_');
  return s;
}

/**
 * Tokenizes WhatsApp/Markdown inline styles (`code`, **bold**, *bold*, _italic_)
 * including nested *bold* inside _italic_, while protecting ____________ blanks.
 */
export function tokenizeInline(text) {
  const cleaned = cleanInlineText(text);
  const BLANK_TOKEN = '\uE000BLANK\uE000';
  const safe = cleaned.replace(/____________/g, BLANK_TOKEN);
  const runs = [];
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g;

  function emit(seg, bold, italic, code) {
    if (!seg) return;
    runs.push({
      text: seg.replaceAll(BLANK_TOKEN, '____________'),
      bold,
      italic,
      code,
    });
  }

  function parseSegment(seg, bold, italic) {
    let pos = 0;
    const re = new RegExp(tokenRe.source, 'g');
    let m;
    while ((m = re.exec(seg)) !== null) {
      if (m.index > pos) {
        emit(seg.slice(pos, m.index), bold, italic, false);
      }
      const tok = m[0];
      if (tok.startsWith('`')) {
        emit(tok.slice(1, -1), bold, italic, true);
      } else if (tok.startsWith('**')) {
        parseSegment(tok.slice(2, -2), true, italic);
      } else if (tok.startsWith('*')) {
        parseSegment(tok.slice(1, -1), true, italic);
      } else if (tok.startsWith('_')) {
        parseSegment(tok.slice(1, -1), bold, true);
      }
      pos = re.lastIndex;
    }
    if (pos < seg.length) {
      emit(seg.slice(pos), bold, italic, false);
    }
  }

  parseSegment(safe, false, false);
  return runs;
}

function detectCategoryAndTitle(firstLine) {
  let h = firstLine.trim().replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').trim();
  let category = 'Reading & Practice';

  if (/^READING TEXT:\s*/i.test(h)) {
    h = h.replace(/^READING TEXT:\s*/i, '');
    category = 'Reading & Practice';
  } else if (/^TEXT:\s*/i.test(h)) {
    h = h.replace(/^TEXT:\s*/i, '');
    category = 'Reading & Practice';
  } else if (/^DIALOGUE:\s*/i.test(h)) {
    h = h.replace(/^DIALOGUE:\s*/i, '');
    category = 'Dialogue & Grammar';
  } else if (/^Grammar Exercise:\s*/i.test(h)) {
    h = h.replace(/^Grammar Exercise:\s*/i, '');
    category = 'Grammar Focus';
  } else if (/^EXERCISE:\s*WORD FORMATION/i.test(h)) {
    h = h.replace(/^EXERCISE:\s*/i, '');
    category = 'Word Formation';
  } else if (/^WORD FORMATION/i.test(h)) {
    category = 'Word Formation';
  } else if (/MAY/i.test(h) && /MIGHT/i.test(h)) {
    category = 'Grammar Focus';
  }

  let title;
  if (h.includes('Como criar palavras em inglês')) {
    title = 'Word Formation — Como Criar Palavras em Inglês';
  } else if (h.toUpperCase() === 'WORD FORMATION - INTERMEDIATE / ADVANCED - TECHNOLOGY') {
    title = 'Word Formation: Technology (Digital Dependency)';
  } else {
    title = smartTitle(h, false);
  }

  return { category, title };
}

function isSystemOrNoiseMessage(body) {
  const s = body.trim();
  if (!s) return true;
  if (/^-\s+/.test(s) && s.split('\n').length <= 2) return true;
  if (/end-to-end encrypted/i.test(s) && s.split('\n').length <= 3) return true;
  if (/created the group|added You|changed the group icon|criou o grupo|adicionou você/i.test(s) && s.split('\n').length <= 2) {
    return true;
  }
  if (/^Sumário\s+\d+\s+aulas/i.test(s)) return true;
  return false;
}

/**
 * Splits raw pasted text into individual lesson chunks.
 * Supports:
 *  - WhatsApp chat.txt exports: [12/14/26, 6:05:29 PM] Sender: [Forwarded] ...
 *  - WhatsApp BR/Android exports: 14/12/2026 18:05 - Sender: ...
 *  - WhatsApp chat.md exports: [18:05] **Sender:** [Forwarded] ...
 *  - Direct pasted lesson(s) with no timestamps
 */
function splitRawIntoMessages(rawText) {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  // Pattern 1: [12/14/26, 6:05:29 PM] ... or [14/12/2026, 18:05:29] ...
  const bracketTsRe = /^\[(\d{1,2}\/\d{1,2}\/\d{2,4},\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s+[AP]M)?)\]\s+(.*)$/gm;
  const bracketMatches = [...normalized.matchAll(bracketTsRe)];
  if (bracketMatches.length > 0) {
    const chunks = [];
    for (let i = 0; i < bracketMatches.length; i++) {
      const start = bracketMatches[i].index;
      const end = i + 1 < bracketMatches.length ? bracketMatches[i + 1].index : normalized.length;
      const raw = normalized.slice(start, end).trim();
      const body = raw
        .replace(/^\[[^\]]+\]\s+/, '')
        .replace(/^[^:\n]{1,60}:\s*(?:\[(?:Forwarded|Encaminhada)\]\s*)?/i, '');
      if (!isSystemOrNoiseMessage(body)) {
        chunks.push(body);
      }
    }
    return chunks;
  }

  // Pattern 2: Android WhatsApp export "14/12/2026 18:05 - Sender: ..."
  const dashTsRe = /^\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}(?:\s+[AP]M)?\s+-\s+/gm;
  const dashMatches = [...normalized.matchAll(dashTsRe)];
  if (dashMatches.length > 0) {
    const chunks = [];
    for (let i = 0; i < dashMatches.length; i++) {
      const start = dashMatches[i].index;
      const end = i + 1 < dashMatches.length ? dashMatches[i + 1].index : normalized.length;
      const raw = normalized.slice(start, end).trim();
      const body = raw
        .replace(dashTsRe, '')
        .replace(/^[^:\n]{1,60}:\s*(?:\[(?:Forwarded|Encaminhada)\]\s*)?/i, '');
      if (!isSystemOrNoiseMessage(body)) {
        chunks.push(body);
      }
    }
    return chunks;
  }

  // Pattern 3: chat.md export "[18:05] **Sender:** ..."
  const mdTsRe = /^\[\d{1,2}:\d{2}\]\s+/gm;
  const mdMatches = [...normalized.matchAll(mdTsRe)];
  if (mdMatches.length > 0) {
    const chunks = [];
    for (let i = 0; i < mdMatches.length; i++) {
      const start = mdMatches[i].index;
      const end = i + 1 < mdMatches.length ? mdMatches[i + 1].index : normalized.length;
      const raw = normalized.slice(start, end).trim();
      if (/^\[\d{1,2}:\d{2}\]\s+__/.test(raw)) continue;
      const body = raw
        .replace(/^\[\d{1,2}:\d{2}\]\s+\*\*[^*]+:\*\*\s*(?:\[(?:Forwarded|Encaminhada)\]\s*)?/i, '');
      if (!isSystemOrNoiseMessage(body)) {
        chunks.push(body);
      }
    }
    return chunks;
  }

  // Pattern 4: Direct pasted lessons without WhatsApp timestamps — split on top-level lesson headers
  const lessonStartRe = /^(?=###\s*\*?(?:READING TEXT:|TEXT:|DIALOGUE:|Grammar Exercise:|WORD FORMATION|EXERCISE:\s*WORD FORMATION|MAY\s+vs\s+MIGHT))/gim;
  const parts = normalized
    .split(lessonStartRe)
    .map((p) => p.trim())
    .filter((p) => p && !isSystemOrNoiseMessage(p));

  return parts.length > 0 ? parts : [normalized];
}

function isVocabHeading(s) {
  const clean = s.replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').trim().toUpperCase();
  const isHeadingLike = s.startsWith('#') || /^\*[^*]+\*$/.test(s);
  return (
    isHeadingLike &&
    (clean.startsWith('VOCABULARY') ||
      clean.startsWith('VOCABULÁRIO') ||
      clean.startsWith('GLOSSARY') ||
      clean.startsWith('GLOSSÁRIO') ||
      clean.includes('WORD FAMILIES') ||
      clean.includes('WORD FORMATION HIGHLIGHTS'))
  );
}

function isExerciseContainerHeading(s) {
  const isHeadingLike = s.startsWith('#') || /^\*[^*]+\*$/.test(s);
  if (!isHeadingLike) return false;
  const u = s.replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').trim().toUpperCase();
  return u.startsWith('EXERCISES') || u.startsWith('EXERCÍCIOS');
}

function isExercisePartHeading(s) {
  const isHeadingLike = s.startsWith('#') || /^\*[^*]+\*$/.test(s);
  if (!isHeadingLike) return false;
  const u = s.replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').trim().toUpperCase();
  return (
    u.startsWith('EXERCISE ') ||
    u.startsWith('EXERCÍCIO ') ||
    u.startsWith('PART ') ||
    u.startsWith('PARTE ')
  );
}

function isAiIntroLine(s) {
  const t = s.trim();
  if (!t) return true;
  if (t.startsWith('Boa!')) return true;
  // Common ChatGPT/Claude intro sentences ending with ":" or "!" before the actual lesson
  if (
    /^(aqui está|aqui vai|claro!|com certeza|perfeito!|beleza!|pronto!|segue abaixo|ótimo!|certo!|vamos lá)/i.test(t) &&
    (t.endsWith(':') || t.endsWith('!') || t.endsWith('.'))
  ) {
    return true;
  }
  return false;
}

function expandCardItems(items, isVocab) {
  const expanded = [];
  for (const rawLn of items) {
    const s = rawLn.trim();
    if (!s) continue;
    if (isVocab && s.includes('|') && !s.startsWith('-')) {
      for (const part of s.split('|')) {
        if (part.trim()) expanded.push('- ' + part.trim());
      }
    } else if (!isVocab && s.includes('|') && s.includes('=')) {
      for (const part of s.split('|')) {
        if (part.trim()) expanded.push('- ' + part.trim());
      }
    } else {
      expanded.push(s);
    }
  }
  return expanded;
}

function parseSingleLesson(body, lessonNum) {
  const lines = body.split('\n').map((l) => l.replace(/\s+$/, ''));

  // Strip leading blank or AI greeting/intro line (only if there is still content after it)
  while (lines.length > 1 && isAiIntroLine(lines[0])) {
    lines.shift();
  }
  // Strip trailing blank or AI follow-up prompts
  while (
    lines.length &&
    (!lines[lines.length - 1].trim() ||
      /^(Quer (que |o )|Se quiser|Posso fazer|Deseja que)/i.test(lines[lines.length - 1].trim()))
  ) {
    lines.pop();
  }

  if (!lines.length) return null;

  // Detect title
  let category = 'Reading & Practice';
  let title = `Lesson ${String(lessonNum).padStart(2, '0')}`;
  let rest = lines;

  if (lines[0].trim().startsWith('#') || /^\*[^*]+\*$/.test(lines[0].trim()) || lines[0].trim().length < 130) {
    const detected = detectCategoryAndTitle(lines[0]);
    category = detected.category;
    title = detected.title;
    rest = lines.slice(1);
  }

  // Optional subtitle right after title (never swallow exercise/vocab headings!)
  let subtitle = null;
  while (rest.length && !rest[0].trim()) rest.shift();
  if (
    rest.length &&
    /^\*[^*]+\*$/.test(rest[0].trim()) &&
    !isExercisePartHeading(rest[0].trim()) &&
    !isExerciseContainerHeading(rest[0].trim()) &&
    !isVocabHeading(rest[0].trim())
  ) {
    const cand = rest[0].trim().replace(/^\*+|\*+$/g, '').trim();
    if (!/^paragraph/i.test(cand) && !/^context:/i.test(cand)) {
      subtitle = cand;
      rest.shift();
    }
  }

  // Split off Answer Key (with or without ### markdown)
  let akIdx = -1;
  for (let i = 0; i < rest.length; i++) {
    const trimmed = rest[i].trim();
    if (
      /^#{2,4}\s*\*?\s*(ANSWER KEY|GABARITO)/i.test(trimmed) ||
      /^\*+\s*(ANSWER KEY|GABARITO)(\s*\/\s*(GABARITO|ANSWER KEY))?\s*:?\*+$/i.test(trimmed)
    ) {
      akIdx = i;
      break;
    }
  }

  let contentLines = akIdx >= 0 ? rest.slice(0, akIdx) : rest.slice();
  let akRawLines = akIdx >= 0 ? rest.slice(akIdx + 1) : [];

  while (contentLines.length && (!contentLines[contentLines.length - 1].trim() || contentLines[contentLines.length - 1].trim() === '---')) {
    contentLines.pop();
  }

  // Extract trailing grammar summary (Resumo Rápido / Rule to remember / Quick Tips) after Answer Key
  let summaryTitle = null;
  let summaryLines = [];
  for (let i = 0; i < akRawLines.length; i++) {
    const s = akRawLines[i].trim();
    if (
      /^#{2,4}\s*\*?Resumo Rápido\*?$/i.test(s) ||
      /^\*Rule to remember:\*$/i.test(s) ||
      /^\*Quick Tips:\*$/i.test(s)
    ) {
      summaryTitle = s.replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').replace(/:$/, '').trim();
      summaryLines = akRawLines.slice(i + 1).filter((l) => l.trim());
      akRawLines = akRawLines.slice(0, i);
      break;
    }
  }

  // Parse contentLines into structured blocks
  const blocks = [];
  let i = 0;
  const n = contentLines.length;
  let inExercises = false;
  let inTrueFalse = false;
  let exercisesHeaderShown = false;

  while (i < n) {
    const s = contentLines[i].trim();
    if (!s || s === '---') {
      i++;
      continue;
    }

    // 1. Vocabulary / Glossary card
    if (isVocabHeading(s)) {
      const cardTitle = s
        .replace(/^#+\s*/, '')
        .replace(/^\*+|\*+$/g, '')
        .trim()
        .replace(/\s+-\s+/g, ' — ');
      i++;
      const vLines = [];
      while (i < n) {
        const nxt = contentLines[i].trim();
        if (nxt === '---' || nxt.startsWith('#')) break;
        if (nxt) vLines.push(nxt);
        i++;
      }
      blocks.push({
        type: 'vocab_card',
        title: cardTitle,
        items: expandCardItems(vLines, true),
      });
      continue;
    }

    // 2. Exercises container heading
    if (isExerciseContainerHeading(s)) {
      inExercises = true;
      inTrueFalse = false;
      if (!exercisesHeaderShown) {
        let t = s.replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').trim();
        t = t.replace(/\s*-\s*15 QUESTIONS EACH.*/i, '').replace(/\s+-\s+/g, ' — ');
        blocks.push({ type: 'section_heading', text: t });
        exercisesHeaderShown = true;
      }
      i++;
      continue;
    }

    // 3. Exercise / Part heading
    if (isExercisePartHeading(s)) {
      inExercises = true;
      if (!exercisesHeaderShown) {
        blocks.push({ type: 'section_heading', text: 'EXERCISES' });
        exercisesHeaderShown = true;
      }
      const u = s.toUpperCase();
      inTrueFalse = u.includes('TRUE OR FALSE') || u.includes('TRUE, FALSE');
      let t = s.replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').trim();
      t = t.replace(/\s*-\s*NO REPETITIVE SENTENCES/i, '').replace(/\s+-\s+/g, ' — ');
      blocks.push({ type: 'exercise_heading', text: t });
      i++;

      while (i < n && !contentLines[i].trim()) i++;
      if (i < n) {
        const nxt = contentLines[i].trim();
        if (
          nxt &&
          !nxt.startsWith('#') &&
          nxt !== '---' &&
          !/^(\d+\.|[a-d]\)|\*[A-D]\.)/.test(nxt)
        ) {
          blocks.push({ type: 'instruction', text: nxt });
          i++;
        }
      }
      continue;
    }

    // 4. Other markdown subheadings
    if (s.startsWith('#')) {
      let sub = s.replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').trim().replace(/\s+-\s+/g, ' — ');
      if (/^TEXT:\s*/i.test(sub)) {
        sub = sub.replace(/^TEXT:\s*/i, '');
        blocks.push({ type: 'section_heading', text: smartTitle(sub) });
      } else if (/QUICK EXPLANATION|QUICK REVIEW/i.test(sub)) {
        blocks.push({ type: 'section_heading', text: sub });
      } else {
        blocks.push({ type: 'subsection_heading', text: smartTitle(sub) });
      }
      i++;
      continue;
    }

    // 5. Pipe table (2+ consecutive lines with |)
    if (s.includes('|') && i + 1 < n && contentLines[i + 1].includes('|')) {
      const rawRows = [];
      while (i < n && contentLines[i].includes('|')) {
        rawRows.push(contentLines[i].trim());
        i++;
      }
      const parsedRows = rawRows.map((r) => r.split('|').map((c) => c.trim()));
      const ncols = Math.max(...parsedRows.map((r) => r.length));
      for (const r of parsedRows) {
        while (r.length < ncols) r.push('');
      }
      const headers = parsedRows[0].map((h, idx) => {
        const cleanH = h.replace(/^\*+|\*+$/g, '').trim();
        return !cleanH && idx === 0 ? 'Critério' : cleanH;
      });
      blocks.push({
        type: 'table',
        headers,
        rows: parsedRows.slice(1),
      });
      continue;
    }

    // 6. Paragraph subheading (*Paragraph 1 - ...*)
    const mPara = !inExercises && s.match(/^\*(Paragraph\s+\d+)(?:\s*[-:]\s*(.+?))?\*$/i);
    if (mPara) {
      blocks.push({
        type: 'para_heading',
        label: mPara[1],
        title: mPara[2] ? mPara[2].trim() : '',
      });
      i++;
      continue;
    }

    // 7. Sub-part heading inside exercises (*A. Mixed Tenses*, *B. Modal Verbs*)
    if (inExercises && /^\*[A-D]\.\s+[^*]+\*$/.test(s)) {
      const subTxt = s.replace(/^\*+|\*+$/g, '').trim().replace(/\s+-\s+/g, ' — ');
      blocks.push({ type: 'exercise_subpart', text: subTxt });
      i++;
      if (i < n && contentLines[i].trim() && !/^\d+\./.test(contentLines[i].trim())) {
        blocks.push({ type: 'instruction', text: contentLines[i].trim() });
        i++;
      }
      continue;
    }

    // 8. Dialogue context or Dialogue block
    if (/^\*(Context|Detective [A-Z]|[A-Z][a-z]+):\*$/.test(s.split(' ')[0]) || /^\*(Context|Detective [A-Z]):\*/.test(s)) {
      if (s.startsWith('*Context:*')) {
        blocks.push({ type: 'dialogue_context', text: s });
        i++;
        continue;
      }
      if (/^\*Detective [A-Z]:\*/.test(s)) {
        const dLines = [];
        while (i < n) {
          const dl = contentLines[i].trim();
          if (dl === '---' || dl.startsWith('#')) break;
          if (dl) dLines.push(dl);
          i++;
        }
        blocks.push({ type: 'dialogue_card', lines: dLines });
        continue;
      }
    }

    // 9. Numbered exercise question (+ multiple choice options)
    // Also detect numbered question lists even if no explicit EXERCISE heading appeared yet
    const mQ = s.match(/^(\d+)\.\s+(.*)$/);
    const looksLikeQuestionList =
      mQ &&
      (inExercises ||
        (i + 1 < n && (/^[a-d]\)\s+/.test(contentLines[i + 1].trim()) || /^\d+\.\s+/.test(contentLines[i + 1].trim()))) ||
        (i + 2 < n && /^\d+\.\s+/.test(contentLines[i + 2].trim())));
    if (looksLikeQuestionList) {
      if (!inExercises) inExercises = true;
      const qNum = mQ[1];
      const qText = mQ[2];
      let j = i + 1;
      const rawOpts = [];
      while (j < n) {
        const nxt = contentLines[j].trim();
        if (!nxt) break;
        if (/^[a-d]\)\s+/.test(nxt)) {
          rawOpts.push(nxt);
          j++;
        } else {
          break;
        }
      }

      const options = [];
      let inlineOptions = false;
      if (rawOpts.length === 1 && /\s+b\)\s+/.test(rawOpts[0])) {
        inlineOptions = true;
        const splitOpts = rawOpts[0].split(/(?=\b[a-d]\)\s+)/).map((x) => x.trim()).filter(Boolean);
        for (const so of splitOpts) {
          const mo = so.match(/^([a-d]\))\s+(.*)$/);
          if (mo) options.push({ label: mo[1], text: mo[2] });
          else options.push({ label: '', text: so });
        }
      } else {
        for (const ro of rawOpts) {
          const mo = ro.match(/^([a-d]\))\s+(.*)$/);
          if (mo) options.push({ label: mo[1], text: mo[2] });
          else options.push({ label: '', text: ro });
        }
      }

      blocks.push({
        type: 'question',
        num: qNum,
        text: qText,
        isTrueFalse: inTrueFalse,
        options,
        inlineOptions,
      });
      i = rawOpts.length > 0 ? j : i + 1;
      continue;
    }

    // 10. Standalone lettered list (e.g., Match & Translate a)-j))
    const mLet = inExercises && s.match(/^([a-j]\))\s+(.*)$/);
    if (mLet) {
      blocks.push({ type: 'letter_item', label: mLet[1], text: mLet[2] });
      i++;
      continue;
    }

    // 11. Bullet list item
    if (s.startsWith('- ')) {
      blocks.push({ type: 'bullet', text: s.slice(2).trim() });
      i++;
      continue;
    }

    // 12. Bold standalone subheader in explanations (*1. NOUN -> ADJECTIVE*)
    if (/^\*[^*]+\*$/.test(s)) {
      blocks.push({ type: 'bold_line', text: s });
      i++;
      continue;
    }

    // 13. Normal paragraph
    blocks.push({
      type: 'paragraph',
      text: s,
      justify: !inExercises && s.length > 120,
    });
    i++;
  }

  // Append Grammar Summary / Quick Tips card at end of lesson
  if (summaryLines.length > 0) {
    blocks.push({
      type: 'tips_card',
      title: summaryTitle || 'Quick Tips',
      items: expandCardItems(summaryLines, false),
    });
  }

  // Parse Answer Key lines
  const answerKey = [];
  for (const rawAk of akRawLines) {
    const s = rawAk.trim();
    if (!s || s === '---') continue;
    if (/^\*[^*]+\*$/.test(s)) {
      const cleanSub = s.replace(/^\*+|\*+$/g, '').trim().replace(/:$/, '').replace(/\s+-\s+/g, ' — ');
      answerKey.push({ type: 'ak_heading', text: cleanSub });
    } else if (/^_[^_]+_$/.test(s)) {
      answerKey.push({ type: 'ak_note', text: s });
    } else if (/^\d+\.\s+/.test(s) && !/,\s+2\.\s+/.test(s)) {
      const m = s.match(/^(\d+\.)\s+(.*)$/);
      answerKey.push({ type: 'ak_item', num: m[1], text: m[2] });
    } else {
      answerKey.push({ type: 'ak_inline', text: s });
    }
  }

  return {
    num: lessonNum,
    category,
    title,
    subtitle,
    blocks,
    answerKey,
  };
}

export function parseWorkbook(rawText, options = {}) {
  const {
    bookTitle = 'ENGLISH WORKBOOK',
    edition = 'Complete Edition',
    teacher = '',
    level = 'Intermediate to Advanced',
    answerKeyPlacement = 'end', // 'end' | 'inline'
    includeCover = false,
    includePageHeader = false,
    showLessonNumber = false,
  } = options;

  const chunks = splitRawIntoMessages(rawText || '');
  const lessons = [];
  let idx = 1;
  for (const chunk of chunks) {
    const parsed = parseSingleLesson(chunk, idx);
    if (parsed && (parsed.blocks.length > 0 || parsed.answerKey.length > 0)) {
      lessons.push(parsed);
      idx++;
    }
  }

  // Quick stats
  let totalQuestions = 0;
  let totalVocab = 0;
  let totalTables = 0;
  for (const l of lessons) {
    for (const b of l.blocks) {
      if (b.type === 'question') totalQuestions++;
      if (b.type === 'vocab_card') totalVocab += b.items.length;
      if (b.type === 'table') totalTables++;
    }
  }

  return {
    meta: {
      bookTitle,
      edition,
      teacher,
      level,
      answerKeyPlacement,
      includeCover,
      includePageHeader,
      showLessonNumber,
    },
    stats: {
      lessons: lessons.length,
      questions: totalQuestions,
      vocabItems: totalVocab,
      tables: totalTables,
    },
    lessons,
  };
}
