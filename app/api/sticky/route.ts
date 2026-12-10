import {gameApi} from '../../../lib/game-api';
export const GET=(r:Request)=>gameApi(r,'sticky');
export const POST=(r:Request)=>gameApi(r,'sticky');
