// Browser entrypoint for Sundial Citadel: Tide & Terrace.
import { startSundialGame } from './game.js';

const canvas = document.getElementById('arena-canvas');
startSundialGame(canvas);
