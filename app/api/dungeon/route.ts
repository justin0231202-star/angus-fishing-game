import {gameApi} from '../../../lib/game-api';
export const GET=(r:Request)=>gameApi(r,'dungeon');
export const POST=(r:Request)=>gameApi(r,'dungeon');
