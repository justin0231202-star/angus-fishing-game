import {gameApi} from '../../../lib/game-api';
export const GET=(request:Request)=>gameApi(request,'pet-loot');
export const POST=(request:Request)=>gameApi(request,'pet-loot');
