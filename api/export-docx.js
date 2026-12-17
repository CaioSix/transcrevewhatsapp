import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  Header,
  Footer,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  ShadingType,
  WidthType,
  VerticalAlign,
  PageBreak,
  PageNumber,
  TabStopType,
} from 'docx';
import { parseWorkbook, tokenizeInline } from '../shared/parser.js';

// Palette (matching our editorial Word design)
const HEX = {
  NAVY: '1B365D',
  TEAL: '0D7377',
  GOLD: 'C8963E',
  GOLD_LIGHT: 'E8C476',
  ICE: 'F0F5FA',
  ICE_ALT: 'F4F7FB',
  SLATE_BG: 'F7F9FC',
  CREAM: 'FDF8EE',
  BORDER: 'D5DFEA',
  TEXT: '222222',
  MUTED: '5A6577',
  WHITE: 'FFFFFF',
};

const FONT_MAIN = 'Calibri';
const FONT_MONO = 'Consolas';

// Helpers: pt -> half-points, cm -> twips
const hp = (pt) => Math.round(pt * 2);
const ptTwip = (pt) => Math.round(pt * 20);
const cmTwip = (cm) => Math.round(cm * 566.93);

function buildTextRuns(text, opts = {}) {
  const {
    size = 10.5,
    color = HEX.TEXT,
    bold = false,
    italic = false,
    boldColor = null,
  } = opts;

  const tokens = tokenizeInline(text);
  return tokens.map((tok) => {
    if (tok.code) {
      return new TextRun({
        text: tok.text,
        font: FONT_MONO,
        size: hp(Math.max(size - 1, 8.5)),
        bold: true,
        color: HEX.TEAL,
      });
    }
    const isBold = bold || tok.bold;
    const isItalic = italic || tok.italic;
    return new TextRun({
      text: tok.text,
      font: FONT_MAIN,
      size: hp(size),
      bold: isBold,
      italics: isItalic,
      color: isBold && boldColor ? boldColor : color,
    });
  });
}

function makeBannerParagraphs(eyebrow, title, subtitle = null, useHeading1 = true) {
  const out = [];

  out.push(
    new Paragraph({
      keepNext: true,
      spacing: { before: 0, after: 0, line: 252 },
      shading: { type: ShadingType.CLEAR, fill: HEX.NAVY },
      border: {
        top: { style: BorderStyle.SINGLE, size: 36, space: 6, color: HEX.NAVY },
        left: { style: BorderStyle.SINGLE, size: 36, space: 10, color: HEX.NAVY },
        right: { style: BorderStyle.SINGLE, size: 36, space: 10, color: HEX.NAVY },
      },
      children: [
        new TextRun({
          text: eyebrow.toUpperCase(),
          font: FONT_MAIN,
          size: hp(8.5),
          bold: true,
          color: HEX.GOLD_LIGHT,
        }),
      ],
    })
  );

  out.push(
    new Paragraph({
      heading: useHeading1 ? HeadingLevel.HEADING_1 : undefined,
      keepNext: true,
      spacing: { before: 0, after: subtitle ? 0 : ptTwip(10), line: 264 },
      shading: { type: ShadingType.CLEAR, fill: HEX.NAVY },
      border: {
        left: { style: BorderStyle.SINGLE, size: 36, space: 10, color: HEX.NAVY },
        right: { style: BorderStyle.SINGLE, size: 36, space: 10, color: HEX.NAVY },
        ...(subtitle
          ? {}
          : { bottom: { style: BorderStyle.SINGLE, size: 24, space: 8, color: HEX.GOLD } }),
      },
      children: [
        new TextRun({
          text: title,
          font: FONT_MAIN,
          size: hp(15),
          bold: true,
          color: HEX.WHITE,
        }),
      ],
    })
  );

  if (subtitle) {
    out.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 0, after: ptTwip(10) },
        shading: { type: ShadingType.CLEAR, fill: HEX.NAVY },
        border: {
          left: { style: BorderStyle.SINGLE, size: 36, space: 10, color: HEX.NAVY },
          right: { style: BorderStyle.SINGLE, size: 36, space: 10, color: HEX.NAVY },
          bottom: { style: BorderStyle.SINGLE, size: 24, space: 8, color: HEX.GOLD },
        },
        children: [
          new TextRun({
            text: subtitle,
            font: FONT_MAIN,
            size: hp(9.5),
            italics: true,
            color: 'D8E4F0',
          }),
        ],
      })
    );
  }

  return out;
}

function makeCalloutCard(title, items, { fill, accent, titleColor }) {
  const out = [];

  out.push(
    new Paragraph({
      keepNext: true,
      spacing: { before: ptTwip(8), after: ptTwip(2) },
      indent: { left: cmTwip(0.25), right: cmTwip(0.2) },
      shading: { type: ShadingType.CLEAR, fill },
      border: {
        top: { style: BorderStyle.SINGLE, size: 12, space: 5, color: fill },
        left: { style: BorderStyle.SINGLE, size: 24, space: 10, color: accent },
        right: { style: BorderStyle.SINGLE, size: 12, space: 6, color: fill },
      },
      children: [
        new TextRun({
          text: title.toUpperCase(),
          font: FONT_MAIN,
          size: hp(10),
          bold: true,
          color: titleColor,
        }),
      ],
    })
  );

  items.forEach((ln, idx) => {
    const isLast = idx === items.length - 1;
    const isBullet = ln.startsWith('- ') || ln.startsWith('• ');
    const numMatch = !isBullet ? ln.match(/^(\d+\.)\s+(.*)$/) : null;

    let children;
    let indent = { left: cmTwip(0.55), hanging: cmTwip(0.3), right: cmTwip(0.2) };

    if (isBullet) {
      children = [
        new TextRun({
          text: '▸ ',
          font: FONT_MAIN,
          size: hp(9.5),
          bold: true,
          color: titleColor,
        }),
        ...buildTextRuns(ln.slice(2).trim(), { size: 9.8, color: HEX.TEXT, boldColor: HEX.NAVY }),
      ];
    } else if (numMatch) {
      children = [
        new TextRun({
          text: `${numMatch[1]} `,
          font: FONT_MAIN,
          size: hp(9.8),
          bold: true,
          color: HEX.NAVY,
        }),
        ...buildTextRuns(numMatch[2], { size: 9.8, color: HEX.TEXT, boldColor: HEX.NAVY }),
      ];
    } else {
      indent = { left: cmTwip(0.25), right: cmTwip(0.2) };
      children = buildTextRuns(ln, { size: 9.8, color: HEX.TEXT, boldColor: HEX.NAVY });
    }

    out.push(
      new Paragraph({
        spacing: { before: ptTwip(1), after: ptTwip(isLast ? 8 : 2), line: 276 },
        indent,
        shading: { type: ShadingType.CLEAR, fill },
        border: {
          left: { style: BorderStyle.SINGLE, size: 24, space: 10, color: accent },
          right: { style: BorderStyle.SINGLE, size: 12, space: 6, color: fill },
          ...(isLast ? { bottom: { style: BorderStyle.SINGLE, size: 12, space: 6, color: fill } } : {}),
        },
        children,
      })
    );
  });

  return out;
}

function makeStyledTable(headers, rows) {
  const ncols = headers.length;
  let widthsCm;
  if (ncols === 3) {
    widthsCm = [3.2, 6.7, 6.7];
  } else if (ncols === 4) {
    const isTenses = rows.some((r) => (r[0] || '').includes('Continuous'));
    widthsCm = isTenses ? [3.8, 3.3, 5.2, 4.3] : [2.4, 3.6, 4.6, 6.0];
  } else {
    const w = +(16.6 / ncols).toFixed(2);
    widthsCm = Array(ncols).fill(w);
  }
  const colWidths = widthsCm.map(cmTwip);

  const tableRows = [];

  tableRows.push(
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: headers.map(
        (h, cIdx) =>
          new TableCell({
            width: { size: colWidths[cIdx], type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            shading: { type: ShadingType.CLEAR, fill: HEX.NAVY },
            margins: { top: 85, bottom: 85, left: 110, right: 110 },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: h,
                    font: FONT_MAIN,
                    size: hp(9.5),
                    bold: true,
                    color: HEX.WHITE,
                  }),
                ],
              }),
            ],
          })
      ),
    })
  );

  rows.forEach((rowData, rIdx) => {
    const fill = rIdx % 2 === 1 ? HEX.ICE_ALT : HEX.WHITE;
    tableRows.push(
      new TableRow({
        cantSplit: true,
        children: rowData.map(
          (cellText, cIdx) =>
            new TableCell({
              width: { size: colWidths[cIdx], type: WidthType.DXA },
              verticalAlign: VerticalAlign.CENTER,
              shading: { type: ShadingType.CLEAR, fill },
              margins: { top: 85, bottom: 85, left: 110, right: 110 },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0, line: 268 },
                  children: buildTextRuns(cellText, {
                    size: 9.5,
                    color: HEX.TEXT,
                    boldColor: cIdx === 0 ? HEX.NAVY : HEX.TEAL,
                  }),
                }),
              ],
            })
        ),
      })
    );
  });

  return new Table({
    width: { size: cmTwip(16.6), type: WidthType.DXA },
    columnWidths: colWidths,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: HEX.BORDER },
      bottom: { style: BorderStyle.SINGLE, size: 8, color: HEX.NAVY },
      left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
      right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: HEX.BORDER },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: HEX.BORDER },
    },
    rows: tableRows,
  });
}

function buildCoverChildren(wb) {
  const { meta, stats } = wb;
  const out = [];

  // Top Navy cover band
  out.push(
    new Table({
      width: { size: cmTwip(16.6), type: WidthType.DXA },
      columnWidths: [cmTwip(16.6)],
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        bottom: { style: BorderStyle.SINGLE, size: 30, color: HEX.GOLD },
        insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: cmTwip(16.6), type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: HEX.NAVY },
              margins: { top: 300, bottom: 300, left: 320, right: 320 },
              children: [
                new Paragraph({
                  spacing: { after: ptTwip(4) },
                  children: [
                    new TextRun({
                      text: `ENGLISH WORKBOOK  •  ${meta.level.toUpperCase()}`,
                      font: FONT_MAIN,
                      size: hp(10),
                      bold: true,
                      color: HEX.GOLD_LIGHT,
                    }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: ptTwip(2), after: 0 },
                  children: [
                    new TextRun({
                      text: 'APOSTILA DE INGLÊS',
                      font: FONT_MAIN,
                      size: hp(13),
                      color: HEX.WHITE,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  out.push(new Paragraph({ spacing: { before: ptTwip(52), after: 0 } }));

  out.push(
    new Paragraph({
      spacing: { after: ptTwip(6) },
      children: [
        new TextRun({
          text: meta.bookTitle,
          font: FONT_MAIN,
          size: hp(42),
          bold: true,
          color: HEX.NAVY,
        }),
      ],
    })
  );

  out.push(
    new Paragraph({
      spacing: { after: ptTwip(18) },
      border: { bottom: { style: BorderStyle.SINGLE, size: 18, space: 12, color: HEX.GOLD } },
      children: [
        new TextRun({
          text: meta.edition,
          font: FONT_MAIN,
          size: hp(25),
          italics: true,
          color: HEX.TEAL,
        }),
      ],
    })
  );

  out.push(
    new Paragraph({
      spacing: { before: ptTwip(14), after: ptTwip(10), line: 312 },
      children: [
        new TextRun({
          text: 'Reading Texts, Vocabulary, Dialogues, Grammar Reviews & Practice Exercises',
          font: FONT_MAIN,
          size: hp(14),
          bold: true,
          color: HEX.NAVY,
        }),
      ],
    })
  );

  out.push(
    new Paragraph({
      spacing: { after: ptTwip(24), line: 324 },
      children: [
        new TextRun({
          text: 'Material completo e estruturado para desenvolvimento de leitura, ampliação de vocabulário, formação de palavras, revisão gramatical e tradução — pronto para edição e impressão.',
          font: FONT_MAIN,
          size: hp(11.5),
          color: HEX.MUTED,
        }),
      ],
    })
  );

  out.push(new Paragraph({ spacing: { before: ptTwip(60), after: 0 } }));

  // 3-column stats strip
  const statCols = [cmTwip(5.5), cmTwip(5.6), cmTwip(5.5)];
  const statsItems = [
    [`${stats.lessons} ${stats.lessons === 1 ? 'LESSON' : 'LESSONS'}`, 'Reading, Dialogue & Grammar'],
    [`${stats.questions} EXERCISES`, 'Practice & Review Questions'],
    ['ANSWER KEY', meta.answerKeyPlacement === 'end' ? 'Complete Solutions at the Back' : 'Included After Each Lesson'],
  ];

  out.push(
    new Table({
      width: { size: cmTwip(16.6), type: WidthType.DXA },
      columnWidths: statCols,
      borders: {
        top: { style: BorderStyle.SINGLE, size: 12, color: HEX.TEAL },
        bottom: { style: BorderStyle.SINGLE, size: 6, color: HEX.BORDER },
        left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        insideVertical: { style: BorderStyle.SINGLE, size: 6, color: HEX.BORDER },
      },
      rows: [
        new TableRow({
          children: statsItems.map(
            ([big, small], idx) =>
              new TableCell({
                width: { size: statCols[idx], type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, fill: HEX.ICE },
                margins: { top: 150, bottom: 150, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: ptTwip(2) },
                    children: [
                      new TextRun({ text: big, font: FONT_MAIN, size: hp(11.5), bold: true, color: HEX.NAVY }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 0 },
                    children: [
                      new TextRun({ text: small, font: FONT_MAIN, size: hp(9), color: HEX.MUTED }),
                    ],
                  }),
                ],
              })
          ),
        }),
      ],
    })
  );

  out.push(new Paragraph({ spacing: { before: ptTwip(32), after: 0 } }));

  // Student info box
  out.push(
    new Table({
      width: { size: cmTwip(16.6), type: WidthType.DXA },
      columnWidths: [cmTwip(16.6)],
      borders: {
        left: { style: BorderStyle.SINGLE, size: 24, color: HEX.NAVY },
        top: { style: BorderStyle.SINGLE, size: 4, color: HEX.BORDER },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: HEX.BORDER },
        right: { style: BorderStyle.SINGLE, size: 4, color: HEX.BORDER },
        insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: cmTwip(16.6), type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: HEX.SLATE_BG },
              margins: { top: 140, bottom: 140, left: 200, right: 200 },
              children: [
                new Paragraph({
                  spacing: { after: ptTwip(4) },
                  children: [
                    new TextRun({ text: 'Student / Aluno(a): ', font: FONT_MAIN, size: hp(10.5), bold: true, color: HEX.NAVY }),
                    new TextRun({ text: '__________________________________________________________', font: FONT_MAIN, size: hp(10.5), color: HEX.MUTED }),
                  ],
                }),
                new Paragraph({
                  spacing: { after: 0 },
                  children: [
                    new TextRun({ text: 'Teacher / Professor: ', font: FONT_MAIN, size: hp(10.5), bold: true, color: HEX.NAVY }),
                    new TextRun({ text: `${meta.teacher || '______________________'}          `, font: FONT_MAIN, size: hp(10.5), color: meta.teacher ? HEX.TEXT : HEX.MUTED }),
                    new TextRun({ text: 'Edition: ', font: FONT_MAIN, size: hp(10.5), bold: true, color: HEX.NAVY }),
                    new TextRun({ text: `${meta.bookTitle} — ${meta.edition}`, font: FONT_MAIN, size: hp(10.5), color: HEX.TEXT }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  return out;
}

function buildTocChildren(wb) {
  const { lessons, meta } = wb;
  const out = [];
  out.push(new Paragraph({ children: [new PageBreak()] }));
  out.push(
    ...makeBannerParagraphs(
      `TABLE OF CONTENTS  •  ${lessons.length} LESSONS`,
      'Contents / Sumário',
      null,
      false
    )
  );

  const tocWidths = [cmTwip(1.2), cmTwip(11.9), cmTwip(3.5)];
  const rows = [];

  rows.push(
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: ['#', 'Lesson Title', 'Focus'].map(
        (h, idx) =>
          new TableCell({
            width: { size: tocWidths[idx], type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: HEX.NAVY },
            margins: { top: 80, bottom: 80, left: 90, right: 90 },
            children: [
              new Paragraph({
                alignment: idx === 0 ? AlignmentType.CENTER : AlignmentType.LEFT,
                spacing: { after: 0 },
                children: [new TextRun({ text: h, font: FONT_MAIN, size: hp(9.5), bold: true, color: HEX.WHITE })],
              }),
            ],
          })
      ),
    })
  );

  lessons.forEach((les, idx) => {
    const fill = idx % 2 === 1 ? HEX.ICE_ALT : HEX.WHITE;
    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: tocWidths[0], type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill },
            margins: { top: 55, bottom: 55, left: 80, right: 80 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 0 },
                children: [
                  new TextRun({ text: String(les.num).padStart(2, '0'), font: FONT_MAIN, size: hp(9), bold: true, color: HEX.TEAL }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: tocWidths[1], type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill },
            margins: { top: 55, bottom: 55, left: 90, right: 90 },
            children: [
              new Paragraph({
                spacing: { after: 0 },
                children: [new TextRun({ text: les.title, font: FONT_MAIN, size: hp(9), color: HEX.TEXT })],
              }),
            ],
          }),
          new TableCell({
            width: { size: tocWidths[2], type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill },
            margins: { top: 55, bottom: 55, left: 80, right: 80 },
            children: [
              new Paragraph({
                spacing: { after: 0 },
                children: [new TextRun({ text: les.category, font: FONT_MAIN, size: hp(8.5), italics: true, color: HEX.MUTED })],
              }),
            ],
          }),
        ],
      })
    );
  });

  if (meta.answerKeyPlacement === 'end' && lessons.some((l) => l.answerKey.length > 0)) {
    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          ['AK', AlignmentType.CENTER, HEX.NAVY],
          [`Answer Key / Gabarito — Complete Solutions (Lessons 01–${String(lessons.length).padStart(2, '0')})`, AlignmentType.LEFT, HEX.NAVY],
          ['Solutions', AlignmentType.LEFT, HEX.GOLD],
        ].map(
          ([txt, align, col], idx) =>
            new TableCell({
              width: { size: tocWidths[idx], type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: HEX.CREAM },
              margins: { top: 75, bottom: 75, left: 90, right: 90 },
              children: [
                new Paragraph({
                  alignment: align,
                  spacing: { after: 0 },
                  children: [new TextRun({ text: txt, font: FONT_MAIN, size: hp(9.2), bold: true, color: col })],
                }),
              ],
            })
        ),
      })
    );
  }

  out.push(
    new Table({
      width: { size: cmTwip(16.6), type: WidthType.DXA },
      columnWidths: tocWidths,
      borders: {
        top: { style: BorderStyle.SINGLE, size: 6, color: HEX.BORDER },
        bottom: { style: BorderStyle.SINGLE, size: 8, color: HEX.NAVY },
        left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: HEX.BORDER },
        insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
      },
      rows,
    })
  );

  return out;
}

function buildAnswerKeyParagraphs(answerKey) {
  const out = [];
  for (const item of answerKey) {
    if (item.type === 'ak_heading') {
      out.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: ptTwip(5), after: ptTwip(1.5) },
          children: [
            new TextRun({ text: item.text, font: FONT_MAIN, size: hp(9.5), bold: true, color: HEX.NAVY }),
          ],
        })
      );
    } else if (item.type === 'ak_note') {
      out.push(
        new Paragraph({
          spacing: { before: 0, after: ptTwip(2) },
          children: buildTextRuns(item.text, { size: 8.8, color: HEX.MUTED }),
        })
      );
    } else if (item.type === 'ak_item') {
      out.push(
        new Paragraph({
          indent: { left: cmTwip(0.6), hanging: cmTwip(0.6) },
          spacing: { before: 0, after: ptTwip(1.5), line: 268 },
          children: [
            new TextRun({ text: `${item.num} `, font: FONT_MAIN, size: hp(9.2), bold: true, color: HEX.TEAL }),
            ...buildTextRuns(item.text, { size: 9.2, color: HEX.TEXT, boldColor: HEX.NAVY }),
          ],
        })
      );
    } else if (item.type === 'ak_inline') {
      out.push(
        new Paragraph({
          indent: { left: cmTwip(0.25) },
          spacing: { before: 0, after: ptTwip(3), line: 276 },
          children: buildTextRuns(item.text, { size: 9.2, color: HEX.TEXT, boldColor: HEX.NAVY }),
        })
      );
    }
  }
  return out;
}

function buildLessonChildren(les, includeInlineAnswerKey, showLessonNumber) {
  const out = [];
  const numStr = String(les.num).padStart(2, '0');
  const eyebrow = showLessonNumber ? `Lesson ${numStr}  •  ${les.category}` : les.category;
  const headingTitle = showLessonNumber ? `Lesson ${numStr}: ${les.title}` : les.title;
  out.push(...makeBannerParagraphs(eyebrow, headingTitle, les.subtitle, true));

  for (const b of les.blocks) {
    switch (b.type) {
      case 'section_heading':
        out.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            keepNext: true,
            spacing: { before: ptTwip(12), after: ptTwip(5) },
            border: { bottom: { style: BorderStyle.SINGLE, size: 8, space: 3, color: HEX.TEAL } },
            children: [
              new TextRun({ text: b.text.toUpperCase(), font: FONT_MAIN, size: hp(11.5), bold: true, color: HEX.TEAL }),
            ],
          })
        );
        break;

      case 'subsection_heading':
        out.push(
          new Paragraph({
            keepNext: true,
            spacing: { before: ptTwip(9), after: ptTwip(3) },
            children: [
              new TextRun({ text: b.text, font: FONT_MAIN, size: hp(11), bold: true, color: HEX.NAVY }),
            ],
          })
        );
        break;

      case 'para_heading':
        out.push(
          new Paragraph({
            keepNext: true,
            spacing: { before: ptTwip(8), after: ptTwip(2) },
            children: [
              new TextRun({ text: b.label, font: FONT_MAIN, size: hp(10.2), bold: true, color: HEX.TEAL }),
              ...(b.title
                ? [new TextRun({ text: ` — ${b.title}`, font: FONT_MAIN, size: hp(10.2), bold: true, color: HEX.NAVY })]
                : []),
            ],
          })
        );
        break;

      case 'paragraph':
        out.push(
          new Paragraph({
            alignment: b.justify ? AlignmentType.JUSTIFIED : AlignmentType.LEFT,
            spacing: { before: 0, after: ptTwip(5.5), line: 282 },
            children: buildTextRuns(b.text, { size: 10.5, color: HEX.TEXT, boldColor: HEX.NAVY }),
          })
        );
        break;

      case 'bold_line':
        out.push(
          new Paragraph({
            keepNext: true,
            spacing: { before: ptTwip(7), after: ptTwip(2) },
            children: buildTextRuns(b.text, { size: 10.5, color: HEX.NAVY, boldColor: HEX.NAVY }),
          })
        );
        break;

      case 'bullet':
        out.push(
          new Paragraph({
            indent: { left: cmTwip(0.75), hanging: cmTwip(0.35) },
            spacing: { before: ptTwip(1), after: ptTwip(3) },
            children: [
              new TextRun({ text: '• ', font: FONT_MAIN, size: hp(10.2), bold: true, color: HEX.TEAL }),
              ...buildTextRuns(b.text, { size: 10.2, color: HEX.TEXT, boldColor: HEX.NAVY }),
            ],
          })
        );
        break;

      case 'vocab_card':
        out.push(...makeCalloutCard(b.title, b.items, { fill: HEX.ICE, accent: HEX.TEAL, titleColor: HEX.TEAL }));
        break;

      case 'tips_card':
        out.push(...makeCalloutCard(b.title, b.items, { fill: HEX.CREAM, accent: HEX.GOLD, titleColor: HEX.GOLD }));
        break;

      case 'dialogue_context':
        out.push(
          new Paragraph({
            spacing: { before: ptTwip(4), after: ptTwip(6) },
            indent: { left: cmTwip(0.25) },
            shading: { type: ShadingType.CLEAR, fill: HEX.CREAM },
            border: {
              left: { style: BorderStyle.SINGLE, size: 18, space: 8, color: HEX.GOLD },
              top: { style: BorderStyle.SINGLE, size: 8, space: 4, color: HEX.CREAM },
              bottom: { style: BorderStyle.SINGLE, size: 8, space: 4, color: HEX.CREAM },
              right: { style: BorderStyle.SINGLE, size: 8, space: 6, color: HEX.CREAM },
            },
            children: buildTextRuns(b.text, { size: 9.8, color: HEX.TEXT, boldColor: HEX.NAVY }),
          })
        );
        break;

      case 'dialogue_card':
        b.lines.forEach((dl, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === b.lines.length - 1;
          out.push(
            new Paragraph({
              spacing: { before: ptTwip(isFirst ? 4 : 2), after: ptTwip(isLast ? 8 : 3), line: 282 },
              indent: { left: cmTwip(0.35), right: cmTwip(0.25) },
              shading: { type: ShadingType.CLEAR, fill: HEX.SLATE_BG },
              border: {
                ...(isFirst ? { top: { style: BorderStyle.SINGLE, size: 10, space: 5, color: HEX.SLATE_BG } } : {}),
                ...(isLast ? { bottom: { style: BorderStyle.SINGLE, size: 10, space: 5, color: HEX.SLATE_BG } } : {}),
                left: { style: BorderStyle.SINGLE, size: 18, space: 10, color: HEX.NAVY },
                right: { style: BorderStyle.SINGLE, size: 10, space: 6, color: HEX.SLATE_BG },
              },
              children: buildTextRuns(dl, { size: 10.2, color: HEX.TEXT, boldColor: HEX.NAVY }),
            })
          );
        });
        break;

      case 'table':
        out.push(makeStyledTable(b.headers, b.rows));
        out.push(new Paragraph({ spacing: { before: 0, after: ptTwip(4) } }));
        break;

      case 'exercise_heading':
        out.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_3,
            keepNext: true,
            spacing: { before: ptTwip(10), after: ptTwip(3) },
            border: { bottom: { style: BorderStyle.SINGLE, size: 4, space: 2, color: HEX.BORDER } },
            children: [
              new TextRun({ text: b.text, font: FONT_MAIN, size: hp(10.8), bold: true, color: HEX.NAVY }),
            ],
          })
        );
        break;

      case 'exercise_subpart':
        out.push(
          new Paragraph({
            keepNext: true,
            spacing: { before: ptTwip(7), after: ptTwip(2) },
            children: [
              new TextRun({ text: b.text, font: FONT_MAIN, size: hp(10.2), bold: true, color: HEX.TEAL }),
            ],
          })
        );
        break;

      case 'instruction':
        out.push(
          new Paragraph({
            keepNext: true,
            spacing: { before: ptTwip(1), after: ptTwip(4) },
            children: buildTextRuns(b.text, { size: 9.5, color: HEX.MUTED, italic: true, boldColor: HEX.NAVY }),
          })
        );
        break;

      case 'question': {
        const hasOpts = b.options && b.options.length > 0;
        out.push(
          new Paragraph({
            keepNext: hasOpts,
            indent: { left: cmTwip(0.75), hanging: cmTwip(0.75) },
            spacing: { before: ptTwip(2), after: ptTwip(hasOpts ? 2 : 5), line: 276 },
            children: [
              new TextRun({ text: `${b.num}. `, font: FONT_MAIN, size: hp(10.2), bold: true, color: HEX.NAVY }),
              ...(b.isTrueFalse
                ? [new TextRun({ text: '(   )  ', font: FONT_MAIN, size: hp(10.2), bold: true, color: HEX.TEAL })]
                : []),
              ...buildTextRuns(b.text, { size: 10.2, color: HEX.TEXT, boldColor: HEX.NAVY }),
            ],
          })
        );

        if (hasOpts) {
          if (b.inlineOptions) {
            const runs = [];
            b.options.forEach((opt, idx) => {
              if (idx > 0) {
                runs.push(new TextRun({ text: '      ', font: FONT_MAIN, size: hp(10) }));
              }
              if (opt.label) {
                runs.push(new TextRun({ text: `${opt.label} `, font: FONT_MAIN, size: hp(10), bold: true, color: HEX.TEAL }));
              }
              runs.push(...buildTextRuns(opt.text, { size: 10, color: HEX.TEXT }));
            });
            out.push(
              new Paragraph({
                indent: { left: cmTwip(1.15) },
                spacing: { before: 0, after: ptTwip(5), line: 268 },
                children: runs,
              })
            );
          } else {
            b.options.forEach((opt, idx) => {
              const isLast = idx === b.options.length - 1;
              out.push(
                new Paragraph({
                  keepNext: !isLast,
                  indent: { left: cmTwip(1.15) },
                  spacing: { before: 0, after: ptTwip(isLast ? 5 : 1.5), line: 268 },
                  children: [
                    ...(opt.label
                      ? [new TextRun({ text: `${opt.label} `, font: FONT_MAIN, size: hp(10), bold: true, color: HEX.TEAL })]
                      : []),
                    ...buildTextRuns(opt.text, { size: 10, color: HEX.TEXT }),
                  ],
                })
              );
            });
          }
        }
        break;
      }

      case 'letter_item':
        out.push(
          new Paragraph({
            indent: { left: cmTwip(0.85), hanging: cmTwip(0.65) },
            spacing: { before: ptTwip(1), after: ptTwip(3) },
            children: [
              new TextRun({ text: `${b.label} `, font: FONT_MAIN, size: hp(10), bold: true, color: HEX.TEAL }),
              ...buildTextRuns(b.text, { size: 10, color: HEX.TEXT }),
            ],
          })
        );
        break;

      default:
        break;
    }
  }

  if (includeInlineAnswerKey && les.answerKey.length > 0) {
    out.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        keepNext: true,
        spacing: { before: ptTwip(12), after: ptTwip(4) },
        border: { bottom: { style: BorderStyle.SINGLE, size: 8, space: 3, color: HEX.GOLD } },
        children: [
          new TextRun({ text: 'ANSWER KEY / GABARITO', font: FONT_MAIN, size: hp(11), bold: true, color: HEX.NAVY }),
        ],
      })
    );
    out.push(...buildAnswerKeyParagraphs(les.answerKey));
  }

  return out;
}

export async function generateDocxBuffer(rawText, options = {}) {
  const wb = parseWorkbook(rawText, options);
  const { meta, lessons } = wb;

  if (lessons.length === 0) {
    throw new Error('Nenhum conteúdo válido encontrado para gerar o Word.');
  }

  const children = [];

  if (meta.includeCover) {
    children.push(...buildCoverChildren(wb));
    if (lessons.length > 1) {
      children.push(...buildTocChildren(wb));
    }
  }

  lessons.forEach((les, idx) => {
    if (meta.includeCover || idx > 0) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
    children.push(
      ...buildLessonChildren(les, meta.answerKeyPlacement === 'inline', meta.showLessonNumber)
    );
  });

  // Back Answer Key section
  if (meta.answerKeyPlacement === 'end' && lessons.some((l) => l.answerKey.length > 0)) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    const akEyebrow =
      meta.showLessonNumber || lessons.length > 1
        ? `COMPLETE SOLUTIONS  •  LESSONS 01–${String(lessons.length).padStart(2, '0')}`
        : 'COMPLETE SOLUTIONS';
    children.push(
      ...makeBannerParagraphs(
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
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            keepNext: true,
            spacing: { before: ptTwip(12), after: ptTwip(4) },
            indent: { left: cmTwip(0.15) },
            shading: { type: ShadingType.CLEAR, fill: HEX.ICE },
            border: {
              left: { style: BorderStyle.SINGLE, size: 18, space: 8, color: HEX.TEAL },
              top: { style: BorderStyle.SINGLE, size: 6, space: 3, color: HEX.ICE },
              bottom: { style: BorderStyle.SINGLE, size: 6, space: 3, color: HEX.ICE },
              right: { style: BorderStyle.SINGLE, size: 6, space: 4, color: HEX.ICE },
            },
            children: [
              ...(meta.showLessonNumber
                ? [new TextRun({ text: `Lesson ${numStr}: `, font: FONT_MAIN, size: hp(10.5), bold: true, color: HEX.TEAL })]
                : []),
              new TextRun({ text: les.title, font: FONT_MAIN, size: hp(10.5), bold: true, color: HEX.NAVY }),
            ],
          })
        );
      }
      children.push(...buildAnswerKeyParagraphs(les.answerKey));
    }
  }

  const headerParagraph = new Paragraph({
    spacing: { after: ptTwip(4) },
    tabStops: [{ type: TabStopType.RIGHT, position: cmTwip(16.6) }],
    border: { bottom: { style: BorderStyle.SINGLE, size: 4, space: 4, color: HEX.BORDER } },
    children: [
      new TextRun({ text: `${meta.bookTitle} — ${meta.edition}`.toUpperCase(), font: FONT_MAIN, size: hp(8.5), bold: true, color: HEX.NAVY }),
      new TextRun({ text: `\tEnglish Workbook  •  ${meta.level}`, font: FONT_MAIN, size: hp(8.5), color: HEX.MUTED }),
    ],
  });

  const footerParagraph = new Paragraph({
    spacing: { before: ptTwip(4) },
    tabStops: [{ type: TabStopType.RIGHT, position: cmTwip(16.6) }],
    border: { top: { style: BorderStyle.SINGLE, size: 4, space: 4, color: HEX.BORDER } },
    children: [
      new TextRun({ text: 'English Studies  •  Reading, Vocabulary & Grammar\tPage ', font: FONT_MAIN, size: hp(8.5), color: HEX.MUTED }),
      new TextRun({ children: [PageNumber.CURRENT], font: FONT_MAIN, size: hp(8.5), color: HEX.NAVY }),
      new TextRun({ text: ' of ', font: FONT_MAIN, size: hp(8.5), color: HEX.MUTED }),
      new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT_MAIN, size: hp(8.5), color: HEX.NAVY }),
    ],
  });

  const doc = new Document({
    title: `${meta.bookTitle} — ${meta.edition}`,
    creator: meta.teacher || 'Apostila Studio',
    styles: {
      default: {
        document: {
          run: { font: FONT_MAIN, size: hp(10.5), color: HEX.TEXT },
          paragraph: { spacing: { line: 276, after: ptTwip(4.5) } },
        },
      },
    },
    sections: [
      {
        properties: {
          titlePage: meta.includeCover && meta.includePageHeader,
          page: {
            size: { width: cmTwip(21.0), height: cmTwip(29.7) },
            margin: {
              top: cmTwip(2.0),
              bottom: cmTwip(2.0),
              left: cmTwip(2.2),
              right: cmTwip(2.2),
              header: cmTwip(1.0),
              footer: cmTwip(1.0),
            },
          },
        },
        ...(meta.includePageHeader
          ? {
              headers: { default: new Header({ children: [headerParagraph] }) },
              footers: { default: new Footer({ children: [footerParagraph] }) },
            }
          : {}),
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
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

    const buffer = await generateDocxBuffer(text, options);
    const safeName = `${options.bookTitle || 'Apostila'} - ${options.edition || 'Formatada'}`
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '_') || 'apostila';

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.docx"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(buffer);
  } catch (err) {
    console.error('DOCX Export Error:', err);
    return res.status(500).json({ error: err.message || 'Erro ao gerar arquivo Word (.docx).' });
  }
}
