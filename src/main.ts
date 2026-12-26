import './style.css';
import { Game } from './game/Game';

const canvas = document.getElementById('game-canvas');
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('Elemento #game-canvas não encontrado.');
}

const game = new Game(canvas);
game.start();
