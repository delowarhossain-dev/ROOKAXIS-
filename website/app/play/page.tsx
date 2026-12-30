import Desk from "@/components/play/Desk";
import "./play.css";

export const metadata={
  title:"Chess platform · Play, learn, study",
  description:"A complete chess workspace: play Stockfish and friends, explore eight variants, train tactics, organize local tournaments, create studies and review your games."
};
export default function Playground(){
  return <Desk/>;
}
