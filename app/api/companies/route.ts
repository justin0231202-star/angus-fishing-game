import {gameApi} from '../../../lib/game-api';
export const GET=(request:Request)=>gameApi(request,'companies');
export const POST=(request:Request)=>gameApi(request,'companies');
