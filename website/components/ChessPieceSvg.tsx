import { memo } from "react";

// A small, two-ink set. The same 48-unit grid works in the move list and on the board.
export const shapes:Record<string, [string,string]> = {
  p:["M14 34c.6-4.4 3.4-6.7 6-7.6a8.6 8.6 0 1 1 8 0c2.6.9 5.4 3.2 6 7.6l2 2v4H12v-4z","M14 34h20"],
  r:["M10 7h7v5h4V7h6v5h4V7h7v11l-4 4v10l3 4v4H11v-4l3-4V22l-4-4z","M10 18h28M14 22h20M14 32h20M12 36h24"],
  n:["M12 36c0-4 3.4-6.8 8-9.8 2.7-1.8 4.7-4.5 5.5-8.1-2.6 3.7-5.3 4.6-8 5.1l-3.6 4.4-5-1.1L7.2 22l7.6-11-1-6 6.2 3.4L24 4l1 4c9 2.4 14.8 11 13 28v4H11v-4z","M12 36h26M18 14.5l-1.6 1M12 22l-1 1.7M25 8q9.3 7 7.9 21.7"],
  b:["M24 4a3 3 0 0 1 1.6 5.5C35 16 37 23.3 29.7 28.3L33 32l-1 2 6 2v4H10v-4l6-2-1-2 3.3-3.7C11 23.3 13 16 22.4 9.5A3 3 0 0 1 24 4z","M18.5 28h11M16 34h16M28.6 12.2L23 20"],
  q:["M8 13l9 9-1.9-12 7.2 11 1.7-14 1.7 14 7.2-11L31 22l9-9-4.6 14.5L33 32l3.5 4v4h-25v-4l3.5-4-2.4-4.5z","M13 27q11-3.6 22 0M15 32q9-2.3 18 0M12 36q12-2.2 24 0"],
  k:["M22 4h4v4h4v3h-4v4c3 1 4 3.4 3.5 6 5.6-6.9 14.8-1 10.1 6.4L34 33l3 3v4H11v-4l3-3-5.6-5.6C3.7 20 12.9 14.1 18.5 21c-.5-2.6.5-5 3.5-6v-4h-4V8h4z","M18.5 21l5.5 7 5.5-7M14 33q10-3.1 20 0M11.5 36.5q12.5-3 25 0"]
};

function ChessPieceSvg({piece,size="91%"}:{piece:string;size?:string|number}) {
  const white=piece===piece.toUpperCase();
  const kind=piece.toLowerCase();
  const paths=shapes[kind];
  if(!paths)return null;
  return <svg viewBox="0 0 48 48" width={size} height={size} className="chessman" aria-hidden="true">
    <g strokeLinejoin="round" strokeLinecap="round" fill={white?"#fffef8":"#202320"} stroke="#141712" strokeWidth={1.95}>
      <path d={paths[0]}/>
      {kind==="q"&&[[7,12],[15,9],[24,6],[33,9],[41,12]].map(([x,y])=><circle key={x} cx={x} cy={y} r={2.45} strokeWidth={1.65}/>)}
      <path d={paths[1]} stroke={white?"#171a15":"#eeeede"} fill="none" strokeWidth={white?1.85:1.45}/>
    </g>
  </svg>;
}
export default memo(ChessPieceSvg);
