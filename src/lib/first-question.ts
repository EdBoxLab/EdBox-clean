const KEY = 'edbox_first_question';

export const saveFirstQuestion = (question: string) => {
  if (question.trim()) localStorage.setItem(KEY, question.trim().slice(0, 300));
};

export const takeFirstQuestion = () => {
  const question = localStorage.getItem(KEY);
  localStorage.removeItem(KEY);
  return question;
};
