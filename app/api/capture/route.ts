import {gameApi} from '../../../lib/game-api';
export const POST=(request:Request)=>gameApi(request,'capture');
