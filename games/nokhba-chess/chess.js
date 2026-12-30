const START_BOARD = [
  ..."rnbqkbnr",
  ..."pppppppp",
  ...Array(32).fill(null),
  ..."PPPPPPPP",
  ..."RNBQKBNR"
];

const KNIGHT_STEPS = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const KING_STEPS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const ROOK_DIRS = [[-1,0],[1,0],[0,-1],[0,1]];
const BISHOP_DIRS = [[-1,-1],[-1,1],[1,-1],[1,1]];
const inside = (r,f) => r >= 0 && r < 8 && f >= 0 && f < 8;
const colorOf = piece => piece === null ? null : piece === piece.toUpperCase() ? "w" : "b";
const enemy = color => color === "w" ? "b" : "w";
const sameMove = (a,b) => a.from === b.from && a.to === b.to && (a.promotion || null) === (b.promotion || null);

export function createInitialState() {
  return { board: [...START_BOARD], turn: "w", castling: "KQkq", enPassant: -1, halfmove: 0, fullmove: 1 };
}

export function parseSquare(value) {
  if (typeof value !== "string" || !/^[a-h][1-8]$/.test(value)) return -1;
  return (8 - Number(value[1])) * 8 + value.charCodeAt(0) - 97;
}

export function squareName(index) {
  if (!Number.isInteger(index) || index < 0 || index > 63) return "";
  return String.fromCharCode(97 + index % 8) + (8 - Math.floor(index / 8));
}

export function isSquareAttacked(state, square, byColor) {
  const board = state.board;
  const r = Math.floor(square / 8), f = square % 8;
  const pawnRow = r + (byColor === "w" ? 1 : -1);
  for (const df of [-1, 1]) {
    if (inside(pawnRow, f + df) && board[pawnRow * 8 + f + df] === (byColor === "w" ? "P" : "p")) return true;
  }
  for (const [dr,df] of KNIGHT_STEPS) {
    const rr=r+dr, ff=f+df;
    if (inside(rr,ff) && board[rr*8+ff] === (byColor === "w" ? "N" : "n")) return true;
  }
  for (const [dr,df] of KING_STEPS) {
    const rr=r+dr, ff=f+df;
    if (inside(rr,ff) && board[rr*8+ff] === (byColor === "w" ? "K" : "k")) return true;
  }
  for (const [dirs, pieces] of [
    [ROOK_DIRS, byColor === "w" ? ["R","Q"] : ["r","q"]],
    [BISHOP_DIRS, byColor === "w" ? ["B","Q"] : ["b","q"]]
  ]) {
    for (const [dr,df] of dirs) {
      let rr=r+dr, ff=f+df;
      while (inside(rr,ff)) {
        const piece=board[rr*8+ff];
        if (piece) {
          if (pieces.includes(piece)) return true;
          break;
        }
        rr+=dr; ff+=df;
      }
    }
  }
  return false;
}

export function findKing(state, color) {
  return state.board.indexOf(color === "w" ? "K" : "k");
}

export function isInCheck(state, color = state.turn) {
  const king=findKing(state,color);
  return king < 0 || isSquareAttacked(state,king,enemy(color));
}

function pseudoMoves(state, from) {
  const board=state.board, piece=board[from], color=colorOf(piece);
  if (!piece || color !== state.turn) return [];
  const type=piece.toLowerCase(), r=Math.floor(from/8), f=from%8, moves=[];
  const add=(to,extra={})=>{if(to>=0&&to<64)moves.push({from,to,...extra});};
  const canLand=to=>!board[to] || (colorOf(board[to])===enemy(color) && board[to].toLowerCase()!=="k");
  if(type==="p"){
    const step=color==="w"?-1:1, start=color==="w"?6:1, last=color==="w"?0:7;
    const oneR=r+step;
    if(inside(oneR,f)&&!board[oneR*8+f]){
      const to=oneR*8+f;
      if(oneR===last) for(const promotion of ["q","r","b","n"]) add(to,{promotion});
      else add(to);
      const twoR=r+2*step;
      if(r===start&&!board[twoR*8+f]) add(twoR*8+f);
    }
    for(const df of [-1,1]){
      const rr=r+step,ff=f+df;
      if(!inside(rr,ff))continue;
      const to=rr*8+ff;
      if(board[to]&&colorOf(board[to])===enemy(color)&&board[to].toLowerCase()!=="k"){
        if(rr===last)for(const promotion of ["q","r","b","n"])add(to,{promotion});
        else add(to);
      } else if(to===state.enPassant) add(to,{enPassant:true});
    }
  } else if(type==="n"||type==="k"){
    const steps=type==="n"?KNIGHT_STEPS:KING_STEPS;
    for(const [dr,df] of steps){const rr=r+dr,ff=f+df;if(inside(rr,ff)){const to=rr*8+ff;if(canLand(to))add(to);}}
    if(type==="k"){
      const rights=state.castling||"";
      const home=color==="w"?60:4, rookKing=color==="w"?63:7, rookQueen=color==="w"?56:0;
      const rank=color==="w"?7:0, enemyColor=enemy(color);
      if(from===home&&!isSquareAttacked(state,home,enemyColor)){
        const kingRight=color==="w"?"K":"k", queenRight=color==="w"?"Q":"q";
        if(rights.includes(kingRight)&&board[rookKing]===(color==="w"?"R":"r")&&!board[home+1]&&!board[home+2]&&
          !isSquareAttacked(state,home+1,enemyColor)&&!isSquareAttacked(state,home+2,enemyColor)) add(home+2,{castle:"king"});
        if(rights.includes(queenRight)&&board[rookQueen]===(color==="w"?"R":"r")&&!board[home-1]&&!board[home-2]&&!board[home-3]&&
          !isSquareAttacked(state,home-1,enemyColor)&&!isSquareAttacked(state,home-2,enemyColor)) add(home-2,{castle:"queen"});
      }
    }
  } else {
    const dirs=type==="r"?ROOK_DIRS:type==="b"?BISHOP_DIRS:[...ROOK_DIRS,...BISHOP_DIRS];
    for(const [dr,df] of dirs){let rr=r+dr,ff=f+df;while(inside(rr,ff)){const to=rr*8+ff;if(!board[to])add(to);else{if(colorOf(board[to])===enemy(color)&&board[to].toLowerCase()!=="k")add(to);break;}rr+=dr;ff+=df;}}
  }
  return moves;
}

export function applyMove(state, move) {
  const board=[...state.board], piece=board[move.from], color=colorOf(piece);
  if(!piece)return state;
  const castling=new Set(state.castling||"");
  const captured=board[move.to];
  board[move.from]=null;
  if(move.enPassant) board[move.to+(color==="w"?8:-8)]=null;
  if(move.castle==="king"){
    const rookFrom=move.from+3,rookTo=move.from+1;board[rookTo]=board[rookFrom];board[rookFrom]=null;
  } else if(move.castle==="queen"){
    const rookFrom=move.from-4,rookTo=move.from-1;board[rookTo]=board[rookFrom];board[rookFrom]=null;
  }
  let placed=piece;
  if(move.promotion) placed=color==="w"?move.promotion.toUpperCase():move.promotion.toLowerCase();
  board[move.to]=placed;
  if(piece==="K"){castling.delete("K");castling.delete("Q");}
  if(piece==="k"){castling.delete("k");castling.delete("q");}
  const rookRights={56:"Q",63:"K",0:"q",7:"k"};
  if(piece==="R"||piece==="r")castling.delete(rookRights[move.from]);
  if(captured==="R"||captured==="r")castling.delete(rookRights[move.to]);
  const enPassant=piece.toLowerCase()==="p"&&Math.abs(move.to-move.from)===16?(move.from+move.to)/2:-1;
  return {
    board,turn:enemy(color),castling:[...castling].join(""),enPassant,
    halfmove:piece.toLowerCase()==="p"||captured||move.enPassant?0:state.halfmove+1,
    fullmove:state.fullmove+(color==="b"?1:0)
  };
}

export function getLegalMoves(state, from = null) {
  const candidates=[];
  if(from!==null)candidates.push(...pseudoMoves(state,from));
  else for(let i=0;i<64;i++)if(colorOf(state.board[i])===state.turn)candidates.push(...pseudoMoves(state,i));
  return candidates.filter(move=>{
    const next=applyMove(state,move);
    const king=findKing(next,state.turn);
    return king>=0&&!isSquareAttacked(next,king,enemy(state.turn));
  });
}

export function playMove(state, from, to, promotion = "q") {
  const chosen=getLegalMoves(state,from).find(move=>move.to===to&&(move.promotion||"q")===promotion);
  return chosen ? {state:applyMove(state,chosen),move:chosen,error:null} : {state,move:null,error:"هذه النقلة غير قانونية."};
}

export function getGameStatus(state) {
  const legal=getLegalMoves(state), check=isInCheck(state,state.turn);
  if(legal.length===0)return check?{status:"checkmate",winner:enemy(state.turn),inCheck:true}:{status:"stalemate",winner:null,inCheck:false};
  return {status:check?"check":"playing",winner:null,inCheck:check,legalMoves:legal.length};
}
