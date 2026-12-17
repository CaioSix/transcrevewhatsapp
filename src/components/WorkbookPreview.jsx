import React from 'react';
import { tokenizeInline } from '../../shared/parser.js';

function InlineText({ text, boldColor }) {
  const tokens = tokenizeInline(text);
  return (
    <>
      {tokens.map((tok, idx) => {
        if (tok.code) {
          return (
            <code key={idx} className="doc-code">
              {tok.text}
            </code>
          );
        }
        const style = {};
        if (tok.bold && boldColor) style.color = boldColor;
        if (tok.bold && tok.italic) {
          return (
            <strong key={idx} style={style}>
              <em>{tok.text}</em>
            </strong>
          );
        }
        if (tok.bold) {
          return (
            <strong key={idx} style={style}>
              {tok.text}
            </strong>
          );
        }
        if (tok.italic) {
          return <em key={idx}>{tok.text}</em>;
        }
        return <React.Fragment key={idx}>{tok.text}</React.Fragment>;
      })}
    </>
  );
}

function CalloutCard({ title, items, variant }) {
  const isVocab = variant === 'vocab';
  return (
    <div className={`doc-card ${isVocab ? 'doc-card-vocab' : 'doc-card-tips'}`}>
      <div className="doc-card-title">{title.toUpperCase()}</div>
      <div className="doc-card-body">
        {items.map((ln, idx) => {
          const isBullet = ln.startsWith('- ') || ln.startsWith('• ');
          const numMatch = !isBullet ? ln.match(/^(\d+\.)\s+(.*)$/) : null;

          if (isBullet) {
            return (
              <div key={idx} className="doc-card-row">
                <span className="doc-card-bullet">▸</span>
                <span>
                  <InlineText text={ln.slice(2).trim()} boldColor="#1B365D" />
                </span>
              </div>
            );
          }
          if (numMatch) {
            return (
              <div key={idx} className="doc-card-row">
                <span className="doc-card-num">{numMatch[1]}</span>
                <span>
                  <InlineText text={numMatch[2]} boldColor="#1B365D" />
                </span>
              </div>
            );
          }
          return (
            <div key={idx} className="doc-card-note">
              <InlineText text={ln} boldColor="#1B365D" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AnswerKeyBlock({ items }) {
  return (
    <div className="doc-ak-list">
      {items.map((item, idx) => {
        if (item.type === 'ak_heading') {
          return (
            <div key={idx} className="doc-ak-heading">
              {item.text}
            </div>
          );
        }
        if (item.type === 'ak_note') {
          return (
            <div key={idx} className="doc-ak-note">
              <InlineText text={item.text} />
            </div>
          );
        }
        if (item.type === 'ak_item') {
          return (
            <div key={idx} className="doc-ak-item">
              <span className="doc-ak-num">{item.num}</span>
              <span>
                <InlineText text={item.text} boldColor="#1B365D" />
              </span>
            </div>
          );
        }
        return (
          <div key={idx} className="doc-ak-inline">
            <InlineText text={item.text} boldColor="#1B365D" />
          </div>
        );
      })}
    </div>
  );
}

function LessonView({ lesson, showInlineAnswerKey, showLessonNumber }) {
  const numStr = String(lesson.num).padStart(2, '0');

  return (
    <article className="doc-lesson">
      <div className="doc-banner">
        <div className="doc-banner-eyebrow">
          {showLessonNumber ? (
            <>
              LESSON {numStr} &nbsp;•&nbsp; {lesson.category.toUpperCase()}
            </>
          ) : (
            lesson.category.toUpperCase()
          )}
        </div>
        <h2 className="doc-banner-title">
          {showLessonNumber ? `Lesson ${numStr}: ${lesson.title}` : lesson.title}
        </h2>
        {lesson.subtitle && <div className="doc-banner-subtitle">{lesson.subtitle}</div>}
      </div>

      {lesson.blocks.map((b, idx) => {
        switch (b.type) {
          case 'section_heading':
            return (
              <h3 key={idx} className="doc-section-heading">
                {b.text.toUpperCase()}
              </h3>
            );

          case 'subsection_heading':
            return (
              <h4 key={idx} className="doc-subsection-heading">
                {b.text}
              </h4>
            );

          case 'para_heading':
            return (
              <div key={idx} className="doc-para-heading">
                <span className="doc-para-label">{b.label}</span>
                {b.title && <span className="doc-para-title"> — {b.title}</span>}
              </div>
            );

          case 'paragraph':
            return (
              <p key={idx} className={`doc-p ${b.justify ? 'doc-p-justify' : ''}`}>
                <InlineText text={b.text} boldColor="#1B365D" />
              </p>
            );

          case 'bold_line':
            return (
              <div key={idx} className="doc-bold-line">
                <InlineText text={b.text} boldColor="#1B365D" />
              </div>
            );

          case 'bullet':
            return (
              <div key={idx} className="doc-bullet">
                <span className="doc-bullet-dot">•</span>
                <span>
                  <InlineText text={b.text} boldColor="#1B365D" />
                </span>
              </div>
            );

          case 'vocab_card':
            return <CalloutCard key={idx} title={b.title} items={b.items} variant="vocab" />;

          case 'tips_card':
            return <CalloutCard key={idx} title={b.title} items={b.items} variant="tips" />;

          case 'dialogue_context':
            return (
              <div key={idx} className="doc-dialogue-context">
                <InlineText text={b.text} boldColor="#1B365D" />
              </div>
            );

          case 'dialogue_card':
            return (
              <div key={idx} className="doc-dialogue-card">
                {b.lines.map((dl, dIdx) => (
                  <p key={dIdx} className="doc-dialogue-line">
                    <InlineText text={dl} boldColor="#1B365D" />
                  </p>
                ))}
              </div>
            );

          case 'table':
            return (
              <div key={idx} className="doc-table-wrap">
                <table className="doc-table">
                  <thead>
                    <tr>
                      {b.headers.map((h, hIdx) => (
                        <th key={hIdx}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx}>
                            <InlineText
                              text={cell}
                              boldColor={cIdx === 0 ? '#1B365D' : '#0D7377'}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'exercise_heading':
            return (
              <h4 key={idx} className="doc-exercise-heading">
                {b.text}
              </h4>
            );

          case 'exercise_subpart':
            return (
              <div key={idx} className="doc-exercise-subpart">
                {b.text}
              </div>
            );

          case 'instruction':
            return (
              <div key={idx} className="doc-instruction">
                <InlineText text={b.text} boldColor="#1B365D" />
              </div>
            );

          case 'question':
            return (
              <div key={idx} className="doc-question">
                <div className="doc-question-stem">
                  <span className="doc-q-num">{b.num}.</span>
                  <span>
                    {b.isTrueFalse && <span className="doc-tf-box">( &nbsp; )&nbsp;</span>}
                    <InlineText text={b.text} boldColor="#1B365D" />
                  </span>
                </div>
                {b.options && b.options.length > 0 && (
                  <div className={`doc-options ${b.inlineOptions ? 'doc-options-inline' : ''}`}>
                    {b.options.map((opt, oIdx) => (
                      <div key={oIdx} className="doc-option">
                        {opt.label && <span className="doc-opt-label">{opt.label}</span>}{' '}
                        <InlineText text={opt.text} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );

          case 'letter_item':
            return (
              <div key={idx} className="doc-letter-item">
                <span className="doc-opt-label">{b.label}</span>
                <span>
                  <InlineText text={b.text} />
                </span>
              </div>
            );

          default:
            return null;
        }
      })}

      {showInlineAnswerKey && lesson.answerKey.length > 0 && (
        <div className="doc-inline-ak">
          <h3 className="doc-section-heading doc-section-heading-gold">ANSWER KEY / GABARITO</h3>
          <AnswerKeyBlock items={lesson.answerKey} />
        </div>
      )}
    </article>
  );
}

export default function WorkbookPreview({ workbook, activeTab, previewRef }) {
  const { meta, stats, lessons } = workbook;
  const hasAnswerKeys = lessons.some((l) => l.answerKey.length > 0);
  const showAll = activeTab === 'all';
  const showCoverAndToc = meta.includeCover && (showAll || activeTab === 'cover');
  const visibleLessons = showAll
    ? lessons
    : lessons.filter((l) => String(l.num) === activeTab);
  const showBackAnswerKey =
    meta.answerKeyPlacement === 'end' &&
    hasAnswerKeys &&
    (showAll || activeTab === 'answer-key');

  return (
    <div className="doc-sheet" ref={previewRef}>
      {showCoverAndToc && (
        <>
          <section className="doc-cover">
            <div className="doc-cover-top">
              <div className="doc-cover-eyebrow">
                ENGLISH WORKBOOK &nbsp;•&nbsp; {meta.level.toUpperCase()}
              </div>
              <div className="doc-cover-tag">APOSTILA DE INGLÊS</div>
            </div>

            <div className="doc-cover-main">
              <h1 className="doc-cover-title">{meta.bookTitle}</h1>
              <div className="doc-cover-edition">{meta.edition}</div>
              <p className="doc-cover-sub">
                Reading Texts, Vocabulary, Dialogues, Grammar Reviews &amp; Practice Exercises
              </p>
              <p className="doc-cover-desc">
                Material completo e estruturado para desenvolvimento de leitura, ampliação de
                vocabulário, formação de palavras, revisão gramatical e tradução — pronto para
                edição no Word ou impressão em PDF.
              </p>
            </div>

            <div className="doc-cover-stats">
              <div className="doc-cover-stat">
                <strong>
                  {stats.lessons} {stats.lessons === 1 ? 'LESSON' : 'LESSONS'}
                </strong>
                <span>Reading, Dialogue &amp; Grammar</span>
              </div>
              <div className="doc-cover-stat">
                <strong>{stats.questions} EXERCISES</strong>
                <span>Practice &amp; Review Questions</span>
              </div>
              <div className="doc-cover-stat">
                <strong>ANSWER KEY</strong>
                <span>
                  {meta.answerKeyPlacement === 'end'
                    ? 'Solutions at the Back'
                    : 'After Each Lesson'}
                </span>
              </div>
            </div>

            <div className="doc-cover-student">
              <div>
                <strong>Student / Aluno(a):</strong>{' '}
                <span className="doc-line-blank">____________________________________</span>
              </div>
              <div>
                <strong>Teacher / Professor:</strong>{' '}
                {meta.teacher || <span className="doc-line-blank">______________________</span>}{' '}
                &nbsp;&nbsp;|&nbsp;&nbsp; <strong>Edition:</strong> {meta.bookTitle} —{' '}
                {meta.edition}
              </div>
            </div>
          </section>

          {lessons.length > 1 && (
            <section className="doc-toc">
              <div className="doc-banner">
                <div className="doc-banner-eyebrow">
                  TABLE OF CONTENTS &nbsp;•&nbsp; {lessons.length} LESSONS
                </div>
                <h2 className="doc-banner-title">Contents / Sumário</h2>
              </div>
              <table className="doc-table doc-toc-table">
                <thead>
                  <tr>
                    <th style={{ width: '48px', textAlign: 'center' }}>#</th>
                    <th>Lesson Title</th>
                    <th style={{ width: '150px' }}>Focus</th>
                  </tr>
                </thead>
                <tbody>
                  {lessons.map((les) => (
                    <tr key={les.num}>
                      <td style={{ textAlign: 'center', fontWeight: 700, color: '#0D7377' }}>
                        {String(les.num).padStart(2, '0')}
                      </td>
                      <td>{les.title}</td>
                      <td style={{ fontStyle: 'italic', color: '#5A6577' }}>{les.category}</td>
                    </tr>
                  ))}
                  {meta.answerKeyPlacement === 'end' && hasAnswerKeys && (
                    <tr className="doc-toc-ak-row">
                      <td style={{ textAlign: 'center', fontWeight: 700, color: '#1B365D' }}>AK</td>
                      <td style={{ fontWeight: 700, color: '#1B365D' }}>
                        Answer Key / Gabarito — Complete Solutions (Lessons 01–
                        {String(lessons.length).padStart(2, '0')})
                      </td>
                      <td style={{ fontWeight: 700, color: '#C8963E' }}>Solutions</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
          )}
        </>
      )}

      {visibleLessons.map((les) => (
        <LessonView
          key={les.num}
          lesson={les}
          showInlineAnswerKey={meta.answerKeyPlacement === 'inline'}
          showLessonNumber={meta.showLessonNumber}
        />
      ))}

      {showBackAnswerKey && (
        <section className="doc-ak-section">
          <div className="doc-banner">
            <div className="doc-banner-eyebrow">
              {meta.showLessonNumber || lessons.length > 1 ? (
                <>
                  COMPLETE SOLUTIONS &nbsp;•&nbsp; LESSONS 01–
                  {String(lessons.length).padStart(2, '0')}
                </>
              ) : (
                'COMPLETE SOLUTIONS'
              )}
            </div>
            <h2 className="doc-banner-title">Answer Key / Gabarito</h2>
            <div className="doc-banner-subtitle">
              Respostas completas de todos os exercícios para consulta e correção.
            </div>
          </div>

          {lessons.map((les) => {
            if (!les.answerKey.length) return null;
            const numStr = String(les.num).padStart(2, '0');
            return (
              <div key={les.num} className="doc-ak-lesson">
                {(lessons.length > 1 || meta.showLessonNumber) && (
                  <div className="doc-ak-lesson-header">
                    {meta.showLessonNumber && (
                      <span className="doc-ak-lesson-num">Lesson {numStr}: </span>
                    )}
                    <span className="doc-ak-lesson-title">{les.title}</span>
                  </div>
                )}
                <AnswerKeyBlock items={les.answerKey} />
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
