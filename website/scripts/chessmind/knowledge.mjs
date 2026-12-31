import { Chess, SQUARES } from "chess.js";
import { studyPosition, legalPv } from "./position.mjs";

export const knowledgeInfo={count:7,version:"rookaxis-lessons-5"};
const lessons=[
  {id:"mate",title:"The mating net"},
  {id:"checks",title:"Checks and legal replies",en:"When your king is in check, every legal move must remove that check. Examine king moves, captures and blocks where available.",bn:"রাজা কিস্তিতে থাকলে প্রতিটি বৈধ চালে কিস্তি সরাতে হবে। রাজার চাল, আক্রমণকারী ঘুঁটি খাওয়া এবং সম্ভব হলে বাধা দেওয়ার উপায় দেখুন।"},
  {id:"candidates",title:"Compare candidate moves",en:"Compare the candidate with the opponent’s best reply. A forcing check or capture deserves attention, but its safety still needs calculation.",bn:"প্রতিটি সম্ভাব্য চালের পরে প্রতিপক্ষের সেরা জবাব দেখুন। কিস্তি ও ঘুঁটি খাওয়ার চাল আগে দেখলেও তার নিরাপত্তা হিসাব করুন।"},
  {id:"development",title:"Development and king safety",en:"In an early position, develop minor pieces, contest central squares and consider king safety. These are questions to investigate, not a substitute for calculation.",bn:"খেলার শুরুতে ঘোড়া ও হাতি বের করা, কেন্দ্রের ঘর নিয়ন্ত্রণ এবং রাজার নিরাপত্তা দেখুন। এগুলো ভাবনার বিষয়; নির্দিষ্ট চালের হিসাবের বিকল্প নয়।"},
  {id:"material",title:"Material is only one factor",en:"Material counts describe the board, not the result. Activity, king safety and concrete tactics can outweigh a material advantage.",bn:"ঘুঁটির হিসাব বোর্ডের একটি দিক বোঝায়, ফলাফল নয়। সক্রিয়তা, রাজার নিরাপত্তা ও ট্যাকটিক্স ঘুঁটির ব্যবধানের চেয়েও জরুরি হতে পারে।"},
  {id:"endgame",title:"Endgame study",en:"With fewer pieces, examine king activity, pawn promotion races and possible draws. A finite engine search is not a tablebase proof.",bn:"ঘুঁটি কম থাকলে রাজার সক্রিয়তা, প্যাদার প্রমোশনের দৌড় ও ড্রয়ের সম্ভাবনা দেখুন। সীমিত ইঞ্জিন বিশ্লেষণ টেবিলবেসের প্রমাণ নয়।"},
  {id:"evaluation",title:"Reading an engine line",en:"Scores are from White’s perspective. A deeper search can change the order of the lines. A single FEN cannot show earlier repetitions.",bn:"স্কোর সাদার দিক থেকে দেখানো হয়। আরও গভীরে খুঁজলে লাইনের ক্রম বদলাতে পারে। একটিমাত্র FEN থেকে আগের পুনরাবৃত্তি জানা যায় না।"}
];

const sourceNames = {
  mate: "মাতের জাল", checks: "কিস্তি ও বৈধ জবাব", candidates: "সম্ভাব্য চালের তুলনা",
  development: "ঘুঁটির বিকাশ ও রাজার নিরাপত্তা", material: "ঘুঁটির হিসাব",
  endgame: "শেষের খেলা", evaluation: "ইঞ্জিনের লাইন পড়া"
};

const pieceName = (type, t) => ({
    k:t("king","রাজা"), q:t("queen","মন্ত্রী"), r:t("rook","নৌকা"),
    b:t("bishop","হাতি"), n:t("knight","ঘোড়া"), p:t("pawn","বোড়ে")
})[type];

// Promotions and en passant have their own step descriptions. Keep those
// details when a special move also uncovers a second attack.
function describesBoth(move, checks) {
  return checks.length === 2 && !move.isEnPassant() && !move.promotion;
}

// Read the final board, including discovered or double checks. A legal PV alone
// demonstrates this finish, not that the defender must choose the same line.
function matingNet(board, t, explainedMove) {
  if (!board.isCheckmate()) return "";
  const side = board.turn();
  const king = board.findPiece({type:"k", color:side})[0];
  const threats = board.attackers(king,side === "w" ? "b" : "w").map(square => {
    const piece = pieceName(board.get(square).type,t);
    return t("the "+piece+" on "+square, square+"-এর "+piece);
  });
  const neighbours = SQUARES.filter(square => square !== king &&
    Math.abs(square.charCodeAt(0)-king.charCodeAt(0))<=1 && Math.abs(square[1]-king[1])<=1);
  const blocked = neighbours.filter(square => board.get(square)?.color===side);
  const covered = neighbours.filter(square => !blocked.includes(square));
  const skipCheckers = explainedMove && describesBoth(explainedMove, threats);
  const facts = skipCheckers ? [] : [
    t("In this line, "+threats.join(" and ")+" "+(threats.length===1?"checks":"check")+" the king on "+king+".",
      "এই লাইনে "+threats.join(" ও ")+" "+king+"-এ রাজাকে কিস্তি দেয়।")
  ];
  if (threats.length > 1 && !skipCheckers) facts.push(t(
    "In double check only the king can move. Here it has no safe square.",
    "জোড়া চেকে শুধু রাজাই চালতে পারে। এখানে তার কোনো নিরাপদ ঘর নেই।"));
  if (blocked.length) facts.push(t("The king’s own pieces block "+blocked.join(", ")+".",
    "নিজের ঘুঁটিই "+blocked.join(", ")+" আটকে রেখেছে।"));
  if (covered.length) facts.push(t("The king would still be in check on "+covered.join(", ")+".",
    covered.join(", ")+" ঘরে গেলেও রাজা কিস্তিতে থাকবে।"));
  return facts.join(" ");
}

// Explain only facts we can reconstruct on the board. Never infer intent from a centipawn score.
export function describeStep(fen, uci, locale = "en") {
  const board = new Chess(fen);
  const step = legalPv(fen, [uci])?.[0];
  if (!step) return "";
  const t = (en, bn) => locale === "bn" ? bn : en;
  const piece = type => pieceName(type,t);
  const wasChecked = board.isCheck();
  const move = board.move(step.san, {strict:true});
  const { san, from, to, promotion, captured } = move;
  const enemyKing = board.findPiece({type:"k", color:board.turn()})[0];
  const mates = board.isCheckmate();
  const checkers = board.isCheck() ? board.attackers(enemyKing, move.color) : [];
  if (describesBoth(move, checkers)) {
    const [a,b] = checkers.map(square => t("the "+piece(board.get(square).type)+" on "+square, square+"-এর "+piece(board.get(square).type)));
    const details = [t(san+" gives double check. Both "+a+" and "+b+" attack the king on "+enemyKing+".",
      san+" জোড়া চেক। "+a+" ও "+b+" একসঙ্গে "+enemyKing+"-এর রাজাকে আক্রমণ করে।")];
    details.push(t("A block or capture by another piece cannot stop both checks. Only the king can move.",
      "অন্য ঘুঁটি দিয়ে বাধা দিলে বা একটি ঘুঁটি নিলে দুটো চেক একসঙ্গে সরবে না। শুধু রাজাই চালতে পারে।"));
    const replies = board.moves();
    if (mates) details.push(t("There is no safe square. Checkmate.","রাজার নিরাপদ ঘর নেই। কিস্তিমাত।"));
    else if (replies.length === 1) details.push(t("The only reply is "+replies[0]+".","একমাত্র জবাব "+replies[0]+"।"));
    else details.push(t("The legal replies are "+replies.join(", ")+".","বৈধ জবাবগুলো হলো "+replies.join(", ")+"।"));
    return details.join(" ");
  }
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    const short = move.isKingsideCastle();
    const rookFrom = (short ? "h" : "a") + from[1];
    const rookTo = (short ? "f" : "d") + from[1];
    const details = [t(san+" castles "+(short?"kingside":"queenside")+". The king goes from "+from+" to "+to+" and the rook from "+rookFrom+" to "+rookTo+".",
      san+" চালে "+(short?"ছোট":"বড়")+" কাসলিং হয়। রাজা "+from+" থেকে "+to+"-এ আর নৌকা "+rookFrom+" থেকে "+rookTo+"-এ যায়।")];
    if (board.isCheck()) {
      const checks = board.attackers(enemyKing,move.color);
      if (checks.includes(rookTo)) details.push(t("The rook on "+rookTo+" checks the king on "+enemyKing+".",
        rookTo+"-এর নৌকা "+enemyKing+"-এ রাজাকে কিস্তি দেয়।"));
      else details.push(t("The king on "+enemyKing+" is in check.",enemyKing+"-এর রাজা কিস্তিতে।"));
      // Contrast with a rook-only check only if that move and the escape are legal.
      const rookOnly = new Chess(fen).moves({square:rookFrom,verbose:true}).find(m => m.to===rookTo);
      if (mates && rookOnly?.san.endsWith("+")) {
        const replies = new Chess(rookOnly.after).moves({verbose:true});
        const escape = replies.find(reply => reply.piece==="k" && board.attackers(reply.to,move.color).includes(to));
        if (escape) details.push(t("After "+rookOnly.san+", "+(move.color==="w"?"Black":"White")+" can play "+escape.san+". The king on "+to+" now guards "+escape.to+".",
          rookOnly.san+" দিলে "+escape.san+" খেলা যায়। কাসলিংয়ে "+to+"-এর রাজা "+escape.to+" পাহারা দেয়।"));
      }
      if (mates) details.push(t("Checkmate.","কিস্তিমাত।"));
      else if (board.moves().length===1) details.push(t("The only reply is "+board.moves()[0]+".","একমাত্র জবাব "+board.moves()[0]+"।"));
    } else if (board.isStalemate()) details.push(t("Stalemate.","স্টেলমেট।"));
    if (!mates && !board.isStalemate() && board.isDrawByFiftyMoves()) details.push(t("This reaches the fifty-move draw condition.","পঞ্চাশ চালের ড্রয়ের শর্ত পূরণ হয়েছে।"));
    return details.join(" ");
  }
  if (promotion) {
    const draws = new Chess(fen).moves({square:from,verbose:true}).filter(other =>
      other.to === to && other.lan !== uci && new Chess(other.after).isStalemate());
    if (mates && draws.length) {
      const alternatives = draws.map(other => other.san).join(", ");
      return t(san+" gives mate on "+enemyKing+". "+alternatives+" leave the king without a move or a check. Each is stalemate.",
        san+" দিলে "+enemyKing+"-এ কিস্তিমাত। "+alternatives+" দিলে রাজার কোনো চাল থাকে না, কিস্তিও হয় না। সবগুলোতেই স্টেলমেট।");
    }
  }
  if (move.isEnPassant()) {
    const removed = to[0]+from[1];
    const details = [t(san+" takes the pawn on "+removed+" en passant. The pawn from "+from+" lands on "+to+". This capture is available only on this turn.",
      san+" এন পাসাঁ চালে "+removed+"-এর বোড়ে উঠে যায়। "+from+"-এর বোড়ে গিয়ে বসে "+to+"-এ। এই সুযোগ কেবল এই চালেই আছে।")];
    if (board.isCheck()) {
      const attackers = board.attackers(enemyKing,move.color).map(sq =>
        t("the "+piece(board.get(sq).type)+" on "+sq,sq+"-এর "+piece(board.get(sq).type)));
      details.push(t("With "+from+" and "+removed+" clear, "+attackers.join(" and ")+(attackers.length===1?" checks":" check")+" the king on "+enemyKing+".",
        from+" আর "+removed+" খালি হওয়ায় "+attackers.join(" ও ")+" "+enemyKing+"-এ রাজাকে কিস্তি দেয়।"));
      if (mates) details.push(t("Checkmate.","কিস্তিমাত।"));
      else if (board.moves().length===1) details.push(t("The only reply is "+board.moves()[0]+".","একমাত্র জবাব "+board.moves()[0]+"।"));
    } else if (board.isStalemate()) details.push(t("Stalemate.","স্টেলমেট।"));
    return details.join(" ");
  }
  if (mates) return t(san+" is checkmate. There is no legal way to remove the check on "+enemyKing+".",
    san+" কিস্তিমাত। "+enemyKing+"-এর কিস্তি সরানোর কোনো বৈধ উপায় নেই।");
  if (board.isStalemate()) return t(san+" is stalemate. The opponent has no move and is not in check.",
    san+" স্টেলমেট। প্রতিপক্ষের কোনো চাল নেই, রাজাও কিস্তিতে নেই।");
  if (board.isInsufficientMaterial()) return t(san+" leaves insufficient mating material.", san+" দেওয়ার পর মাত করার মতো ঘুঁটি নেই।");
  if (board.isDrawByFiftyMoves()) return t(san+" reaches the fifty-move draw condition.", san+" দিলে পঞ্চাশ চালের ড্রয়ের শর্ত পূরণ হয়।");
  const replies = board.moves();
  if (replies.length === 1) return t(san+" forces "+replies[0]+". It is the only legal reply.",
    san+" দেওয়ার পর একটিই বৈধ জবাব আছে, "+replies[0]+"।");
  if (board.isCheck()) return t(san+" checks the king on "+enemyKing+". There are "+replies.length+" legal replies.",
    san+" দিয়ে "+enemyKing+"-এ কিস্তি। "+replies.length+"টি বৈধ জবাব আছে।");
  if (promotion) return t(san+" promotes the pawn to a "+piece(promotion)+" on "+to+".",san+" চালে "+to+"-এ বোড়ে থেকে "+piece(promotion)+" হয়েছে।");
  if (captured) return t(san+" takes the "+piece(captured)+" on "+to+". Look for a recapture.",
    san+" দিয়ে "+to+"-এর "+piece(captured)+" খাওয়া হয়েছে। পাল্টা খাওয়ার পথ দেখুন।");
  if (wasChecked) return t(san+" gets the king out of check.",san+" রাজার কিস্তি সরিয়ে দেয়।");
  const attacks = board.board().flat().filter(target => target && target.color === board.turn() &&
    target.type !== "p" && board.attackers(target.square, move.color).includes(to)).map(target => target.square);
  if (attacks.length) return t("After "+san+", the "+piece(move.piece)+" on "+to+" attacks "+attacks.join(", ")+".",
    san+" দেওয়ার পর "+to+"-এর "+piece(move.piece)+" আক্রমণ করছে "+attacks.join(", ")+"।");
  return t(san+" moves the "+piece(move.piece)+" from "+from+" to "+to+". Find the strongest reply.",
    san+" চালে "+piece(move.piece)+" "+from+" থেকে "+to+"-এ গেল। সবচেয়ে শক্ত জবাব খুঁজুন।");
}

export function buildCoaching({fen,locale="en",intent="explain",lines=[],terminal=null}){
  const board = studyPosition(fen), bn = locale === "bn", t = (en, bnText) => bn ? bnText : en;
  const turn = board.turn() === "w" ? t("White", "সাদা") : t("Black", "কালো");
  const facts = board.board().flat().filter(Boolean), nonKings = facts.filter(piece => piece.type !== "k");
  const material = color => facts.filter(piece => piece.color === color).reduce((sum, piece) =>
    sum + ({p:1, n:3, b:3, r:5, q:9, k:0}[piece.type]), 0);
  const source = id => ({id, title:bn ? sourceNames[id] : lessons.find(row => row.id === id).title});
  const used = new Set(["evaluation"]), paragraphs = [];
  if (terminal) {
    const endings = {
      checkmate:t("Checkmate. The side to move has no legal reply to check.","কিস্তিমাত। কিস্তি সরানোর বৈধ চাল নেই।"),
      stalemate:t("Stalemate. There is no legal move and the king is not in check.","স্টেলমেট। বৈধ চাল নেই এবং রাজা কিস্তিতেও নেই।"),
      "insufficient-material":t("Draw by insufficient mating material.","কিস্তিমাত দেওয়ার মতো ঘুঁটি না থাকায় ড্র।"),
      "fifty-move":t("The fifty-move draw condition is present in this position.","পঞ্চাশ চালের ড্রয়ের শর্ত পূরণ হয়েছে।"),
      repetition:t("Threefold repetition. This position occurred at least three times in the supplied moves.","একই অবস্থান তিনবার। দেওয়া চালগুলোতে এই অবস্থান অন্তত তিনবার এসেছে।")
    };
    const mate = terminal === "checkmate" && matingNet(board,t);
    return {
      headline:t("Understand the ending","শেষ অবস্থাটি বুঝুন"),
      paragraphs:[endings[terminal] || terminal, ...(mate ? [mate] : []), t("Go back one move to examine the decision that led here.","এক চাল ফিরে দেখুন কোন সিদ্ধান্তে এই অবস্থান হলো।")],
      focus:[{title:t("Study the next position","পরের অবস্থান শিখুন"),description:t("Try a new puzzle and compare your candidates.","নতুন পাজলে সম্ভাব্য চাল মিলিয়ে দেখুন।"),mode:"puzzles"}],
      sources:[source(mate ? "mate" : "evaluation")], provider:"verified-rules"
    };
  }
  const legal = board.moves().length;
  paragraphs.push(t(turn+" to move. "+legal+" legal "+(legal===1?"move":"moves")+(board.isCheck()?". The king is in check":"")+".",
    turn+"র চাল। "+legal+"টি বৈধ চাল আছে"+(board.isCheck()?" এবং রাজা কিস্তিতে আছে":"")+"।"));
  const verified = lines.flatMap(line => {
    const pv = Array.isArray(line?.pv) && legalPv(fen,line.pv.map(row => row?.uci));
    return pv?.length && pv[0].uci === line.uci ? [pv] : [];
  });
  const [best, second] = verified;
  const endsInMate = best?.at(-1)?.san.endsWith("#");
  if (best) {
    const san = best[0].san, reply = best[1]?.san;
    if (intent === "plan") {
      if (second) paragraphs.push(t("Compare "+san+" with "+second[0].san+". Play each line from the same starting position.",
        san+" আর "+second[0].san+" তুলনা করুন। একই অবস্থান থেকে দুটি লাইন খেলে দেখুন।"));
      if (reply) paragraphs.push(t("After "+san+", try answering "+reply+" before you reveal the next move.",
        san+" দেওয়ার পর "+reply+" এলে কী খেলবেন, পরের চাল দেখার আগেই ভাবুন।"));
    }
    paragraphs.push(describeStep(fen,best[0].uci,locale));
    if (best.length > 1) {
      const line = best.slice(0,6).map(row => row.san).join(" → ")+(best.length>6?" …":"");
      paragraphs.push(t("Follow the line on the board. "+line+".","বোর্ডে লাইনটি অনুসরণ করুন। "+line+"।"));
    }
  }
  if (endsInMate) {
    const finish = new Chess(fen);
    let last;
    for (const move of best) last = finish.move(move.san,{strict:true});
    paragraphs.push(matingNet(finish,t,best.length === 1 ? last : undefined));
    used.add("mate");
  } else {
    const concept = board.isCheck() ? "checks" : nonKings.length <= 10 ? "endgame" :
      Number(fen.split(" ")[5]) < 10 ? "development" : "candidates";
    used.add(concept);
    used.add("material");
    const lesson = lessons.find(row => row.id === concept);
    paragraphs.push(t(lesson.en,lesson.bn));
    paragraphs.push(t("Material points before the move. White "+material("w")+", Black "+material("b")+".",
      "চালের আগে ঘুঁটির আনুমানিক পয়েন্ট। সাদা "+material("w")+", কালো "+material("b")+"।"));
  }
  return {
    headline:intent==="plan"?t("A plan you can test","বোর্ডে যাচাই করার পরিকল্পনা"):t("Read the position, then calculate","অবস্থান বুঝুন, তারপর হিসাব করুন"),
    paragraphs,
    focus:[{title:t("Analyse this position","এই অবস্থান বিশ্লেষণ করুন"),description:t("Try your own alternatives on the analysis board.","বিশ্লেষণের বোর্ডে নিজের পছন্দের চাল পরীক্ষা করুন।"),mode:"analysis"},
      {title:nonKings.length<=10?t("Board vision practice","ঘর চেনার অনুশীলন"):t("Tactical pattern practice","ট্যাকটিক্সের অনুশীলন"),description:t("Use a short training session to put the lesson into practice.","ছোট ট্রেনিং সেশনে শেখা বিষয়টি কাজে লাগান।"),mode:nonKings.length<=10?"training":"puzzles"}],
    sources:[...used].map(source),provider:"verified-rules"
  };
}
