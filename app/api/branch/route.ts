import {gameApi} from '../../../lib/game-api';
export const POST=(r:Request)=>gameApi(r,'branch');
