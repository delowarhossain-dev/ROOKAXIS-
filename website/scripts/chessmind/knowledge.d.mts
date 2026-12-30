import type { Ply, Terminal } from "./position.mjs";

export type Lesson = {
  headline:string;
  paragraphs:string[];
  focus:{title:string;description:string;mode:"analysis"|"training"|"puzzles"}[];
  sources:{id:string;title:string}[];
  provider?:string;
};
export type StudyLanguage = "en" | "bn";
export type Intent = "explain" | "plan";
export const knowledgeInfo:{count:number; version:string};
export function describeStep(fen:string, uci:string, locale?:StudyLanguage): string;
export function buildCoaching(request:{
  fen:string;
  locale?:StudyLanguage;
  intent?:Intent;
  lines?:{uci:string; pv:Ply[]}[];
  terminal?:Terminal|null;
}): Lesson;
