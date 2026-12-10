import {gameApi} from '../../../lib/game-api';
export const GET=(request:Request)=>gameApi(request,'trading');
export const POST=(request:Request)=>gameApi(request,'trading');
