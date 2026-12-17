import { createRequire } from 'module';
import { parseWorkbook, tokenizeInline } from '../shared/parser.js';

const require = createRequire(import.meta.url);
const PdfPrinter = require('pdfmake/src/printer');
const vfs = require('pdfmake/build/vfs_fonts');

const C = {
  NAVY: '#1B365D',
  TEAL: '#0D7377',
  GOLD: '#C8963E',
  GOLD_LIGHT: '#E8C476',
  ICE: '#F0F5FA',
  ICE_ALT: '#F4F7FB',
  SLATE_BG: '#F7F9FC',
  CREAM: '#FDF8EE',
  BORDER: '#D5DFEA',
  TEXT: '#222222',
  MUTED: '#5A6577',
  WHITE: '#FFFFFF',
  SUBTITLE_LIGHT: '#D8E4F0',
};

let cachedPrinter = null;
function getPrinter() {
  if (!cachedPrinter) {
    const fonts = {
      Roboto: {
        normal: Buffer.from(vfs['Roboto-Regular.ttf'], 'base64'),
        bold: Buffer.from(vfs['Roboto-Medium.ttf'], 'base64'),
        italics: Buffer.from(vfs['Roboto-Italic.ttf'], 'base64'),
        bolditalics: Buffer.from(vfs['Roboto-MediumItalic.ttf'], 'base64'),
      },
    };
    cachedPrinter = new PdfPrinter(fonts);
  }
  return cachedPrinter;
}

function buildInlinePdf(text, opts = {}) {
  const {
    fontSize = 10,
    color = C.TEXT,
    bold = false,
    italics = false,
    boldColor = null,
  } = opts;

  const tokens = tokenizeInline(text);
  return tokens.map((tok) => {
    if (tok.code) {
      return {
        text: tok.text,
        fontSize: Math.max(fontSize - 0.8, 8.2),
        bold: true,
        color: C.TEAL,
        background: '#E8F3F3',
      };
    }
    const isBold = bold || tok.bold;
    const isItalic = italics || tok.italic;
    return {
      text: tok.text,
      fontSize,
      bold: isBold,
      italics: isItalic,
      color: isBold && boldColor ? boldColor : color,
    };
  });
}

function makePdfBanner(eyebrow, title, subtitle = null, pageBreakBefore = false) {
  const stack = [
    {
      text: eyebrow.toUpperCase(),
      fontSize: 8,
      bold: true,
      color: C.GOLD_LIGHT,
      margin: [0, 0, 0, 3],
    },
    {
      text: title,
      fontSize: 14,
      bold: true,
      color: C.WHITE,
      margin: [0, 0, 0, subtitle ? 3 : 0],
    },
  ];
  if (subtitle) {
    stack.push({
      text: subtitle,
      fontSize: 9,
      italics: true,
      color: C.SUBTITLE_LIGHT,
    });
  }

  return {
    ...(pageBreakBefore ? { pageBreak: 'before' } : {}),
    margin: [0, 0, 0, 12],
    table: {
      widths: ['*'],
      body: [[{ stack, fillColor: C.NAVY, margin: [10, 8, 10, 8] }]],
    },
    layout: {
      hLineWidth: (i, node) => (i === node.table.body.length ? 3 : 0),
      vLineWidth: () => 0,
      hLineColor: () => C.GOLD,
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
  };
}

function makePdfCalloutCard(title, items, { fill, accent, titleColor }) {
  const stack = [
    {
      text: title.toUpperCase(),
      fontSize: 9.5,
      bold: true,
      color: titleColor,
      margin: [0, 0, 0, 4],
    },
  ];

  items.forEach((ln, idx) => {
    const isLast = idx === items.length - 1;
    const isBullet = ln.startsWith('- ') || ln.startsWith('• ');
    const numMatch = !isBullet ? ln.match(/^(\d+\.)\s+(.*)$/) : null;

    if (isBullet) {
      stack.push({
        columns: [
          { text: '•', width: 10, fontSize: 10, bold: true, color: titleColor },
          { text: buildInlinePdf(ln.slice(2).trim(), { fontSize: 9.3, color: C.TEXT, boldColor: C.NAVY }), width: '*' },
        ],
        margin: [0, 0, 0, isLast ? 0 : 2.5],
      });
    } else if (numMatch) {
      stack.push({
        columns: [
          { text: numMatch[1], width: 15, fontSize: 9.3, bold: true, color: C.NAVY },
          { text: buildInlinePdf(numMatch[2], { fontSize: 9.3, color: C.TEXT, boldColor: C.NAVY }), width: '*' },
        ],
        margin: [0, 0, 0, isLast ? 0 : 2.5],
      });
    } else {
      stack.push({
        text: buildInlinePdf(ln, { fontSize: 9.3, color: C.TEXT, boldColor: C.NAVY }),
        margin: [0, 0, 0, isLast ? 0 : 2.5],
      });
    }
  });

  return {
    margin: [0, 6, 0, 10],
    table: {
      widths: ['*'],
      body: [[{ stack, fillColor: fill, margin: [10, 7, 10, 7] }]],
    },
    layout: {
      hLineWidth: () => 0,
      vLineWidth: (i) => (i === 0 ? 3 : 0),
      vLineColor: () => accent,
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
  };
}

function makePdfTable(headers, rows) {
  const ncols = headers.length;
  let widths;
  if (ncols === 3) {
    widths = [90, '*', '*'];
  } else if (ncols === 4) {
    const isTenses = rows.some((r) => (r[0] || '').includes('Continuous'));
    widths = isTenses ? [105, 90, '*', 125] : [65, 95, 130, '*'];
  } else {
    widths = Array(ncols).fill('*');
  }

  const body = [
    headers.map((h) => ({
      text: h,
      fontSize: 9,
      bold: true,
      color: C.WHITE,
      fillColor: C.NAVY,
      margin: [4, 5, 4, 5],
    })),
    ...rows.map((r, rIdx) =>
      r.map((cell, cIdx) => ({
        text: buildInlinePdf(cell, {
          fontSize: 9,
          color: C.TEXT,
          boldColor: cIdx === 0 ? C.NAVY : C.TEAL,
        }),
        fillColor: rIdx % 2 === 1 ? C.ICE_ALT : C.WHITE,
        margin: [4, 4.5, 4, 4.5],
      }))
    ),
  ];

  return {
    margin: [0, 4, 0, 10],
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths,
      body,
    },
    layout: {
      hLineWidth: (i, node) => (i === node.table.body.length ? 1.2 : 0.5),
      vLineWidth: (i, node) => (i === 0 || i === node.table.widths.length ? 0 : 0.5),
      hLineColor: (i, node) => (i === node.table.body.length ? C.NAVY : C.BORDER),
      vLineColor: () => C.BORDER,
    },
  };
}

function makePdfSectionHeading(text) {
  return {
    margin: [0, 10, 0, 6],
    unbreakable: true,
    table: {
      widths: ['*'],
      body: [
        [
          {
            text: text.toUpperCase(),
            fontSize: 11,
            bold: true,
            color: C.TEAL,
            margin: [0, 0, 0, 3],
          },
        ],
      ],
    },
    layout: {
      hLineWidth: (i) => (i === 1 ? 1.2 : 0),
      vLineWidth: () => 0,
      hLineColor: () => C.TEAL,
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
  };
}

function makePdfExerciseHeading(text) {
  return {
    margin: [0, 9, 0, 4],
    unbreakable: true,
    table: {
      widths: ['*'],
      body: [
        [
          {
            text,
            fontSize: 10.4,
            bold: true,
            color: C.NAVY,
            margin: [0, 0, 0, 2.5],
          },
        ],
      ],
    },
    layout: {
      hLineWidth: (i) => (i === 1 ? 0.6 : 0),
      vLineWidth: () => 0,
      hLineColor: () => C.BORDER,
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
  };
}

function buildCoverPdf(wb) {
  const { meta, stats } = wb;
  const content = [];

  // Top Navy header block
  content.push({
    margin: [0, 0, 0, 48],
    table: {
      widths: ['*'],
      body: [
        [
          {
            fillColor: C.NAVY,
            margin: [18, 16, 18, 16],
            stack: [
              {
                text: `ENGLISH WORKBOOK  •  ${meta.level.toUpperCase()}`,
                fontSize: 9.5,
                bold: true,
                color: C.GOLD_LIGHT,
                margin: [0, 0, 0, 4],
              },
              {
                text: 'APOSTILA DE INGLÊS',
                fontSize: 12.5,
                color: C.WHITE,
              },
            ],
          },
        ],
      ],
    },
    layout: {
      hLineWidth: (i) => (i === 1 ? 3.5 : 0),
      vLineWidth: () => 0,
      hLineColor: () => C.GOLD,
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
  });

  content.push({
    text: meta.bookTitle,
    fontSize: 38,
    bold: true,
    color: C.NAVY,
    margin: [0, 0, 0, 4],
  });

  content.push({
    margin: [0, 0, 0, 18],
    table: {
      widths: ['*'],
      body: [
        [
          {
            text: meta.edition,
            fontSize: 22,
            italics: true,
            color: C.TEAL,
            margin: [0, 0, 0, 10],
          },
        ],
      ],
    },
    layout: {
      hLineWidth: (i) => (i === 1 ? 2.5 : 0),
      vLineWidth: () => 0,
      hLineColor: () => C.GOLD,
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
  });

  content.push({
    text: 'Reading Texts, Vocabulary, Dialogues, Grammar Reviews & Practice Exercises',
    fontSize: 13,
    bold: true,
    color: C.NAVY,
    margin: [0, 4, 0, 8],
  });

  content.push({
    text: 'Material completo e estruturado para desenvolvimento de leitura, ampliação de vocabulário, formação de palavras, revisão gramatical e tradução — pronto para impressão e estudo.',
    fontSize: 10.5,
    color: C.MUTED,
    lineHeight: 1.35,
    margin: [0, 0, 0, 72],
  });

  // 3-column stats strip
  content.push({
    margin: [0, 0, 0, 32],
    table: {
      widths: ['*', '*', '*'],
      body: [
        [
          {
            fillColor: C.ICE,
            margin: [6, 10, 6, 10],
            stack: [
              { text: `${stats.lessons} ${stats.lessons === 1 ? 'LESSON' : 'LESSONS'}`, fontSize: 11, bold: true, color: C.NAVY, alignment: 'center', margin: [0, 0, 0, 2] },
              { text: 'Reading, Dialogue & Grammar', fontSize: 8.5, color: C.MUTED, alignment: 'center' },
            ],
          },
          {
            fillColor: C.ICE,
            margin: [6, 10, 6, 10],
            stack: [
              { text: `${stats.questions} EXERCISES`, fontSize: 11, bold: true, color: C.NAVY, alignment: 'center', margin: [0, 0, 0, 2] },
              { text: 'Practice & Review Questions', fontSize: 8.5, color: C.MUTED, alignment: 'center' },
            ],
          },
          {
            fillColor: C.ICE,
            margin: [6, 10, 6, 10],
            stack: [
              { text: 'ANSWER KEY', fontSize: 11, bold: true, color: C.NAVY, alignment: 'center', margin: [0, 0, 0, 2] },
              { text: meta.answerKeyPlacement === 'end' ? 'Solutions at the Back' : 'After Each Lesson', fontSize: 8.5, color: C.MUTED, alignment: 'center' },
            ],
          },
        ],
      ],
    },
    layout: {
      hLineWidth: (i) => (i === 0 ? 1.8 : 0.6),
      vLineWidth: (i, node) => (i === 0 || i === node.table.widths.length ? 0 : 0.6),
      hLineColor: (i) => (i === 0 ? C.TEAL : C.BORDER),
      vLineColor: () => C.BORDER,
    },
  });

  // Student info box
  content.push({
    table: {
      widths: ['*'],
      body: [
        [
          {
            fillColor: C.SLATE_BG,
            margin: [12, 10, 12, 10],
            stack: [
              {
                text: [
                  { text: 'Student / Aluno(a): ', bold: true, color: C.NAVY },
                  { text: '___________________________________________________', color: C.MUTED },
                ],
                fontSize: 10,
                margin: [0, 0, 0, 5],
              },
              {
                text: [
                  { text: 'Teacher / Professor: ', bold: true, color: C.NAVY },
                  { text: `${meta.teacher || '______________________'}        `, color: meta.teacher ? C.TEXT : C.MUTED },
                  { text: 'Edition: ', bold: true, color: C.NAVY },
                  { text: `${meta.bookTitle} — ${meta.edition}`, color: C.TEXT },
                ],
                fontSize: 10,
              },
            ],
          },
        ],
      ],
    },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: (i) => (i === 0 ? 3 : 0.5),
      hLineColor: () => C.BORDER,
      vLineColor: (i) => (i === 0 ? C.NAVY : C.BORDER),
    },
  });

  return content;
}

function buildTocPdf(wb) {
  const { lessons, meta } = wb;
  const body = [
    [
      { text: '#', fontSize: 9, bold: true, color: C.WHITE, fillColor: C.NAVY, alignment: 'center', margin: [3, 5, 3, 5] },
      { text: 'Lesson Title', fontSize: 9, bold: true, color: C.WHITE, fillColor: C.NAVY, margin: [5, 5, 5, 5] },
      { text: 'Focus', fontSize: 9, bold: true, color: C.WHITE, fillColor: C.NAVY, margin: [5, 5, 5, 5] },
    ],
    ...lessons.map((les, idx) => {
      const fill = idx % 2 === 1 ? C.ICE_ALT : C.WHITE;
      return [
        { text: String(les.num).padStart(2, '0'), fontSize: 8.8, bold: true, color: C.TEAL, fillColor: fill, alignment: 'center', margin: [3, 3.5, 3, 3.5] },
        { text: les.title, fontSize: 8.8, color: C.TEXT, fillColor: fill, margin: [5, 3.5, 5, 3.5] },
        { text: les.category, fontSize: 8.3, italics: true, color: C.MUTED, fillColor: fill, margin: [5, 3.5, 5, 3.5] },
      ];
    }),
  ];

  if (meta.answerKeyPlacement === 'end' && lessons.some((l) => l.answerKey.length > 0)) {
    body.push([
      { text: 'AK', fontSize: 9, bold: true, color: C.NAVY, fillColor: C.CREAM, alignment: 'center', margin: [3, 5, 3, 5] },
      { text: `Answer Key / Gabarito — Complete Solutions (Lessons 01–${String(lessons.length).padStart(2, '0')})`, fontSize: 9, bold: true, color: C.NAVY, fillColor: C.CREAM, margin: [5, 5, 5, 5] },
      { text: 'Solutions', fontSize: 8.8, bold: true, color: C.GOLD, fillColor: C.CREAM, margin: [5, 5, 5, 5] },
    ]);
  }

  return [
    makePdfBanner(`TABLE OF CONTENTS  •  ${lessons.length} LESSONS`, 'Contents / Sumário', null, true),
    {
      table: {
        headerRows: 1,
        dontBreakRows: true,
        widths: [28, '*', 95],
        body,
      },
      layout: {
        hLineWidth: (i, node) => (i === node.table.body.length ? 1.2 : 0.4),
        vLineWidth: () => 0,
        hLineColor: (i, node) => (i === node.table.body.length ? C.NAVY : C.BORDER),
      },
    },
  ];
}

function buildAnswerKeyPdfNodes(answerKey) {
  const nodes = [];
  for (const item of answerKey) {
    if (item.type === 'ak_heading') {
      nodes.push({
        text: item.text,
        fontSize: 9.2,
        bold: true,
        color: C.NAVY,
        margin: [0, 5, 0, 2],
      });
    } else if (item.type === 'ak_note') {
      nodes.push({
        text: buildInlinePdf(item.text, { fontSize: 8.5, color: C.MUTED }),
        margin: [0, 0, 0, 2],
      });
    } else if (item.type === 'ak_item') {
      nodes.push({
        columns: [
          { text: item.num, width: 18, fontSize: 8.8, bold: true, color: C.TEAL },
          { text: buildInlinePdf(item.text, { fontSize: 8.8, color: C.TEXT, boldColor: C.NAVY }), width: '*' },
        ],
        margin: [4, 0, 0, 1.5],
      });
    } else if (item.type === 'ak_inline') {
      nodes.push({
        text: buildInlinePdf(item.text, { fontSize: 8.8, color: C.TEXT, boldColor: C.NAVY }),
        margin: [6, 0, 0, 3],
        lineHeight: 1.2,
      });
    }
  }
  return nodes;
}

function buildLessonPdfNodes(les, pageBreakBefore, includeInlineAnswerKey, showLessonNumber) {
  const nodes = [];
  const numStr = String(les.num).padStart(2, '0');
  const eyebrow = showLessonNumber ? `Lesson ${numStr}  •  ${les.category}` : les.category;
  const headingTitle = showLessonNumber ? `Lesson ${numStr}: ${les.title}` : les.title;
  nodes.push(makePdfBanner(eyebrow, headingTitle, les.subtitle, pageBreakBefore));

  for (const b of les.blocks) {
    switch (b.type) {
      case 'section_heading':
        nodes.push(makePdfSectionHeading(b.text));
        break;

      case 'subsection_heading':
        nodes.push({
          text: b.text,
          fontSize: 10.5,
          bold: true,
          color: C.NAVY,
          margin: [0, 8, 0, 3],
        });
        break;

      case 'para_heading':
        nodes.push({
          text: [
            { text: b.label, fontSize: 9.8, bold: true, color: C.TEAL },
            ...(b.title ? [{ text: ` — ${b.title}`, fontSize: 9.8, bold: true, color: C.NAVY }] : []),
          ],
          margin: [0, 7, 0, 2],
        });
        break;

      case 'paragraph':
        nodes.push({
          text: buildInlinePdf(b.text, { fontSize: 10, color: C.TEXT, boldColor: C.NAVY }),
          alignment: b.justify ? 'justify' : 'left',
          lineHeight: 1.24,
          margin: [0, 0, 0, 5],
        });
        break;

      case 'bold_line':
        nodes.push({
          text: buildInlinePdf(b.text, { fontSize: 10, color: C.NAVY, boldColor: C.NAVY }),
          margin: [0, 6, 0, 2],
        });
        break;

      case 'bullet':
        nodes.push({
          columns: [
            { text: '•', width: 10, fontSize: 10, bold: true, color: C.TEAL },
            { text: buildInlinePdf(b.text, { fontSize: 9.8, color: C.TEXT, boldColor: C.NAVY }), width: '*' },
          ],
          margin: [8, 0, 0, 3],
        });
        break;

      case 'vocab_card':
        nodes.push(makePdfCalloutCard(b.title, b.items, { fill: C.ICE, accent: C.TEAL, titleColor: C.TEAL }));
        break;

      case 'tips_card':
        nodes.push(makePdfCalloutCard(b.title, b.items, { fill: C.CREAM, accent: C.GOLD, titleColor: C.GOLD }));
        break;

      case 'dialogue_context':
        nodes.push({
          margin: [0, 3, 0, 6],
          table: {
            widths: ['*'],
            body: [
              [
                {
                  text: buildInlinePdf(b.text, { fontSize: 9.5, color: C.TEXT, boldColor: C.NAVY }),
                  fillColor: C.CREAM,
                  margin: [8, 6, 8, 6],
                },
              ],
            ],
          },
          layout: {
            hLineWidth: () => 0,
            vLineWidth: (i) => (i === 0 ? 2.5 : 0),
            vLineColor: () => C.GOLD,
            paddingLeft: () => 0,
            paddingRight: () => 0,
            paddingTop: () => 0,
            paddingBottom: () => 0,
          },
        });
        break;

      case 'dialogue_card':
        nodes.push({
          margin: [0, 3, 0, 8],
          table: {
            widths: ['*'],
            body: [
              [
                {
                  fillColor: C.SLATE_BG,
                  margin: [10, 7, 10, 7],
                  stack: b.lines.map((dl, idx) => ({
                    text: buildInlinePdf(dl, { fontSize: 9.8, color: C.TEXT, boldColor: C.NAVY }),
                    lineHeight: 1.24,
                    margin: [0, 0, 0, idx === b.lines.length - 1 ? 0 : 4],
                  })),
                },
              ],
            ],
          },
          layout: {
            hLineWidth: () => 0,
            vLineWidth: (i) => (i === 0 ? 2.5 : 0),
            vLineColor: () => C.NAVY,
            paddingLeft: () => 0,
            paddingRight: () => 0,
            paddingTop: () => 0,
            paddingBottom: () => 0,
          },
        });
        break;

      case 'table':
        nodes.push(makePdfTable(b.headers, b.rows));
        break;

      case 'exercise_heading':
        nodes.push(makePdfExerciseHeading(b.text));
        break;

      case 'exercise_subpart':
        nodes.push({
          text: b.text,
          fontSize: 9.8,
          bold: true,
          color: C.TEAL,
          margin: [0, 6, 0, 2],
        });
        break;

      case 'instruction':
        nodes.push({
          text: buildInlinePdf(b.text, { fontSize: 9, color: C.MUTED, italics: true, boldColor: C.NAVY }),
          margin: [0, 0, 0, 4],
        });
        break;

      case 'question': {
        const hasOpts = b.options && b.options.length > 0;
        const qStack = [
          {
            columns: [
              { text: `${b.num}.`, width: 20, fontSize: 9.8, bold: true, color: C.NAVY },
              {
                text: [
                  ...(b.isTrueFalse ? [{ text: '(   )  ', fontSize: 9.8, bold: true, color: C.TEAL }] : []),
                  ...buildInlinePdf(b.text, { fontSize: 9.8, color: C.TEXT, boldColor: C.NAVY }),
                ],
                width: '*',
                lineHeight: 1.2,
              },
            ],
            margin: [0, 1.5, 0, hasOpts ? 2 : 4.5],
          },
        ];

        if (hasOpts) {
          if (b.inlineOptions) {
            const runs = [];
            b.options.forEach((opt, idx) => {
              if (idx > 0) runs.push({ text: '     ', fontSize: 9.5 });
              if (opt.label) runs.push({ text: `${opt.label} `, fontSize: 9.5, bold: true, color: C.TEAL });
              runs.push(...buildInlinePdf(opt.text, { fontSize: 9.5, color: C.TEXT }));
            });
            qStack.push({ text: runs, margin: [24, 0, 0, 5] });
          } else {
            b.options.forEach((opt, idx) => {
              const isLast = idx === b.options.length - 1;
              qStack.push({
                text: [
                  ...(opt.label ? [{ text: `${opt.label} `, fontSize: 9.5, bold: true, color: C.TEAL }] : []),
                  ...buildInlinePdf(opt.text, { fontSize: 9.5, color: C.TEXT }),
                ],
                margin: [24, 0, 0, isLast ? 5 : 1.5],
              });
            });
          }
        }

        nodes.push({ stack: qStack, unbreakable: true });
        break;
      }

      case 'letter_item':
        nodes.push({
          columns: [
            { text: b.label, width: 18, fontSize: 9.5, bold: true, color: C.TEAL },
            { text: buildInlinePdf(b.text, { fontSize: 9.5, color: C.TEXT }), width: '*' },
          ],
          margin: [6, 0, 0, 2.5],
        });
        break;

      default:
        break;
    }
  }

  if (includeInlineAnswerKey && les.answerKey.length > 0) {
    nodes.push(makePdfSectionHeading('ANSWER KEY / GABARITO'));
    nodes.push(...buildAnswerKeyPdfNodes(les.answerKey));
  }

  return nodes;
}

export async function generatePdfBuffer(rawText, options = {}) {
  const wb = parseWorkbook(rawText, options);
  const { meta, lessons } = wb;

  if (lessons.length === 0) {
    throw new Error('Nenhum conteúdo válido encontrado para gerar o PDF.');
  }

  const content = [];

  if (meta.includeCover) {
    content.push(...buildCoverPdf(wb));
    if (lessons.length > 1) {
      content.push(...buildTocPdf(wb));
    }
  }

  lessons.forEach((les, idx) => {
    const breakBefore = meta.includeCover || idx > 0;
    content.push(
      ...buildLessonPdfNodes(
        les,
        breakBefore,
        meta.answerKeyPlacement === 'inline',
        meta.showLessonNumber
      )
    );
  });

  if (meta.answerKeyPlacement === 'end' && lessons.some((l) => l.answerKey.length > 0)) {
    const akEyebrow =
      meta.showLessonNumber || lessons.length > 1
        ? `COMPLETE SOLUTIONS  •  LESSONS 01–${String(lessons.length).padStart(2, '0')}`
        : 'COMPLETE SOLUTIONS';
    content.push(
      makePdfBanner(
        akEyebrow,
        'Answer Key / Gabarito',
        'Respostas completas de todos os exercícios para consulta e correção.',
        true
      )
    );

    for (const les of lessons) {
      if (!les.answerKey.length) continue;
      const numStr = String(les.num).padStart(2, '0');
      if (lessons.length > 1 || meta.showLessonNumber) {
        content.push({
          margin: [0, 10, 0, 4],
          unbreakable: true,
          table: {
            widths: ['*'],
            body: [
              [
                {
                  fillColor: C.ICE,
                  margin: [8, 4.5, 8, 4.5],
                  text: [
                    ...(meta.showLessonNumber
                      ? [{ text: `Lesson ${numStr}: `, fontSize: 9.8, bold: true, color: C.TEAL }]
                      : []),
                    { text: les.title, fontSize: 9.8, bold: true, color: C.NAVY },
                  ],
                },
              ],
            ],
          },
          layout: {
            hLineWidth: () => 0,
            vLineWidth: (i) => (i === 0 ? 2.5 : 0),
            vLineColor: () => C.TEAL,
            paddingLeft: () => 0,
            paddingRight: () => 0,
            paddingTop: () => 0,
            paddingBottom: () => 0,
          },
        });
      }
      content.push(...buildAnswerKeyPdfNodes(les.answerKey));
    }
  }

  const docDefinition = {
    pageSize: 'A4',
    pageMargins: meta.includePageHeader ? [52, 54, 52, 54] : [52, 46, 52, 46],
    info: {
      title: `${meta.bookTitle} — ${meta.edition}`,
      author: meta.teacher || 'Apostila Studio',
      subject: 'English Workbook',
    },
    defaultStyle: {
      font: 'Roboto',
      fontSize: 10,
      color: C.TEXT,
    },
    header: (currentPage) => {
      if (!meta.includePageHeader) return null;
      if (meta.includeCover && currentPage === 1) return null;
      return {
        margin: [52, 22, 52, 0],
        stack: [
          {
            columns: [
              { text: `${meta.bookTitle} — ${meta.edition}`.toUpperCase(), fontSize: 8, bold: true, color: C.NAVY },
              { text: `English Workbook  •  ${meta.level}`, fontSize: 8, color: C.MUTED, alignment: 'right' },
            ],
          },
          {
            canvas: [{ type: 'line', x1: 0, y1: 4, x2: 491, y2: 4, lineWidth: 0.5, lineColor: C.BORDER }],
          },
        ],
      };
    },
    footer: (currentPage, pageCount) => {
      if (!meta.includePageHeader) return null;
      if (meta.includeCover && currentPage === 1) return null;
      return {
        margin: [52, 12, 52, 0],
        stack: [
          {
            canvas: [{ type: 'line', x1: 0, y1: 0, x2: 491, y2: 0, lineWidth: 0.5, lineColor: C.BORDER }],
          },
          {
            margin: [0, 5, 0, 0],
            columns: [
              { text: 'English Studies  •  Reading, Vocabulary & Grammar', fontSize: 8, color: C.MUTED },
              {
                text: [
                  { text: 'Page ', color: C.MUTED },
                  { text: String(currentPage), bold: true, color: C.NAVY },
                  { text: ' of ', color: C.MUTED },
                  { text: String(pageCount), bold: true, color: C.NAVY },
                ],
                fontSize: 8,
                alignment: 'right',
              },
            ],
          },
        ],
      };
    },
    content,
  };

  const printer = getPrinter();
  const pdfDoc = printer.createPdfKitDocument(docDefinition);

  return new Promise((resolve, reject) => {
    const chunks = [];
    pdfDoc.on('data', (chunk) => chunks.push(chunk));
    pdfDoc.on('end', () => resolve(Buffer.concat(chunks)));
    pdfDoc.on('error', reject);
    pdfDoc.end();
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Use POST com { text, options }.' });
  }

  try {
    const { text, options = {} } = req.body || {};
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Cole o texto do WhatsApp antes de exportar.' });
    }

    const buffer = await generatePdfBuffer(text, options);
    const safeName = `${options.bookTitle || 'Apostila'} - ${options.edition || 'Formatada'}`
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '_') || 'apostila';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(buffer);
  } catch (err) {
    console.error('PDF Export Error:', err);
    return res.status(500).json({ error: err.message || 'Erro ao gerar arquivo PDF.' });
  }
}
