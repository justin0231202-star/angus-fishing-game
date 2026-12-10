import {gameApi} from '../../../lib/game-api';
export const POST=(request:Request)=>gameApi(request,'notices');
export const GET=(request:Request)=>gameApi(request,'notices');
