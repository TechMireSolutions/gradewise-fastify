import { FaChartLine, FaPenAlt, FaShieldAlt, FaUsers } from "react-icons/fa";

export const FEATURES = [
  {
    Icon: FaPenAlt,
    title: "Marking with reasons",
    description: "Written answers are marked by AI against a rubric, and every grade comes with an explanation.",
  },
  {
    Icon: FaChartLine,
    title: "Results you can teach from",
    description: "See how each student did and how each question was answered, so you know what to go over again.",
  },
  {
    Icon: FaUsers,
    title: "A place for each role",
    description: "Administrators manage accounts, instructors build and review exams, and students take them.",
  },
  {
    Icon: FaShieldAlt,
    title: "Private by role",
    description: "Each role sees only its own pages, and saved AI keys are encrypted.",
  },
];

export const BENEFITS = [
  "AI grading for written answers",
  "Feedback that explains each grade",
  "Results by student and by question",
  "Exams in several languages",
];

/** The marked answer shown on the home page. It is an example and says so on the page. */
export const SAMPLE_ANSWER = {
  number: 3,
  question: "A bus stops suddenly and a standing passenger falls forward. Explain why.",
  answer:
    "The bus stops but the passenger keeps moving because of inertia. Their feet stop with the floor and the rest of their body carries on.",
  points: [
    { text: "Names inertia as the reason", awarded: 2, max: 2 },
    { text: "Explains why the feet stop first", awarded: 2, max: 2 },
    { text: "Links it to Newton's first law", awarded: 0, max: 1 },
  ],
  feedback: "A clear explanation. Name the law the idea comes from to earn the last mark.",
};
