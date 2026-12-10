import {env} from 'cloudflare:workers';
import {accountsApi} from '../../../lib/accounts-api.mjs';
import {publicPlayer} from '../../../lib/game-api';
const handle=(request:Request)=>accountsApi(request,{database:(env as unknown as {DB:D1Database}).DB,publicPlayer});
export const GET=handle;
export const POST=handle;
