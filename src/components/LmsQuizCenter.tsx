import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { CheckCircle2, ClipboardList, Pencil, Plus, Send, X } from 'lucide-react'
import { callLmsRpc, insertRow, queryTable, updateRow, updateQuizAnswerKey } from '@/lib/lms'

type Session = { access_token: string; user: { id: string } }
type Module = { id: string; course_id: string; title: string }
type Quiz = { id: string; module_id: string; title: string; description: string; pass_mark: number; max_attempts: number; is_published: boolean }
type Question = { id: string; quiz_id: string; question: string; options: string[]; sort_order: number }
type Attempt = { id: string; quiz_id: string; student_id: string; score: number; correct_count: number; total_questions: number; passed: boolean; submitted_at: string }
type Result = { attempt_id: string; score: number; correct_count: number; total_questions: number; passed: boolean; pass_mark: number }

export function LmsQuizCenter({ session, isAdmin, isTutor = false, modules, selectedCourse }: { session: Session; isAdmin: boolean; isTutor?: boolean; modules: Module[]; selectedCourse: string }) {
  const canReviewLearners = isAdmin || isTutor
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [selectedQuiz, setSelectedQuiz] = useState('')
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [quizTitle, setQuizTitle] = useState('')
  const [quizDescription, setQuizDescription] = useState('')
  const [quizModule, setQuizModule] = useState('')
  const [passMark, setPassMark] = useState('50')
  const [maxAttempts, setMaxAttempts] = useState('1')
  const [questionText, setQuestionText] = useState('')
  const [optionsText, setOptionsText] = useState('')
  const [correctOption, setCorrectOption] = useState('1')
  const [editingQuestion, setEditingQuestion] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const courseModules = useMemo(() => modules.filter((module) => module.course_id === selectedCourse), [modules, selectedCourse])
  const courseQuizzes = quizzes.filter((quiz) => courseModules.some((module) => module.id === quiz.module_id))
  const canManageAssessments = isAdmin || isTutor
  const visibleQuizzes = canManageAssessments ? courseQuizzes : courseQuizzes.filter((quiz) => quiz.is_published)
  const activeQuiz = visibleQuizzes.find((quiz) => quiz.id === selectedQuiz) || null
  const quizQuestions = questions.filter((question) => question.quiz_id === selectedQuiz).sort((a,b) => a.sort_order-b.sort_order)

  useEffect(() => {
    if (courseModules.length === 0) {
      setQuizModule('')
      return
    }
    if (!courseModules.some((module) => module.id === quizModule)) {
      setQuizModule(courseModules[0].id)
    }
  }, [courseModules, quizModule])

  async function load() {
    const [quizRows, questionRows, attemptRows] = await Promise.all([
      queryTable<Quiz[]>('quizzes', session, 'select=id,module_id,title,description,pass_mark,max_attempts,is_published&order=created_at.desc'),
      queryTable<Question[]>('quiz_questions', session, 'select=id,quiz_id,question,options,sort_order&order=sort_order.asc'),
      queryTable<Attempt[]>('quiz_attempts', session, canReviewLearners ? 'select=id,quiz_id,student_id,score,correct_count,total_questions,passed,submitted_at&order=submitted_at.desc' : 'select=id,quiz_id,student_id,score,correct_count,total_questions,passed,submitted_at&student_id=eq.' + session.user.id + '&order=submitted_at.desc'),
    ])
    setQuizzes(quizRows); setQuestions(questionRows); setAttempts(attemptRows)
  }

  useEffect(() => {
    let mounted = true
    Promise.all([
      queryTable<Quiz[]>('quizzes', session, 'select=id,module_id,title,description,pass_mark,max_attempts,is_published&order=created_at.desc'),
      queryTable<Question[]>('quiz_questions', session, 'select=id,quiz_id,question,options,sort_order&order=sort_order.asc'),
      queryTable<Attempt[]>('quiz_attempts', session, canReviewLearners ? 'select=id,quiz_id,student_id,score,correct_count,total_questions,passed,submitted_at&order=submitted_at.desc' : 'select=id,quiz_id,student_id,score,correct_count,total_questions,passed,submitted_at&student_id=eq.' + session.user.id + '&order=submitted_at.desc'),
    ]).then(([q,qs,a]) => {
      if (!mounted) return
      setQuizzes(q); setQuestions(qs); setAttempts(a)
    }).catch((e) => { if (mounted) setError(e instanceof Error ? e.message : 'Could not load assessments.') })
    return () => { mounted = false }
  }, [session.user.id, isAdmin, selectedCourse])

  async function createQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!quizModule || !quizTitle.trim()) return
    setBusy(true); setError(''); setNotice('')
    try {
      await insertRow('quizzes', session, { module_id: quizModule, title: quizTitle.trim(), description: quizDescription.trim(), pass_mark: Number(passMark), max_attempts: Number(maxAttempts), is_published: false })
      setQuizTitle(''); setQuizDescription(''); setPassMark('50'); setMaxAttempts('1'); await load(); setNotice('Assessment created as a draft.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create assessment.') }
    finally { setBusy(false) }
  }

  async function addQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const options = optionsText.split('\n').map((option) => option.trim()).filter(Boolean)
    const correct = Number(correctOption) - 1
    if (!selectedQuiz || !questionText.trim() || options.length < 2 || correct < 0 || correct >= options.length) {
      setError('Enter a question, at least two options, and a valid correct option number.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      const rows = await insertRow<Question[]>('quiz_questions', session, { quiz_id: selectedQuiz, question: questionText.trim(), options, sort_order: quizQuestions.length + 1 })
      const saved = Array.isArray(rows) ? rows[0] : rows as unknown as Question
      await insertRow('quiz_answer_keys', session, { question_id: saved.id, correct_option: correct })
      setQuestionText(''); setOptionsText(''); setCorrectOption('1'); await load(); setNotice('Question added. Correct answers remain hidden from students.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not add question.') }
    finally { setBusy(false) }
  }


  async function startEditQuestion(question: Question) {
    setBusy(true); setError(''); setNotice('')
    try {
      const keys = await queryTable<{ correct_option: number }[]>('quiz_answer_keys', session, 'select=correct_option&question_id=eq.' + question.id)
      if (!keys.length) throw new Error('The correct answer key could not be loaded. Please refresh and try again.')
      setEditingQuestion(question.id)
      setQuestionText(question.question)
      setOptionsText(question.options.join('\n'))
      setCorrectOption(String(keys[0].correct_option + 1))
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load this question for editing.') }
    finally { setBusy(false) }
  }

  function cancelQuestionEdit() {
    setEditingQuestion('')
    setQuestionText('')
    setOptionsText('')
    setCorrectOption('1')
    setNotice('')
  }

  async function saveQuestionEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const options = optionsText.split('\n').map((option) => option.trim()).filter(Boolean)
    const correct = Number(correctOption) - 1
    if (!editingQuestion || !questionText.trim() || options.length < 2 || correct < 0 || correct >= options.length) {
      setError('Enter a question, at least two options, and a valid correct option number.')
      return
    }
    setBusy(true); setError(''); setNotice('')
    try {
      await updateRow('quiz_questions', session, editingQuestion, { question: questionText.trim(), options })
      await updateQuizAnswerKey(session, editingQuestion, correct)
      cancelQuestionEdit()
      await load()
      setNotice('Question and correct answer updated.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update question.') }
    finally { setBusy(false) }
  }

  async function publishQuiz(quiz: Quiz) {
    setBusy(true); setError(''); setNotice('')
    try {
      if (!quiz.is_published && questions.filter((q) => q.quiz_id === quiz.id).length === 0) throw new Error('Add at least one question before publishing.')
      await updateRow('quizzes', session, quiz.id, { is_published: !quiz.is_published })
      await load(); setNotice(quiz.is_published ? 'Assessment unpublished.' : 'Assessment published for enrolled learners.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not update assessment.') }
    finally { setBusy(false) }
  }

  async function submitQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeQuiz || quizQuestions.length === 0) return
    if (Object.keys(answers).length !== quizQuestions.length) { setError('Please answer every question before submitting.'); return }
    setBusy(true); setError(''); setNotice(''); setResult(null)
    try {
      const scored = await callLmsRpc<Result>('submit_lms_quiz', session, { p_quiz_id: activeQuiz.id, p_answers: answers })
      setResult(scored); await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not submit assessment.') }
    finally { setBusy(false) }
  }

  const selectedAttempts = attempts.filter((attempt) => attempt.quiz_id === selectedQuiz)
  const mySelectedAttempts = selectedAttempts.filter((attempt) => attempt.student_id === session.user.id)
  const configuredMaxAttempts = activeQuiz ? Math.max(1, Number(activeQuiz.max_attempts) || 1) : 0
  const attemptsRemaining = activeQuiz ? Math.max(0, configuredMaxAttempts - mySelectedAttempts.length) : 0
  const attemptLimitReached = !canManageAssessments && Boolean(activeQuiz) && attemptsRemaining <= 0
  return <section className="lms-panel lms-quiz-center">
    <div className="lms-section-heading"><div><span className="lms-eyebrow">{isAdmin ? 'Assessment management' : isTutor ? 'Create and manage course assessments' : 'Test your understanding'}</span><h3>{canReviewLearners ? 'Quizzes & assessments' : 'Course assessments'}</h3></div><ClipboardList className="lms-learning-heading-icon"/></div>
    {error && <div className="lms-alert lms-alert-error" role="alert">{error}</div>}
    {notice && <div className="lms-alert lms-alert-success" role="status">{notice}</div>}
    {courseModules.length === 0 ? <div className="lms-empty-state"><ClipboardList size={24}/><strong>{canManageAssessments ? 'No course modules yet' : 'Your assessments are being prepared'}</strong><p className="lms-muted">{canManageAssessments ? 'Add a module to this course before creating assessments.' : 'Your tutor will publish course modules and quizzes here. Please check back soon.'}</p></div> : <>
      {canManageAssessments && <form className="lms-content-form lms-quiz-create" onSubmit={createQuiz}>
        <h4><Plus size={16}/> Create assessment</h4>
        <label>Module<select required value={quizModule} onChange={(e) => setQuizModule(e.target.value)}><option value="">Select module</option>{courseModules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
        <label>Assessment title<input required value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} placeholder="e.g. Module 1 assessment"/></label>
        <label>Instructions / description<textarea rows={2} value={quizDescription} onChange={(e) => setQuizDescription(e.target.value)} placeholder="Read each question carefully."/></label>
        <label>Pass mark (%)<input type="number" min="1" max="100" required value={passMark} onChange={(e) => setPassMark(e.target.value)}/></label>
        <label>Maximum attempts per student<input type="number" min="1" max="10" required value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)}/><small>Set to 1 to allow only one submission.</small></label>
        <button type="submit" className="lms-primary-button" disabled={busy || courseModules.length === 0}>{busy ? "Creating…" : "Create assessment"}</button>
      </form>}
      <div className="lms-quiz-layout">
        <div className="lms-module-list">
          <div className="lms-learning-list-heading"><strong>Assessments</strong><span>{visibleQuizzes.length} available</span></div>
          {visibleQuizzes.length === 0 ? <p className="lms-muted">No {isAdmin ? 'assessments created' : 'published assessments'} for this course yet.</p> : visibleQuizzes.map((quiz) => <div className="lms-quiz-list-item" key={quiz.id}>
            <button className={'lms-quiz-select ' + (selectedQuiz === quiz.id ? 'selected' : '')} onClick={() => { setSelectedQuiz(quiz.id); setAnswers({}); setCurrentQuestionIndex(0); setResult(null) }}>
              <ClipboardList size={16}/><span><strong>{quiz.title}</strong><small>{questions.filter((q) => q.quiz_id === quiz.id).length} questions · Pass {quiz.pass_mark}% · {Math.max(1, Number(quiz.max_attempts) || 1)} attempt{(Number(quiz.max_attempts) || 1) === 1 ? '' : 's'}{canManageAssessments && !quiz.is_published ? ' · Draft' : ''}</small></span>
            </button>
            {canManageAssessments && <button className="lms-publish-button" disabled={busy} onClick={() => publishQuiz(quiz)}>{quiz.is_published ? 'Unpublish' : 'Publish'}</button>}
            {!canManageAssessments && attempts.filter((a) => a.quiz_id === quiz.id && a.student_id === session.user.id).length > 0 && <small className="lms-quiz-last-score">{attempts.filter((a) => a.quiz_id === quiz.id && a.student_id === session.user.id).length}/{Math.max(1, Number(quiz.max_attempts) || 1)} attempts · Latest: {attempts.filter((a) => a.quiz_id === quiz.id && a.student_id === session.user.id)[0].score}%</small>}
          </div>)}
        </div>
        <div className="lms-lesson-viewer">
          {!activeQuiz ? <div className="lms-lesson-placeholder"><ClipboardList size={28}/><strong>Select an assessment</strong><span>Questions and results will appear here.</span></div> : <>
            <span className="lms-eyebrow">{isAdmin ? 'Assessment editor' : isTutor ? 'Assigned learner assessment' : 'Assessment'}</span><h4 className="lms-quiz-heading">{activeQuiz.title}</h4>
            {activeQuiz.description && <p className="lms-muted">{activeQuiz.description}</p>}
            {!canManageAssessments && mySelectedAttempts.length > 0 && <div className="lms-quiz-score-summary"><div><span>Latest score</span><strong>{mySelectedAttempts[0].score}%</strong></div><div><span>Result</span><strong className={mySelectedAttempts[0].passed ? 'lms-score-pass' : 'lms-score-fail'}>{mySelectedAttempts[0].passed ? 'Passed' : 'Not passed'}</strong></div><div><span>Correct answers</span><strong>{mySelectedAttempts[0].correct_count}/{mySelectedAttempts[0].total_questions}</strong></div></div>}
            <p className="lms-quiz-meta">{quizQuestions.length} questions · Pass mark {activeQuiz.pass_mark}% · {configuredMaxAttempts} allowed attempt{configuredMaxAttempts === 1 ? '' : 's'}</p>
            {canReviewLearners ? <>
              <form className="lms-content-form" onSubmit={editingQuestion ? saveQuestionEdit : addQuestion}>
                <h4>{editingQuestion ? <><Pencil size={16}/> Edit question</> : <><Plus size={16}/> Add question</>}</h4>
                <label>Question<textarea required rows={2} value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder="Type your question"/></label>
                <label>Answer options (one per line)<textarea required rows={4} value={optionsText} onChange={(e) => setOptionsText(e.target.value)} placeholder={'Option A\nOption B\nOption C\nOption D'}/></label>
                <label>Correct option number<input type="number" min="1" value={correctOption} onChange={(e) => setCorrectOption(e.target.value)}/></label>
                <button className="lms-primary-button" disabled={busy}>{busy ? 'Saving…' : editingQuestion ? 'Save question changes' : 'Add question'}</button>
                {editingQuestion && <button type="button" className="lms-secondary-button" disabled={busy} onClick={cancelQuestionEdit}><X size={15}/> Cancel editing</button>}
              </form>
              <div className="lms-quiz-question-list">{quizQuestions.map((q,i) => <div className="lms-quiz-question" key={q.id}><div className="lms-quiz-question-edit-head"><strong>{i+1}. {q.question}</strong><button type="button" className="lms-secondary-button" disabled={busy} onClick={() => startEditQuestion(q)}><Pencil size={14}/> Edit</button></div><ol type="A">{q.options.map((option,j) => <li key={j}>{option}</li>)}</ol></div>)}</div>
              <div className="lms-quiz-attempts"><strong>Student submissions</strong>{selectedAttempts.length ? selectedAttempts.map((a) => <div key={a.id}><span>{a.student_id.slice(0,8)}… · {new Date(a.submitted_at).toLocaleString()}</span><b>{a.score}% · {a.passed ? 'Passed' : 'Not passed'}</b></div>) : <p className="lms-muted">No submissions yet.</p>}</div>
            </> : <>
              {mySelectedAttempts.length > 0 && <div className="lms-quiz-attempt-history"><strong>Your score history</strong>{mySelectedAttempts.map((attempt,index) => <div key={attempt.id}><span>Attempt {mySelectedAttempts.length-index} · {new Date(attempt.submitted_at).toLocaleString()}</span><b>{attempt.score}% · {attempt.correct_count}/{attempt.total_questions} correct · {attempt.passed ? 'Passed' : 'Not passed'}</b></div>)}</div>}
              {result ? <div className="lms-quiz-result"><CheckCircle2 size={28}/><strong>{result.passed ? 'Assessment passed!' : 'Keep practising'}</strong><b>{result.score}%</b><span>{result.correct_count} of {result.total_questions} correct. Pass mark: {result.pass_mark}%.</span></div> : attemptLimitReached ? <div className="lms-quiz-result"><CheckCircle2 size={28}/><strong>Attempt limit reached</strong><span>You have used all {configuredMaxAttempts} allowed attempt{configuredMaxAttempts === 1 ? '' : 's'} for this assessment. You can review your recorded result, but cannot submit it again.</span>{mySelectedAttempts.length > 0 && <b>Recorded score: {mySelectedAttempts[0].score}%</b>}</div> : <><p className="lms-quiz-meta">Attempts used: {mySelectedAttempts.length} of {configuredMaxAttempts} · Remaining: {attemptsRemaining}</p>{quizQuestions.length > 0 && <form onSubmit={submitQuiz} className="lms-take-quiz">
                <div className="lms-quiz-step-heading"><strong>Question {currentQuestionIndex + 1} of {quizQuestions.length}</strong><span>{Math.round(((currentQuestionIndex + 1) / quizQuestions.length) * 100)}% complete</span></div>
                <div className="lms-quiz-step-track"><span style={{ width: (((currentQuestionIndex + 1) / quizQuestions.length) * 100) + '%' }}/></div>
                {quizQuestions[currentQuestionIndex] && <fieldset className="lms-quiz-question lms-quiz-question-current" key={quizQuestions[currentQuestionIndex].id}>
                  <legend>{quizQuestions[currentQuestionIndex].question}</legend>
                  {quizQuestions[currentQuestionIndex].options.map((option,j) => <label key={j}><input type="radio" name={quizQuestions[currentQuestionIndex].id} checked={answers[quizQuestions[currentQuestionIndex].id] === j} onChange={() => setAnswers((current) => ({ ...current, [quizQuestions[currentQuestionIndex].id]: j }))}/><span>{String.fromCharCode(65+j)}. {option}</span></label>)}
                </fieldset>}
                <div className="lms-quiz-step-actions">
                  <button type="button" className="lms-secondary-button" disabled={currentQuestionIndex === 0 || busy} onClick={() => setCurrentQuestionIndex((index) => Math.max(0,index-1))}>Previous</button>
                  {currentQuestionIndex < quizQuestions.length - 1
                    ? <button type="button" className="lms-primary-button" disabled={busy || answers[quizQuestions[currentQuestionIndex]?.id] === undefined} onClick={() => setCurrentQuestionIndex((index) => Math.min(quizQuestions.length-1,index+1))}>Next question</button>
                    : <button className="lms-primary-button" disabled={busy || Object.keys(answers).length !== quizQuestions.length}><Send size={15}/> {busy ? 'Submitting…' : 'Submit assessment'}</button>}
                </div>
                <p className="lms-quiz-answer-progress">{Object.keys(answers).length} of {quizQuestions.length} answered</p>
              </form>}</>}
            </>}
          </>}
        </div>
      </div>
    </>}
  </section>
}
