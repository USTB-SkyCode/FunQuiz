export type QuizOption = {
  index: number;
  text: string;
};

export type QuizQuestion = {
  qid: number;
  text: string;
  attachment: string;
  options: QuizOption[];
};

export type RecordQuestionDetail = {
  qid: number;
  options: number[];
  optionOids: number[];
  answer: number | null;
  answer_time: number | null;
};

export type RecordDetails = {
  questions: RecordQuestionDetail[];
};

export type ApiSuccess<T> = {
  code: 200;
  message: string;
  data: T;
};

export type ApiFailure = {
  code: 400 | 401 | 409 | 429 | 500;
  message: string;
};

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
