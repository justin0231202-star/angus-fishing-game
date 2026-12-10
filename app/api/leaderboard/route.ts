import {gameApi} from '../../../lib/game-api';
export const GET=(request:Request)=>gameApi(request,'leaderboard');
