import cvEn from './guides/cv_writing_guide.md?raw';
import cvAr from './guides/cv_writing_guide.ar.md?raw';
import coverEn from './guides/cover_letter_guide.md?raw';
import coverAr from './guides/cover_letter_guide.ar.md?raw';
import interviewEn from './guides/interview_guide.md?raw';
import interviewAr from './guides/interview_guide.ar.md?raw';
import salaryEn from './guides/egypt_salary_market_2024.md?raw';
import salaryAr from './guides/egypt_salary_market_2024.ar.md?raw';
import learnEn from './guides/learning_resources.md?raw';
import learnAr from './guides/learning_resources.ar.md?raw';

/**
 * The same five guides the AI Copilot uses as its RAG knowledge base (src/genai/kb_docs),
 * shown to the user so they can read them directly.
 */
export const GUIDES = {
  cv: { file: 'cv_writing_guide.md', title: 'CV writing guide', text: 'Structure, strong bullet points, ATS keywords and tailoring.', en: cvEn, ar: cvAr },
  cover: { file: 'cover_letter_guide.md', title: 'Cover letter guide', text: 'A 4-part structure and tips for an honest, strong letter.', en: coverEn, ar: coverAr },
  interview: { file: 'interview_guide.md', title: 'Interview guide', text: 'Hiring steps in Egypt, the STAR method and technical topics.', en: interviewEn, ar: interviewAr },
  salary: { file: 'egypt_salary_market_2024.md', title: 'Egypt salary market 2024', text: 'Median pay by level, role, city and work setting.', en: salaryEn, ar: salaryAr },
  learning: { file: 'learning_resources.md', title: 'Free learning resources', text: 'Free courses and practice projects for each skill.', en: learnEn, ar: learnAr },
};

/** Finds the guide behind a knowledge-base source name such as "cv_writing_guide.md". */
export function guideIdFromSource(name = '') {
  const n = String(name).split('/').pop().toLowerCase();
  return Object.keys(GUIDES).find((id) => GUIDES[id].file === n) || null;
}
