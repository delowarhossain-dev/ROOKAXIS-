import { withBasePath } from "@/lib/config";
export default function NotFound(){
  return <main id="main" className="wrap" style={{minHeight:"100svh",display:"grid",alignContent:"center",gap:26}}>
    <p className="label">404 / Off the board</p>
    <h1 style={{fontSize:"clamp(48px,8vw,120px)"}}>That square is empty.</h1>
    <div><a className="action primary" href={withBasePath("/")}>Return to Rookaxis</a></div>
  </main>;
}
