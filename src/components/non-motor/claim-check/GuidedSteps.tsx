'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import type { NonMotorClaim, SiteNotes } from '@/types/non-motor';
import { buildMessage1, buildMessage2 } from '@/lib/non-motor/claim-check/request-builder';
import {
  parseFacts, parseDoubts, parseQuestions, parseSuggestion, parseSectionBlocks,
} from '@/lib/non-motor/claim-check/parse-answer';
import { checkSection, claimedTotal } from '@/lib/non-motor/claim-check/checks';
import { REQUIRED_DOCS, missingWarnings } from '@/lib/non-motor/claim-check/required-docs';
import { draftableSections } from '@/lib/non-motor/claim-check/locks';
import { MARINE_WRITING_RULES } from '@/lib/non-motor/claim-check/writing-rules';
import type { ClaimCheckRun, DraftSection, Suggestion } from '@/lib/non-motor/claim-check/types';
import { CopyButton } from './CopyButton';
import { cellInput } from '../report/ui';

const NO_FACTS = 'No facts found — paste the whole answer including the lines starting with F1';
const NO_SECTIONS = 'No sections found — paste the whole answer including the lines that start with ===';
const BTN = 'min-h-[44px] rounded-xl border border-border px-4 text-xs font-medium hover:bg-muted';
const HELP = 'text-xs text-[var(--color-neutral-900)]';
const STEP_COUNT = 6;
const HELP_TEXT = "If NotebookLM says it cannot: daily limit reached, try again tomorrow or continue by hand-copying. File refused, save it as PDF first.";

type Parsed1 = Pick<ClaimCheckRun, 'facts' | 'doubts' | 'questions' | 'suggestion'>;

export function formatSiteNotes(n: SiteNotes | undefined): string {
  return `SURVEYOR'S SITE NOTES\n\nSeen by me:\n${n?.seen ?? ''}\n\nTold to me:\n${n?.told ?? ''}\n\nDone by me:\n${n?.done ?? ''}`;
}

const newId = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `run-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function Step({ n, current, done, title, children }: {
  n: number; current: boolean; done: boolean; title: string; children: ReactNode;
}) {
  return (
    <li
      aria-current={current ? 'step' : undefined}
      className={`rounded-xl border p-4 space-y-3 ${current ? 'border-primary' : 'border-border'}`}
    >
      <h3 className="text-sm font-semibold">Step {n}: {title}{done ? ' (done)' : ''}</h3>
      {children}
      <p className={HELP}>{HELP_TEXT}</p>
    </li>
  );
}

function DoneBox({ done, onToggle, label }: { done: boolean; onToggle: () => void; label: string }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <input id={id} type="checkbox" checked={done} onChange={onToggle} className="h-5 w-5" />
      <label htmlFor={id} className="text-xs font-medium">{label}</label>
    </div>
  );
}

function suggestionLines(s: Suggestion | null): string[] {
  return [
    `Origin: ${s?.origin ?? 'not clear'}`,
    `Loss: ${s?.loss ?? 'not clear'}`,
    `Outcome: ${s?.outcome ?? 'not clear'}`,
    `Evidence: ${s?.evidence || 'not clear'}`,
  ];
}

export function GuidedSteps({ claim, onRun }: { claim: NonMotorClaim; onRun: (run: ClaimCheckRun) => void }) {
  const uid = useId();
  const [manualDone, setManualDone] = useState<ReadonlySet<number>>(new Set());
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [text1, setText1] = useState('');
  const [text2, setText2] = useState('');
  const [parsed1, setParsed1] = useState<Parsed1 | null>(null);
  const [msg1, setMsg1] = useState('');
  const [drafts, setDrafts] = useState<DraftSection[] | null>(null);
  const [msg2, setMsg2] = useState('');
  const lastRun = useRef('');

  const toggleDone = (n: number) =>
    setManualDone((s) => { const next = new Set(s); if (next.has(n)) next.delete(n); else next.add(n); return next; });
  const toggleDoc = (id: string) =>
    setTicked((s) => { const next = new Set(s); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const isDone = (n: number): boolean =>
    n === 4 ? parsed1 !== null : n === 6 ? drafts !== null : manualDone.has(n);
  const doneCount = [1, 2, 3, 4, 5, 6].filter(isDone).length;
  const currentStep = [1, 2, 3, 4, 5, 6].find((n) => !isDone(n)) ?? 0;

  function checkAnswer1() {
    const facts = parseFacts(text1);
    setDrafts(null);
    setMsg2('');
    lastRun.current = '';
    if (facts.length === 0) {
      setParsed1(null);
      setMsg1(NO_FACTS);
      return;
    }
    const next: Parsed1 = {
      facts, doubts: parseDoubts(text1), questions: parseQuestions(text1), suggestion: parseSuggestion(text1),
    };
    setParsed1(next);
    setMsg1(`${next.facts.length} facts, ${next.doubts.length} doubts, ${next.questions.length} questions`);
  }

  function checkAnswer2() {
    if (!parsed1) { setMsg2('Finish step 4 first'); return; }
    // Only draftable sections are passed, so a locked header in the paste is ignored.
    const blocks = parseSectionBlocks(text2, draftableSections(claim.sections), claim.sections);
    const total = claimedTotal(claim);
    const built: DraftSection[] = Object.entries(blocks)
      .filter(([, body]) => body.trim() !== '')
      .map(([key, body]) => ({
        key,
        sentences: checkSection(body, parsed1.facts, claim.siteNotes, { sectionKey: key, claimedTotal: total }),
      }));
    if (built.length === 0) { setDrafts(null); setMsg2(NO_SECTIONS); return; }
    setDrafts(built);
    setMsg2(`${built.length} sections found`);
    const sig = JSON.stringify([parsed1.facts, built]);
    if (sig === lastRun.current) return;
    lastRun.current = sig;
    onRun({ id: newId(), createdAt: Date.now(), ...parsed1, drafts: built });
  }

  const claimName = claim.insuredName || claim.ourRef || 'your claim';
  const warnings = missingWarnings(ticked);
  const id1 = `${uid}-a1`;
  const id2 = `${uid}-a2`;
  const step = (n: number) => ({ n, current: currentStep === n, done: isDone(n) });

  return (
    <section aria-label="Guided steps" className="space-y-4">
      <div className="flex items-center gap-3">
        <label htmlFor={`${uid}-p`} className="text-xs font-medium">Steps done</label>
        <progress id={`${uid}-p`} value={doneCount} max={STEP_COUNT} className="w-48" />
        <span className="text-xs">{doneCount} of {STEP_COUNT}</span>
      </div>
      <ol className="space-y-4 list-none p-0">
        <Step {...step(1)} title={`Open NotebookLM and make a new notebook named ${claimName}`}>
          <a href="https://notebooklm.google.com" target="_blank" rel="noopener noreferrer"
            className={`${BTN} inline-flex items-center`}>Open NotebookLM</a>
          <DoneBox done={isDone(1)} onToggle={() => toggleDone(1)} label="I made the notebook" />
        </Step>

        <Step {...step(2)} title="Add these files">
          <fieldset className="space-y-1">
            <legend className="text-xs font-medium">Tick what you have</legend>
            {REQUIRED_DOCS.map((d) => (
              <div key={d.id} className="flex items-center gap-2">
                <input id={`${uid}-d-${d.id}`} type="checkbox" checked={ticked.has(d.id)}
                  onChange={() => toggleDoc(d.id)} className="h-5 w-5" />
                <label htmlFor={`${uid}-d-${d.id}`} className="text-xs">{d.label}</label>
              </div>
            ))}
          </fieldset>
          {warnings.map((w) => <p key={w} className="text-xs font-medium text-amber-700">{w}</p>)}
          <p className="text-xs font-semibold">Do not upload your own calculation or consent mail</p>
          <p className={HELP}>Excel or Word files: save them as PDF first. NotebookLM takes at most 50 files per notebook; merge scans if you have more.</p>
          <p className={HELP}>Also add two of your own finished reports of other claims, as examples of your style.</p>
          <p className={HELP}>Site notes: in NotebookLM choose Add source, then Copied text, and paste this.</p>
          <CopyButton text={formatSiteNotes(claim.siteNotes)} label="Copy site notes" />
          <p className={HELP}>Writing rules: in NotebookLM choose Add source, then Copied text, and paste this.</p>
          <CopyButton text={MARINE_WRITING_RULES} label="Copy writing rules" />
          <DoneBox done={isDone(2)} onToggle={() => toggleDone(2)} label="I added the files" />
        </Step>

        <Step {...step(3)} title="Copy message 1 and paste it into the chat">
          <CopyButton text={buildMessage1()} label="Copy message 1" />
          <DoneBox done={isDone(3)} onToggle={() => toggleDone(3)} label="I pasted message 1" />
        </Step>

        <Step {...step(4)} title="Copy NotebookLM's answer and paste it here">
          <label htmlFor={id1} className="text-xs font-medium">Paste NotebookLM&apos;s answer here</label>
          <textarea id={id1} rows={6} className={cellInput} value={text1} onChange={(e) => setText1(e.target.value)} />
          <button type="button" className={BTN} onClick={checkAnswer1}>Check answer</button>
          <p role="status" className="text-xs font-medium">{msg1}</p>
        </Step>

        <Step {...step(5)} title="Check the suggested report type, then copy message 2">
          {parsed1 ? (
            <>
              <ul className="text-xs list-none p-0">
                {suggestionLines(parsed1.suggestion).map((l) => <li key={l}>{l}</li>)}
              </ul>
              <p className="text-xs">You confirm the report type on the review screen.</p>
              <p className={HELP}>Paste message 2 in the SAME chat.</p>
              <CopyButton text={buildMessage2(claim)} label="Copy message 2" />
              <DoneBox done={isDone(5)} onToggle={() => toggleDone(5)} label="I pasted message 2" />
            </>
          ) : (
            <p className={HELP}>Finish step 4 first.</p>
          )}
        </Step>

        <Step {...step(6)} title="Paste the answer here">
          <label htmlFor={id2} className="text-xs font-medium">Paste NotebookLM&apos;s second answer here</label>
          <textarea id={id2} rows={6} className={cellInput} value={text2} onChange={(e) => setText2(e.target.value)} />
          <button type="button" className={BTN} onClick={checkAnswer2}>Check answer</button>
          <p role="status" className="text-xs font-medium">{msg2}</p>
        </Step>
      </ol>
    </section>
  );
}
