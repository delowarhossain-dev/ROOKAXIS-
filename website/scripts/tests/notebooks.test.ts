import test from "node:test";
import assert from "node:assert/strict";
import { Chess, DEFAULT_POSITION } from "../../lib/chess";
import { chapterFromText, editorFen, forkChapter, newNotebook, notebookPgn, validateEditorFen, validateNotebook } from "../../lib/notebooks";

test("study JSON keeps legal chapters and comments, including a variation",()=>{
  const book=newNotebook(1),chapter=chapterFromText("1. e4 e5 2. Nf3 Nc6","Opening","main");
  chapter.comments={0:"Opening idea",2:"Develop a knight",4:"Main line"};
  const branch=forkChapter(chapter,2,"branch");branch.moves.push("f1c4");branch.comments[3]="Bishop development";
  book.chapters=[chapter,branch];
  assert.deepEqual(validateNotebook(JSON.parse(JSON.stringify(book))),book);
  assert.equal(chapter.moves.length,4);assert.equal(branch.moves.length,3);assert.equal(branch.comments[4],undefined);assert.equal(branch.comments[2],"Develop a knight");
});

test("study PGN exports multiple games and position comments",()=>{
  const book=newNotebook(2);book.title='My "study"';
  const chapter=chapterFromText("1. e4 e5","King pawn","a");chapter.comments={0:"Start here",1:"Center control",2:"A reply"};book.chapters=[chapter,{...forkChapter(chapter,1,"b"),title:"Branch"}];
  const pgn=notebookPgn(book);assert.equal((pgn.match(/\[Event /g)||[]).length,2);
  assert.match(pgn,/\{Start here\}/);assert.match(pgn,/\{Center control\}/);assert.match(pgn,/\[Chapter "Branch"\]/);
});

test("chapter imports retain custom FEN and special moves",()=>{
  const chapter=chapterFromText('[SetUp "1"]\n[FEN "4k3/P7/8/8/8/8/8/4K3 w - - 0 1"]\n\n1. a8=N',"Promotion","p");
  assert.deepEqual(chapter.moves,["a7a8n"]);assert.match(chapter.start,/P7/);
  assert.equal(chapterFromText(DEFAULT_POSITION,"Position","f").moves.length,0);
});

test("notebook validator rejects illegal moves, duplicate chapter IDs and invalid comment indices",()=>{
  const book=newNotebook(3),chapter=book.chapters[0];
  assert.throws(()=>validateNotebook({...book,chapters:[chapter,chapter]}));
  assert.throws(()=>validateNotebook({...book,chapters:[{...chapter,moves:["e2e5"]}]}));
  assert.throws(()=>validateNotebook({...book,chapters:[{...chapter,comments:{1:"Out of range"}}]}));
  assert.throws(()=>validateNotebook({...book,title:" "}));assert.throws(()=>forkChapter(chapter,-1,"x"));
});

test("position editor builds FEN and rejects absent/adjacent kings, impossible pawns and castle rights",()=>{
  const fen=editorFen({e1:"K",e8:"k",a2:"P"},"w","","-");assert.equal(fen,"4k3/8/8/8/8/8/P7/4K3 w - - 0 1");assert.equal(validateEditorFen(fen),fen);
  for(const invalid of [editorFen({e1:"K"},"w","","-"),editorFen({e1:"K",e2:"k"},"w","","-"),editorFen({e1:"K",e8:"k",a1:"P"},"w","","-"),editorFen({e1:"K",e8:"k"},"w","K","-")])assert.throws(()=>validateEditorFen(invalid));
  assert.equal(new Chess(validateEditorFen(DEFAULT_POSITION)).fen(),DEFAULT_POSITION);
});
