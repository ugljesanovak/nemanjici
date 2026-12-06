// Vercel функција /api/dvoboj. Логика је у server/dvoboj.js, ван фасцикле api/,
// јер Vercel од сваког фајла у api/ прави посебну функцију.
import dvoboj from '../server/dvoboj.js';

const store = dvoboj.storeFromEnv(process.env);

export default {
  fetch: (request) => dvoboj.handle(request, store)
};
