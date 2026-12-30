import { Chess } from "chess.js";
import { studyPosition } from "./position.mjs";
import { legalPv } from "./engine.mjs";

export const knowledgeInfo={count:6,version:"rookaxis-lessons-1"};
const lessons=[
  {id:"checks",title:"Checks and legal replies",en:"When your king is in check, every legal move must remove that check. Examine king moves, captures and blocks where available.",bn:"রাজা কিস্তিতে থাকলে প্রতিটি বৈধ চালে কিস্তি সরাতে হবে। রাজার চাল, আক্রমণকারী ঘুঁটি খাওয়া এবং সম্ভব হলে বাধা দেওয়ার উপায় দেখুন।"},
  {id:"candidates",title:"Compare candidate moves",en:"Compare the candidate with the opponent’s best reply. A forcing check or capture deserves attention, but its safety still needs calculation.",bn:"প্রতিটি সম্ভাব্য চালের পরে প্রতিপক্ষের সেরা জবাব দেখুন। কিস্তি ও ঘুঁটি খাওয়ার চাল আগে দেখলেও তার নিরাপত্তা হিসাব করুন।"},
  {id:"development",title:"Development and king safety",en:"In an early position, develop minor pieces, contest central squares and consider king safety. These are questions to investigate, not a substitute for calculation.",bn:"খেলার শুরুতে ঘোড়া ও হাতি বের করা, কেন্দ্রের ঘর নিয়ন্ত্রণ এবং রাজার নিরাপত্তা দেখুন। এগুলো ভাবনার বিষয়; নির্দিষ্ট চালের হিসাবের বিকল্প নয়।"},
  {id:"material",title:"Material is only one factor",en:"Material counts describe the board, not the result. Activity, king safety and concrete tactics can outweigh a material advantage.",bn:"ঘুঁটির হিসাব বোর্ডের একটি দিক বোঝায়, ফলাফল নয়। সক্রিয়তা, রাজার নিরাপত্তা ও ট্যাকটিক্স ঘুঁটির ব্যবধানের চেয়েও জরুরি হতে পারে।"},
  {id:"endgame",title:"Endgame study",en:"With fewer pieces, examine king activity, pawn promotion races and possible draws. A finite engine search is not a tablebase proof.",bn:"ঘুঁটি কম থাকলে রাজার সক্রিয়তা, প্যাদার প্রমোশনের দৌড় ও ড্রয়ের সম্ভাবনা দেখুন। সীমিত ইঞ্জিন বিশ্লেষণ টেবিলবেসের প্রমাণ নয়।"},
  {id:"evaluation",title:"Reading an engine line",en:"Scores are from White’s perspective. Search depth and time are limited; the first variation is a candidate for study, and deeper searches can change it. A FEN does not contain earlier repetition history.",bn:"স্কোর সাদার দিক থেকে দেখানো হয়। বিশ্লেষণের সময় ও গভীরতা সীমিত; প্রথম লাইনটি অনুশীলনের জন্য, গভীর বিশ্লেষণে তা বদলাতে পারে। FEN থেকে আগের চালের পুনরাবৃত্তি জানা যায় না।"}
];
export function buildCoaching({fen,locale="en",intent="explain",lines=[],terminal=null}){
  const board=studyPosition(fen),bn=locale==="bn",t=(en,bnText)=>bn?bnText:en;
  const turn=board.turn()==="w"?t("White","সাদা"):t("Black","কালো");
  const facts=board.board().flat().filter(Boolean),nonKings=facts.filter(piece=>piece.type!=="k");
  const material=color=>facts.filter(piece=>piece.color===color).reduce((sum,piece)=>sum+({p:1,n:3,b:3,r:5,q:9,k:0}[piece.type]),0);
  const used=new Set(["evaluation"]),paragraphs=[];
  if(terminal){
    const endings={checkmate:t("Checkmate. The side to move has no legal reply to check.","কিস্তিমাত। কিস্তি সরানোর বৈধ চাল নেই।"),stalemate:t("Stalemate. There is no legal move and the king is not in check.","স্টেলমেট। বৈধ চাল নেই এবং রাজা কিস্তিতেও নেই।"),"insufficient-material":t("Draw by insufficient mating material.","কিস্তিমাত দেওয়ার মতো ঘুঁটি না থাকায় ড্র।"),"fifty-move":t("The fifty-move draw condition is present in this FEN.","এই FEN-এ পঞ্চাশ চালের ড্রয়ের শর্ত পূরণ হয়েছে।")};
    return {headline:t("Understand the ending","শেষ অবস্থাটি বুঝুন"),paragraphs:[endings[terminal]||terminal,t(lessons[5].en,lessons[5].bn)],focus:[{title:t("Study the next position","পরের অবস্থান শিখুন"),description:t("Try a new puzzle and compare your candidates.","নতুন পাজলে সম্ভাব্য চাল মিলিয়ে দেখুন।"),mode:"puzzles"}],sources:[{id:"evaluation",title:lessons[5].title}],provider:"verified-rules"};
  }
  paragraphs.push(t(`${turn} to move. There are ${board.moves().length} legal moves${board.isCheck()?", and the king is in check":""}.`,`${turn}র চাল। ${board.moves().length}টি বৈধ চাল আছে${board.isCheck()?" এবং রাজা কিস্তিতে আছে":""}।`));
  if(board.isCheck())used.add("checks");else if(Number(fen.split(" ")[5])<10)used.add("development");
  if(nonKings.length<=10)used.add("endgame");else used.add("candidates");
  const best=lines[0];
  if(best?.uci&&best.pv?.length){
    const pv=legalPv(fen,best.pv.map(row=>row.uci));
    if(pv&&pv[0]?.uci===best.uci)paragraphs.push(t(`The engine’s leading candidate is ${pv[0].san}. Read the continuation: ${pv.slice(0,6).map(row=>row.san).join(" → ")}. Replay it on the board and identify the opponent’s reply.`,`ইঞ্জিনের প্রথম সম্ভাব্য চাল ${pv[0].san}। লাইনটি দেখুন: ${pv.slice(0,6).map(row=>row.san).join(" → ")}। বোর্ডে চালগুলো দিয়ে প্রতিপক্ষের জবাব বুঝুন।`));
  }
  paragraphs.push(t(`Approximate material points: White ${material("w")}, Black ${material("b")} (P=1, N/B=3, R=5, Q=9).`,`ঘুঁটির আনুমানিক পয়েন্ট: সাদা ${material("w")}, কালো ${material("b")} (প্যাদা=১, ঘোড়া/হাতি=৩, নৌকা=৫, মন্ত্রী=৯)।`));used.add("material");
  for(const id of used){const lesson=lessons.find(row=>row.id===id);paragraphs.push(t(lesson.en,lesson.bn));}
  return {headline:intent==="plan"?t("A plan you can test","বোর্ডে যাচাই করার পরিকল্পনা"):t("Read the position, then calculate","অবস্থান বুঝুন, তারপর হিসাব করুন"),paragraphs,
    focus:[{title:t("Calculate before revealing","দেখার আগে হিসাব করুন"),description:t("Choose two candidates and write down the opponent’s strongest reply.","দুটি চাল বেছে প্রতিপক্ষের সবচেয়ে শক্ত জবাব লিখুন।"),mode:"analysis"},{title:nonKings.length<=10?t("Board vision practice","ঘর চেনার অনুশীলন"):t("Tactical pattern practice","ট্যাকটিক্সের অনুশীলন"),description:t("Use a short training session to put the lesson into practice.","ছোট ট্রেনিং সেশনে শেখা বিষয়টি কাজে লাগান।"),mode:nonKings.length<=10?"training":"puzzles"}],sources:[...used].map(id=>({id,title:lessons.find(row=>row.id===id).title})),provider:"verified-rules"};
}
