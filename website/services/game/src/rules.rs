use serde::{Deserialize,Serialize};
use shakmaty::{Chess,Position,CastlingMode,EnPassantMode,Color,fen::Fen,uci::UciMove,san::SanPlus};

pub const START:&str="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
#[derive(Clone,Debug,Serialize,Deserialize)]
pub struct ResultInfo { pub winner:Option<String>,pub reason:String }
#[derive(Clone,Debug,Serialize,Deserialize)]
pub struct Played {pub uci:String,pub san:String}
#[derive(Clone,Debug,Serialize,Deserialize)]
#[serde(rename_all="camelCase")]
pub struct GameState {
    pub fen:String,pub moves:Vec<Played>,pub white_ms:i64,pub black_ms:i64,pub turn:String,
    #[serde(default)]pub rated:bool,pub control:String,pub white_id:String,pub black_id:String,pub status:String,
    pub result:Option<ResultInfo>,pub draw_offer:Option<String>,pub repetition:Vec<String>,
    pub paused:bool,pub recovery_count:u32,
}
impl GameState {
    pub fn new(white:String,black:String,control:String)->Self {
        let ms=control.split('+').next().unwrap_or("3").parse::<i64>().unwrap_or(3)*60000;
        Self{rated:false,fen:START.into(),moves:vec![],white_ms:ms,black_ms:ms,turn:"w".into(),control,white_id:white,black_id:black,status:"active".into(),result:None,draw_offer:None,repetition:vec![key(&position(START).unwrap())],paused:false,recovery_count:0}
    }
    pub fn side(&self,user:&str)->Option<&str>{if user==self.white_id{Some("w")}else if user==self.black_id{Some("b")}else{None}}
    pub fn debit(&mut self,ms:i64){if self.result.is_none()&&!self.paused{if self.turn=="w"{self.white_ms=(self.white_ms-ms).max(0);}else{self.black_ms=(self.black_ms-ms).max(0);}}}
    pub fn finish(&mut self,winner:Option<&str>,reason:&str){self.status="finished".into();self.result=Some(ResultInfo{winner:winner.map(str::to_string),reason:reason.into()});self.draw_offer=None;}
    pub fn flag(&mut self)->bool{
        if self.result.is_some()||self.paused{return false;}
        if (self.turn=="w"&&self.white_ms<=0)||(self.turn=="b"&&self.black_ms<=0){
            let winner=if self.turn=="w"{"b"}else{"w"};
            // FIDE 6.9: if the opponent cannot possibly mate, a flag is a draw.
            let possible=position(&self.fen).map(|p|!p.has_insufficient_material(if winner=="w"{Color::White}else{Color::Black})).unwrap_or(false);
            if possible{self.finish(Some(winner),"timeout");}else{self.finish(None,"timeout-insufficient-material");}return true;
        }false
    }
    pub fn play(&mut self,user:&str,uci:&str)->Result<(),String>{
        if self.result.is_some(){return Err("The game has ended.".into());}
        if self.paused{return Err("The game is paused while its service recovers.".into());}
        if self.side(user)!=Some(self.turn.as_str()){return Err("It is not your turn.".into());}
        let mut p=position(&self.fen)?;
        let mv=uci.parse::<UciMove>().map_err(|_|"Invalid move.")?.to_move(&p).map_err(|_|"Illegal move.")?;
        let san=SanPlus::from_move(p.clone(),mv).to_string();p.play_unchecked(mv);
        let increment=self.control.split('+').nth(1).unwrap_or("0").parse::<i64>().unwrap_or(0)*1000;
        if self.turn=="w"{self.white_ms+=increment;}else{self.black_ms+=increment;}
        self.moves.push(Played{uci:uci.into(),san});self.fen=Fen::from_position(&p,EnPassantMode::Legal).to_string();self.turn=if p.turn()==Color::White{"w"}else{"b"}.into();self.draw_offer=None;
        self.repetition.push(key(&p));
        if p.is_checkmate(){let winner=if p.turn()==Color::White{"b"}else{"w"};self.finish(Some(winner),"checkmate");}
        else if p.is_stalemate(){self.finish(None,"stalemate");}
        else if p.is_insufficient_material(){self.finish(None,"insufficient-material");}
        else if p.halfmoves()>=150{self.finish(None,"seventy-five-move");}
        else if self.repetition.iter().filter(|k|**k==key(&p)).count()>=5{self.finish(None,"fivefold-repetition");}
        Ok(())
    }
    pub fn claim_draw(&mut self,user:&str,announced:Option<&str>)->Result<(),String>{
        if self.result.is_some()||self.side(user)!=Some(self.turn.as_str()){return Err("Only the player to move can claim a draw.".into());}
        let mut p=position(&self.fen)?;let mut repetitions=self.repetition.clone();
        if let Some(uci)=announced{
            let mv=uci.parse::<UciMove>().map_err(|_|"Invalid intended move.")?.to_move(&p).map_err(|_|"Illegal intended move.")?;
            p.play_unchecked(mv);repetitions.push(key(&p));
        }
        if p.halfmoves()>=100{self.finish(None,"fifty-move-claim");}
        else if repetitions.iter().filter(|k|**k==key(&p)).count()>=3{self.finish(None,"threefold-claim");}
        else{return Err("The position does not meet a draw claim.".into());}Ok(())
    }
}
pub fn position(fen:&str)->Result<Chess,String>{fen.parse::<Fen>().map_err(|_|"Invalid FEN.")?.into_position(CastlingMode::Standard).map_err(|_|"Invalid position.".into())}
pub fn key(p:&Chess)->String{Fen::from_position(p,EnPassantMode::Legal).to_string().split_whitespace().take(4).collect::<Vec<_>>().join(" ")}

#[cfg(test)]
mod tests{
    use super::*;
    fn game()->GameState{GameState::new("a".into(),"b".into(),"3+2".into())}
    #[test]fn legal_and_turn(){let mut g=game();assert!(g.play("b","e7e5").is_err());assert!(g.play("a","e2e5").is_err());g.play("a","e2e4").unwrap();assert_eq!(g.moves[0].san,"e4");assert_eq!(g.white_ms,182000);assert_eq!(g.turn,"b");}
    #[test]fn fools_mate(){let mut g=game();for (u,m) in [("a","f2f3"),("b","e7e5"),("a","g2g4"),("b","d8h4")]{g.play(u,m).unwrap();}assert_eq!(g.result.unwrap().winner,Some("b".into()));}
    #[test]fn draw_claim(){let mut g=game();for _ in 0..2{for(u,m)in[("a","g1f3"),("b","g8f6"),("a","f3g1"),("b","f6g8")]{g.play(u,m).unwrap();}}assert!(g.result.is_none());g.claim_draw("a",None).unwrap();assert_eq!(g.result.unwrap().reason,"threefold-claim");}
    #[test]fn clocks_stop_when_paused(){let mut g=game();g.debit(500);assert_eq!(g.white_ms,179500);g.paused=true;g.debit(3000);assert_eq!(g.white_ms,179500);}
    #[test]fn flag_without_mating_material(){let mut g=game();g.fen="8/8/8/8/8/2k5/8/K7 w - - 0 1".into();g.white_ms=0;assert!(g.flag());assert!(g.result.unwrap().winner.is_none());}
    #[test]fn promotion(){let mut g=game();g.fen="7k/P7/8/8/8/8/8/7K w - - 0 1".into();g.play("a","a7a8n").unwrap();assert!(g.fen.starts_with("N6k"));}
    #[test]fn pinned_piece_illegal(){let mut g=game();g.fen="4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1".into();assert!(g.play("a","e2d2").is_err());}
}
