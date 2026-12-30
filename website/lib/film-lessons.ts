import { Chess, DEFAULT_POSITION, replay, verdict } from "./chess";
import type { RecordGame } from "./match";
import { lineFor, puzzles } from "./study";

type Copy = [string, string];
export type FilmLesson = {
  slug: "queen" | "fourth" | "square";
  title: Copy;
  start: string;
  san: string[];
  leadIn: string[];
  prompts: Copy[];
  clues: Copy[];
  ending: Copy;
};

// The renderer and the playable lessons share the same legal lines.
// In the first study the film shows the lead-in. The learner takes over at move 6.
export const filmLessons: FilmLesson[] = [
  {
    slug: "queen",
    title: ["The price of a queen", "এক মন্ত্রীর দাম"],
    start: DEFAULT_POSITION,
    leadIn: "e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1".split(" "),
    san: ["Bxf7+", "Ke7", "Nd5#"],
    prompts: [
      ["Black just took your queen. Can you force mate in two?", "কালো এইমাত্র আপনার মন্ত্রী নিয়েছে। দুই চালে মাত করতে পারবেন?"],
      ["The king has stepped forward. Which knight delivers mate?", "রাজা এক ঘর এগিয়েছে। কোন ঘোড়াটি মাত দেবে?"]
    ],
    clues: [
      ["The knight on e5 guards f7. Attack with the bishop.", "e5-এর ঘোড়া f7 পাহারা দিচ্ছে। হাতি দিয়ে আক্রমণ করুন।"],
      ["Keep the e5 knight in place. Bring the other one to the centre.", "e5-এর ঘোড়াটি রাখুন। অন্য ঘোড়াকে কেন্দ্রে আনুন।"]
    ],
    ending: ["The bishop forced Ke7. The two knights and the bishop cover every escape while Black’s bishop sits on d1.", "হাতির চেকে রাজাকে e7-এ আসতে হয়েছে। দুই ঘোড়া আর হাতি পালানোর পথ বন্ধ করেছে। কালোর হাতি এখনও d1-এ।"]
  },
  {
    slug: "fourth",
    title: ["The fourth choice", "চতুর্থ পছন্দ"],
    start: "8/4NPBk/5K2/8/8/8/8/8 w - - 0 1",
    leadIn: [],
    san: ["f8=N#"],
    prompts: [["One pawn, four promotions. Which one wins immediately?", "এক বোড়ে, চারটি পছন্দ। কোনটিতে এখনই জিতবেন?"]],
    clues: [["The king cannot move. Give check from f8 without using a straight line.", "রাজার কোনো চাল নেই। f8 থেকে সোজা বা তির্যক রেখা ছাড়া চেক দিন।"]],
    ending: ["Only the new knight checks h7. A queen, rook or bishop leaves Black without a move or a check, so each draws by stalemate.", "শুধু নতুন ঘোড়াই h7-এ চেক দেয়। মন্ত্রী, নৌকা বা হাতি নিলে কালোর চালও থাকে না, চেকও হয় না। তাই স্টেলমেটে ড্র।"]
  },
  {
    slug: "square",
    title: ["A queen for a square", "একটি ঘরের জন্য মন্ত্রী"],
    start: puzzles[0].fen,
    leadIn: [],
    san: puzzles[0].san,
    prompts: [
      ["How can you seal the king’s last exit?", "রাজার শেষ পথটি কীভাবে বন্ধ করবেন?"],
      ["The rook blocks its own king. Finish the attack.", "নিজের নৌকাই রাজাকে আটকে রেখেছে। আক্রমণ শেষ করুন।"]
    ],
    clues: [puzzles[0].clue, ["Give a knight check from f7.", "f7 থেকে ঘোড়া দিয়ে চেক দিন।"]],
    ending: puzzles[0].lesson
  }
];

export function lessonStart(lesson: FilmLesson) {
  const game = new Chess(lesson.start);
  for (const san of lesson.leadIn) game.move(san, {strict: true});
  return game.fen();
}

export function studyRecord(start: string, moves: string[]): RecordGame {
  const date = Date.now();
  return {
    id: "practice-" + date, kind: "study", date, start, moves,
    white: "White", black: "Black", ended: verdict(replay(start, moves))
  };
}

export function lessonRecord(lesson: FilmLesson) {
  return studyRecord(lesson.start, lineFor([...lesson.leadIn, ...lesson.san], lesson.start));
}
