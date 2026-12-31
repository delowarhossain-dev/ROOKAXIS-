"use client";
import { createContext, useContext } from "react";
import type { RecordGame } from "@/lib/match";

export const modes=["lobby","computer","online","variants","puzzles","training","openings","tournaments","studies","analysis","coach","library"] as const;
export type Mode=typeof modes[number];
export type Theme="sage"|"sand"|"slate"|"ink";
export type Style={show3d:boolean;theme:Theme;coordinates:boolean};
export const defaultStyle:Style={show3d:true,theme:"sage",coordinates:true};
export type Study={game:RecordGame;at:number;draft?:import("@/lib/review").ReviewUpdate};
export type ReviewState=Study&{
  screening?:boolean|"finish";
  branches?:Study[];
  flip?:boolean;engine?:boolean;power?:number;numLines?:number;
};
export type DeskValue={
  mode:Mode;
  style:Style;
  navigate:(mode:Mode,n?:number)=>void;
  look:(game:RecordGame,at?:number,screening?:ReviewState["screening"])=>void;
  train:(position?:string)=>void;
  retryPosition?:string;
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
