import test from "node:test";
import assert from "node:assert/strict";
import { applyMove, createInitialState, getGameStatus, getLegalMoves, parseSquare, playMove, squareName } from "./chess.js";

function play(state, from, to, promotion="q") {
  const result=playMove(state,parseSquare(from),parseSquare(to),promotion);
  assert.equal(result.error,null,from+"-"+to+" should be legal");
  return result.state;
}

test("initial chess position has twenty legal moves",()=>{
  const state=createInitialState();
  assert.equal(getLegalMoves(state).length,20);
  assert.equal(state.turn,"w");
});

test("square conversion uses algebraic chess notation",()=>{
  assert.equal(parseSquare("e2"),52);
  assert.equal(squareName(52),"e2");
  assert.equal(parseSquare("z9"),-1);
});

test("a pawn double move sets the en-passant target",()=>{
  const state=play(createInitialState(),"e2","e4");
  assert.equal(state.enPassant,parseSquare("e3"));
  assert.equal(state.turn,"b");
});

test("en-passant capture removes the bypassed pawn",()=>{
  let state=createInitialState();
  state=play(state,"e2","e4");
  state=play(state,"a7","a6");
  state=play(state,"e4","e5");
  state=play(state,"d7","d5");
  state=play(state,"e5","d6");
  assert.equal(state.board[parseSquare("d5")],null);
  assert.equal(state.board[parseSquare("d6")],"P");
});

test("legal move generation never permits capturing the opposing king",()=>{
  const state={board:Array(64).fill(null),turn:"w",castling:"",enPassant:-1,halfmove:0,fullmove:1};
  state.board[parseSquare("a1")]="K";state.board[parseSquare("e1")]="R";state.board[parseSquare("e8")]="k";
  assert.ok(!getLegalMoves(state,parseSquare("e1")).some(move=>move.to===parseSquare("e8")));
});

test("promotion offers four choices and applies the selected piece",()=>{
  const state={board:Array(64).fill(null),turn:"w",castling:"",enPassant:-1,halfmove:0,fullmove:1};
  state.board[parseSquare("a1")]="K";state.board[parseSquare("h8")]="k";state.board[parseSquare("b7")]="P";
  const moves=getLegalMoves(state,parseSquare("b7")).filter(m=>m.to===parseSquare("b8"));
  assert.equal(moves.length,4);
  const promoted=playMove(state,parseSquare("b7"),parseSquare("b8"),"n");
  assert.equal(promoted.state.board[parseSquare("b8")],"N");
});

test("castling is legal only when the path is clear and safe",()=>{
  const state={board:Array(64).fill(null),turn:"w",castling:"KQ",enPassant:-1,halfmove:0,fullmove:1};
  state.board[60]="K";state.board[63]="R";state.board[56]="R";state.board[4]="k";
  const moves=getLegalMoves(state,60);
  assert.ok(moves.some(m=>m.to===62&&m.castle==="king"));
  assert.ok(moves.some(m=>m.to===58&&m.castle==="queen"));
});

test("castling through an attacked square is forbidden",()=>{
  const state={board:Array(64).fill(null),turn:"w",castling:"K",enPassant:-1,halfmove:0,fullmove:1};
  state.board[60]="K";state.board[63]="R";state.board[4]="k";state.board[5]="r";
  assert.ok(!getLegalMoves(state,60).some(m=>m.castle==="king"));
});

test("moving the home rook removes its castling right",()=>{
  const state={board:Array(64).fill(null),turn:"w",castling:"K",enPassant:-1,halfmove:0,fullmove:1};
  state.board[60]="K";state.board[63]="R";state.board[4]="k";
  const moved=play(state,"h1","h2");
  assert.ok(!moved.castling.includes("K"));
});

test("fool's mate is detected as checkmate",()=>{
  let state=createInitialState();
  state=play(state,"f2","f3");state=play(state,"e7","e5");state=play(state,"g2","g4");state=play(state,"d8","h4");
  assert.deepEqual(getGameStatus(state),{status:"checkmate",winner:"b",inCheck:true});
});

test("a classic king-and-queen position is detected as stalemate",()=>{
  const state={board:Array(64).fill(null),turn:"b",castling:"",enPassant:-1,halfmove:0,fullmove:1};
  state.board[parseSquare("a8")]="k";state.board[parseSquare("c6")]="K";state.board[parseSquare("b6")]="Q";
  assert.equal(getGameStatus(state).status,"stalemate");
});
