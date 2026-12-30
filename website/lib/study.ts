import { Chess } from "chess.js";

// Each opening is a playable sequence of SAN moves, not just a label.
const lines = [
  ["C50","Italian Game","e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6"],
  ["C51","Evans Gambit","e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5"],
  ["C55","Two Knights Defense","e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5"],
  ["C60","Ruy López","e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7"],
  ["C65","Berlin Defense","e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6"],
  ["C44","Scotch Game","e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5"],
  ["C30","King’s Gambit","e4 e5 f4 exf4 Nf3 g5 h4 g4"],
  ["C42","Petrov’s Defense","e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4"],
  ["C25","Vienna Game","e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4"],
  ["B20","Sicilian Defense","e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6"],
  ["B90","Sicilian Najdorf","e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6"],
  ["B70","Sicilian Dragon","e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6"],
  ["B22","Alapin Sicilian","e4 c5 c3 d5 exd5 Qxd5 d4 Nf6"],
  ["C00","French Defense","e4 e6 d4 d5 e5 c5 c3 Nc6"],
  ["B10","Caro-Kann Defense","e4 c6 d4 d5 e5 Bf5 Nf3 e6"],
  ["B01","Scandinavian Defense","e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6"],
  ["B07","Pirc Defense","e4 d6 d4 Nf6 Nc3 g6 f4 Bg7"],
  ["D06","Queen’s Gambit","d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7"],
  ["D10","Slav Defense","d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4"],
  ["D02","London System","d4 d5 Nf3 Nf6 Bf4 e6 e3 Bd6"],
  ["E00","Catalan Opening","d4 Nf6 c4 e6 g3 d5 Bg2 Be7"],
  ["E20","Nimzo-Indian Defense","d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O"],
  ["E60","King’s Indian Defense","d4 Nf6 c4 g6 Nc3 Bg7 e4 d6"],
  ["D80","Grünfeld Defense","d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5"],
  ["A10","English Opening","c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5"],
  ["A04","Réti Opening","Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7"]
];

export const openings = lines.map(([eco,name,san])=>({eco,name,san:san.split(" ")}));

export type Puzzle = {
  fen:string;
  san:string[];
  theme:[string,string];
  clue:[string,string];
  lesson:[string,string];
};
export const puzzles:Puzzle[]=[
  {
    fen:"r4r1k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1",
    san:["Qg8+","Rxg8","Nf7#"],
    theme:["Smothered mate","ঘোড়ার মাতে রাজা বন্দী"],
    clue:["Can you force a rook onto the king’s last escape square?","প্রতিপক্ষের নৌকাকে রাজার শেষ পালানোর ঘরে আনতে পারবেন?"],
    lesson:["The queen draws the rook to g8. With the king boxed in by its own pieces, a knight check ends the game.","মন্ত্রীকে নিয়ে নৌকা g8-এ গেল। নিজের ঘুঁটিতেই রাজা আটকা, তাই ঘোড়ার চেকেই মাত।"]
  },
  {
    fen:"6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
    san:["Rd8#"],
    theme:["Back rank","শেষ সারি"],
    clue:["Look down the open d-file.","খোলা d-ফাইল বরাবর দেখুন।"],
    lesson:["Three pawns seal off the seventh rank. The rook takes the eighth.","তিনটি বোড়ে সপ্তম সারি আটকে রেখেছে। নৌকা অষ্টম সারির দখল নিল।"]
  },
  {
    fen:"rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2",
    san:["Qh4#"],
    theme:["Open diagonal","খোলা কর্ণ"],
    clue:["White’s moved pawns have exposed a diagonal to e1.","বোড়ে সরায় e1 পর্যন্ত কর্ণ খুলে গেছে।"],
    lesson:["The queen goes straight to h4. White can neither cover the diagonal nor escape.","মন্ত্রী h4-এ যেতেই মাত। সাদার কর্ণ আটকানো বা পালানোর উপায় নেই।"]
  },
  {
    fen:"r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
    san:["Qxf7#"],
    theme:["Double attack on f7","f7-এ জোড়া আক্রমণ"],
    clue:["Find a square attacked by both the bishop and queen.","হাতি আর মন্ত্রী দুটোই কোন ঘরে আক্রমণ করছে?"],
    lesson:["The bishop on c4 guards f7. The king cannot take the queen.","c4-এর হাতি f7 আগলে রেখেছে। তাই রাজা মন্ত্রীকে নিতে পারবে না।"]
  },
  {
    fen:"7k/6pp/5N2/8/8/8/8/4R1K1 w - - 0 1",
    san:["Re8#"],
    theme:["A knight on guard","পাহারায় ঘোড়া"],
    clue:["The knight already covers the king’s escape on h7 and the g8 square.","ঘোড়া h7 আর g8 দুটোই পাহারা দিচ্ছে।"],
    lesson:["The rook controls the back rank while the knight cuts off the king.","ঘোড়া পালানোর পথ রুদ্ধ করেছে। নৌকা শেষ সারি দখল করতেই মাত।"]
  },
  {
    fen:"7k/5K2/8/8/8/8/8/6R1 w - - 0 1",
    san:["Rh1#"],
    theme:["King and rook","রাজা ও নৌকা"],
    clue:["Your king controls g7 and g8. Shut the h-file.","নিজের রাজা g7 আর g8 নিয়ন্ত্রণ করছে। h-ফাইল বন্ধ করুন।"],
    lesson:["One king blocks the exit and a rook delivers mate from a distance.","রাজা পালানোর পথ আটকায়, আর নৌকা দূর থেকে মাত দেয়।"]
  },
  {
    fen:"6k1/8/8/3r4/8/8/5PPP/6K1 b - - 0 1",
    san:["Rd1#"],
    theme:["Reverse the board","কালোর পালা"],
    clue:["Send the rook to the first rank.","নৌকাকে প্রথম সারিতে নিন।"],
    lesson:["White’s own pawns prevent a flight to the second rank.","নিজের বোড়ের জন্য সাদা রাজা দ্বিতীয় সারিতে পালাতে পারল না।"]
  },
  {
    fen:"6k1/6pp/8/8/8/7Q/6PP/4R1K1 w - - 0 1",
    san:["Re8+","Kf7","Qe6#"],
    theme:["Two-piece net","দুই ঘুঁটির ফাঁদ"],
    clue:["Make the king move up a rank with your rook.","নৌকা দিয়ে চেক করে রাজাকে এক সারি এগিয়ে আনুন।"],
    lesson:["The queen follows the rook check and closes the last flight squares.","নৌকার চেকের পর মন্ত্রী এসে পালানোর শেষ পথও বন্ধ করল।"]
  },
  {
    fen:"2b4k/6pp/8/8/8/8/6PP/2R3K1 w - - 0 1",
    san:["Rxc8#"],
    theme:["Remove a defender","রক্ষককে সরান"],
    clue:["The bishop is the only piece on the open file.","খোলা ফাইলে কেবল হাতিটি দাঁড়িয়ে আছে।"],
    lesson:["Taking the bishop opens a clear line from c8 to h8.","হাতি সরতেই c8 থেকে h8 পর্যন্ত পথ খুলে গেল।"]
  },
  {
    fen:"8/P7/k7/2K5/8/8/8/8 w - - 0 1",
    san:["a8=Q#"],
    theme:["Promotion","বোড়ের পদোন্নতি"],
    clue:["Find the longest move a pawn can make in a single step.","বোড়েকে শেষ সারিতে পৌঁছে দিন।"],
    lesson:["Promotion lets a pawn become a queen, rook, bishop or knight.","শেষ সারিতে বোড়ে মন্ত্রী, নৌকা, হাতি বা ঘোড়া হতে পারে।"]
  },
  {
    fen:"6k1/5ppp/3B2n1/8/8/8/8/4R1K1 w - - 0 1",
    san:["Re8+","Nf8","Rxf8#"],
    theme:["Deflect the knight","ঘোড়াকে সরান"],
    clue:["Force the knight onto the back rank.","ঘোড়াকে শেষ সারিতে আসতে বাধ্য করুন।"],
    lesson:["The knight can block the check only once.","ঘোড়া একবারই চেক ঠেকাতে পারে।"]
  },
  {
    fen:"6k1/6pp/1q6/8/8/7n/6PP/R4R1K b - - 0 1",
    san:["Qg1+","Rxg1","Nf2#"],
    theme:["Knight finish","ঘোড়ায় শেষ চাল"],
    clue:["Make the white rook obstruct its own king.","সাদা নৌকাকে দিয়েই রাজার পালানোর পথ বন্ধ করুন।"],
    lesson:["The sacrifice blocks g1 and the knight delivers the final check.","মন্ত্রী বিসর্জনে g1 বন্ধ হল। ঘোড়ার চেকেই মাত।"]
  }
];

export function lineFor(moves:readonly string[],fen?:string) {
  const game = new Chess(fen);
  return moves.map(san=>game.move(san).lan);
}

export function dailyIndex(date=new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)%puzzles.length;
}

// A common prefix is often shared by several unrelated openings. Only name a
// line after its identifying move, retaining broader families if play deviates.
const identifyingPly:Record<string,number>={
  C50:5,C51:7,C55:6,C60:5,C65:6,C44:5,C30:3,C42:4,C25:3,
  B20:2,B90:10,B70:10,B22:3,C00:2,B10:2,B01:2,B07:6,
  D06:3,D10:4,D02:5,E00:5,E20:6,E60:6,D80:6,A10:1,A04:3
};
const signatures=[
  ...openings.map(({eco,name,san})=>({eco,name,san:san.slice(0,identifyingPly[eco])})),
  {eco:"C41",name:"Philidor Defense",san:["e4","e5","Nf3","d6"]},
  {eco:"C40",name:"King’s Knight Opening",san:["e4","e5","Nf3"]},
  {eco:"C20",name:"Open Game",san:["e4","e5"]},
  {eco:"D00",name:"Queen’s Pawn Game",san:["d4","d5"]},
  {eco:"A45",name:"Indian Game",san:["d4","Nf6"]},
].sort((a,b)=>b.san.length-a.san.length);
export function recognizeOpening(moves:readonly string[]){
  return signatures.find(candidate=>candidate.san.every((san,i)=>moves[i]===san));
}
