"use client";
import { createContext, useContext } from "react";
import type { RecordGame } from "@/lib/match";

export const modes=["lobby","computer","online","variants","puzzles","training","openings","tournaments","studies","analysis","coach","library"] as const;
export type Mode=typeof modes[number];
export type Theme="sage"|"sand"|"slate"|"ink";
export type Style={show3d:boolean;theme:Theme;coordinates:boolean};
export const defaultStyle:Style={show3d:true,theme:"sage",coordinates:true};
export type Study={game:RecordGame;at:number};
export type ReviewState=Study&{
  branches?:Study[];rows?:import("@/lib/engine").Variation[];
  grades?:import("@/lib/review").MoveGrade[];
  flip?:boolean;engine?:boolean;power?:number;numLines?:number;
};
export type DeskValue={
  mode:Mode;
  style:Style;
  navigate:(mode:Mode,n?:number)=>void;
  look:(game:RecordGame,at?:number)=>void;
  settings:()=>void;
  toggle3d:()=>void;
  notice:(message:string)=>void;
  protect:(active:boolean)=>void;
  releaseFinishedGame:(id:string)=>void;
};
export const DeskContext=createContext<DeskValue|null>(null);
export function useDesk(){
  const value=useContext(DeskContext);
  if(!value)throw Error("Missing chess workspace");
  return value;
}
