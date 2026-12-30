"use client";
import { useEffect, useRef } from "react";
import { Engine } from "@/lib/engine";

export function useEngine(){
  const client=useRef<Engine|null>(null);
  useEffect(()=>{
    client.current=new Engine();
    return ()=>{client.current?.dispose();client.current=null;};
  },[]);
  return client;
}
