import { Chess, DEFAULT_POSITION, replay, verdict } from "./chess";
import type { RecordGame } from "./match";
import { lineFor, puzzles } from "./study";
import { films, type FilmId } from "./films";

type Copy = [string, string];
export type FilmLesson = {
  slug: FilmId;
  title: Copy;
  start: string;
  san: string[];
  leadIn: string[];
  alternative?: { san: [string, string]; title: Copy; explanation: Copy };
  prompts: Copy[];
  clues: Copy[];
  ending: Copy;
};

// The renderer and the playable lessons share the same legal lines.
// In the first study the film shows the lead-in. The learner takes over at move 6.
export const filmLessons: FilmLesson[] = [
  {
    slug: "queen",
    title: films.queen.title,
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
    title: films.fourth.title,
    start: "8/4NPBk/5K2/8/8/8/8/8 w - - 0 1",
    leadIn: [],
    san: ["f8=N#"],
    prompts: [["One pawn, four promotions. Which one wins immediately?", "এক বোড়ে, চারটি পছন্দ। কোনটিতে এখনই জিতবেন?"]],
    clues: [["The king cannot move. Give check from f8 without using a straight line.", "রাজার কোনো চাল নেই। f8 থেকে সোজা বা তির্যক রেখা ছাড়া চেক দিন।"]],
    ending: ["Only the new knight checks h7. A queen, rook or bishop leaves Black without a move or a check, so each draws by stalemate.", "শুধু নতুন ঘোড়াই h7-এ চেক দেয়। মন্ত্রী, নৌকা বা হাতি নিলে কালোর চালও থাকে না, চেকও হয় না। তাই স্টেলমেটে ড্র।"]
  },
  {
    slug: "square",
    title: films.square.title,
    start: puzzles[0].fen,
    leadIn: [],
    san: puzzles[0].san,
    prompts: [
      ["How can you seal the king’s last exit?", "রাজার শেষ পথটি কীভাবে বন্ধ করবেন?"],
      ["The rook blocks its own king. Finish the attack.", "নিজের নৌকাই রাজাকে আটকে রেখেছে। আক্রমণ শেষ করুন।"]
    ],
    clues: [puzzles[0].clue, ["Give a knight check from f7.", "f7 থেকে ঘোড়া দিয়ে চেক দিন।"]],
    ending: puzzles[0].lesson
  },
  {
    slug: "passing",
    title: films.passing.title,
    start: "8/3p2K1/8/R3P2k/6pp/8/8/8 b - - 0 24",
    leadIn: ["d5"],
    san: ["exd6#"],
    prompts: [["Black played 24…d5. How can your rook give mate without moving?", "কালো ২৪…d5 খেলেছে। নৌকা না সরিয়েই কীভাবে নৌকার চেকে মাত দেবেন?"]],
    clues: [["Which square did the pawn cross? Your e5 pawn can capture there only on this turn.", "বোড়েটি কোন ঘর পেরিয়ে এসেছে? শুধু এই চালেই আপনার e5-এর বোড়ে সেই ঘরে গিয়ে ওকে নিতে পারে।"]],
    ending: ["En passant takes the pawn on d5 while your pawn lands on d6. Both d5 and e5 clear, so the rook on a5 checks h5. Your king guards g6 and h6. Black’s own pawns block g4 and h4.", "এন পাসাঁ চালে সাদা বোড়ে d6-এ যায় আর কালোর d5-এর বোড়ে উঠে যায়। d5 ও e5 খালি হওয়ায় a5-এর নৌকা h5-এ চেক দেয়। আপনার রাজা g6 ও h6 পাহারা দিচ্ছে। কালোর নিজের বোড়ে g4 আর h4 আটকে রেখেছে।"]
  },
  {
    slug: "castle",
    title: films.castle.title,
    start: "8/8/8/8/4p1p1/4pkp1/8/2N1K2R w K - 0 35",
    leadIn: [],
    san: ["O-O#"],
    prompts: [["White can still castle. How can you check on f1 and guard g2 in the same move?", "সাদার কাসলিংয়ের অধিকার আছে। কীভাবে একই চালে f1 থেকে চেক দেবেন আর g2 পাহারা দেবেন?"]],
    clues: [["Move the king two squares towards the rook. The rook will cross over to f1.", "রাজার চাল দিন নৌকার দিকে দুই ঘর। নৌকা রাজাকে পেরিয়ে f1-এ আসবে।"]],
    ending: ["Castling brings the rook to f1 and the king to g1. The rook checks, the king guards g2 and the knight covers e2. Black’s pawns block the other side exits.", "কাসলিংয়ে নৌকা f1 থেকে চেক দেয়। g1-এর রাজা g2 আর c1-এর ঘোড়া e2 পাহারা দেয়। বাকি পাশের ঘরগুলো কালোর নিজের বোড়ে আটকে রেখেছে।"],
    alternative: {
      san: ["Rf1+", "Kg2"],
      title: ["Black escapes", "কালো পালিয়েছে"],
      explanation: ["The rook checks, but your king is still on e1. Black escapes to g2. Try moving your king first.", "নৌকা চেক দিয়েছে, কিন্তু আপনার রাজা এখনও e1-এ। কালো g2-এ পালায়। এবার আগে আপনার রাজা চালুন।"]
    }
  },
  {
    slug: "duet",
    title: films.duet.title,
    start: "8/8/8/4k3/8/8/PP3R2/K1n4r b - - 0 29",
    leadIn: [],
    san: ["Nb3#"],
    prompts: [["Any knight move uncovers your rook. Which one gives mate immediately?", "ঘোড়া সরালেই নৌকা চেক দেবে। কোন ঘরে গেলে সঙ্গে সঙ্গেই মাত হবে?"]],
    clues: [["Attack a1 with the knight as well. Even if a pawn can take it, the rook will still give check.", "ঘোড়াটিকেও দিয়ে a1 আক্রমণ করুন। বোড়ে ঘোড়াকে নিলেও নৌকার চেক থেকে যাবে।"]],
    ending: ["Double check. Taking the knight leaves the rook’s check. Blocking the rook leaves the knight’s check. The rook guards b1 and White’s pawns occupy a2 and b2.", "জোড়া চেক। ঘোড়াকে নিলে নৌকার চেক থাকবে। নৌকাকে আটকালে ঘোড়ার চেক থাকবে। নৌকা b1 পাহারা দিচ্ছে। a2 আর b2-তে সাদার নিজের বোড়ে।"],
    alternative: {
      san: ["Nd3+", "Rf1"],
      title: ["White blocks", "সাদা চেক আটকাল"],
      explanation: ["White blocks with 30.Rf1. Your rook can now take on f1 for mate, but that takes two moves. Where can the knight give check too?", "সাদা 30.Rf1 দিয়ে চেক আটকেছে। এখন f1-এ নৌকা নিলে মাত হবে, তবে তাতে দুই চাল লাগবে। ঘোড়াও কোথা থেকে চেক দিতে পারে?"]
    }
  }
];

export function lessonStart(lesson: FilmLesson) {
  const game = new Chess(lesson.start);
  for (const san of lesson.leadIn) game.move(san, {strict: true});
  return game.fen();
}

export function studyRecord(start: string, moves: string[], perspective = start): RecordGame {
  const date = Date.now();
  return {
    id: "practice-" + date, kind: "study", date, start, moves,
    side: perspective.split(" ")[1] === "b" ? "b" : "w",
    white: "White", black: "Black", ended: verdict(replay(start, moves))
  };
}

export function lessonRecord(lesson: FilmLesson) {
  // The side that takes over can differ from the opening side of the film.
  return studyRecord(lesson.start, lineFor([...lesson.leadIn, ...lesson.san], lesson.start), lessonStart(lesson));
}
