const { PGlite } = require('@electric-sql/pglite');
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function run() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec('create schema extensions; create role anon; create role authenticated;');
  for (const file of fs.readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(fs.readFileSync('supabase/migrations/' + file, 'utf8'));
  }
  await db.exec("select golf.set_password('test-password-only'); set role anon");
  const call = async (action, params = {}) => (await db.query(
    'select public.golf_api($1::jsonb) as result', [JSON.stringify({ action, ...params })]
  )).rows[0].result;
  await assert.rejects(db.query('select * from golf.players'), /permission denied/);
  await assert.rejects(call('adminLogin',{password:'wrong'}),/Incorrect/);
  await assert.rejects(call('adminData'),/expired/);
  await assert.rejects(call('getPlayer'),/Invalid/);
  const auth = await call('adminLogin',{password:'test-password-only'});
  const admin = (action, params) => call(action,{...auth,...params});
  const { yearId } = await admin('createYear',{label:'2026'});
  const { Token: token } = await admin('addPlayer',{yearId,name:'Test',sex:'Girl'});
  const { Token: other } = await admin('addPlayer',{yearId,name:'Other',sex:'Boy'});
  const history = () => call('getPlayer',{token});
  const round = { token, yearId, date:'2026-08-01', holesPlayed:'9B',
    holes: Array.from({length:9},(_,i)=>({hole:i+10,par:4,score:5,puttDistance:'3-10'})) };
  const { roundId } = await call('submitRound',round);
  assert.equal((await history()).rounds[0].HolesPlayed,'9B');
  assert.equal((await call('getPlayer',{token:other})).holeScores.length,0);
  await assert.rejects(call('updatePlayerRound',{...round,roundId,token:other}),/not found/);
  await assert.rejects(call('updateRound',{...round,roundId}),/expired/);
  await assert.rejects(admin('updateRound',{...round,roundId,holes:[{hole:1,par:3,score:0}]}));
  assert.equal((await history()).holeScores.length,9);
  const second = await admin('createYear',{label:'Spring',playerTokens:[token,token]});
  const setDefault = params => db.query('select public.golf_set_default_season($1::jsonb)', [JSON.stringify(params)]);
  const defaults = async () => (await admin('adminData')).years.filter(y => y.IsDefault).map(y => y.YearID);
  assert.deepEqual(await defaults(), []);
  await assert.rejects(setDefault({token,yearId}), /expired/);
  await setDefault({...auth,yearId:second.yearId});
  assert.deepEqual(await defaults(), [second.yearId]);
  assert.equal((await history()).seasons.find(s => s.isDefault).yearId,second.yearId);
  assert.ok((await call('getPlayer',{token:other})).seasons.every(s => !s.isDefault));
  await assert.rejects(setDefault({...auth,yearId:'missing'}), /unlocked/);
  assert.deepEqual(await defaults(), [second.yearId]);
  await setDefault({...auth,yearId});
  assert.deepEqual(await defaults(), [yearId]);
  await admin('setYearLocked',{yearId,locked:true});
  assert.deepEqual(await defaults(), []);
  await setDefault({...auth,yearId:second.yearId});
  await assert.rejects(setDefault({...auth,yearId}), /unlocked/);
  assert.deepEqual(await defaults(), [second.yearId]);
  await admin('setYearLocked',{yearId,locked:false});
  assert.deepEqual(await defaults(), [second.yearId]);
  const assign = async params => db.query('select public.golf_assign_team($1::jsonb)', [JSON.stringify(params)]);
  const pick = { ...auth, yearId, tokens: [token, other], team: 'JV' };
  const roster = async () => (await admin('adminData')).playerYears;
  assert.ok((await roster()).every(m => m.Team === null));
  await assert.rejects(assign({...pick,session:null}),/expired/);
  await assert.rejects(assign({...pick,team:'Invalid'}),/Choose/);
  await assert.rejects(assign({...pick,tokens:[]}),/Select/);
  await assign(pick);
  await assert.rejects(assign({...pick,yearId:second.yearId,team:'Varsity'}),/no longer/);
  assert.equal((await roster()).find(m => m.YearID === second.yearId).Team,null);
  await assign({...pick,yearId:second.yearId,tokens:[token],team:'Varsity'});
  assert.equal((await roster()).find(m => m.YearID === second.yearId).Team,'Varsity');
  assert.ok((await roster()).filter(m => m.YearID === yearId).every(m => m.Team === 'JV'));
  await assign({...pick,team:null});
  assert.ok((await roster()).filter(m => m.YearID === yearId).every(m => m.Team === null));
  assert.equal((await history()).rounds[0].RoundID,roundId);
  await call('updatePlayerRound',{...round,roundId,yearId:second.yearId});
  assert.equal((await history()).rounds[0].Year,yearId);
  assert.equal((await history()).seasons[0].yearId,second.yearId);
  await admin('removePlayerFromYear',{yearId:second.yearId,token});
  await assert.rejects(call('submitRound',{...round,yearId:second.yearId}),/roster/);
  await admin('updatePlayer',{token,name:'Updated'});
  assert.equal((await history()).player.name,'Updated');
  await admin('setYearLocked',{yearId,locked:true});
  await assert.rejects(call('submitRound',round),/locked/);
  await assert.rejects(call('updatePlayerRound',{...round,roundId}),/locked/);
  const extra = await admin('submitRound',round);
  await admin('deleteRound',extra);
  assert.equal((await history()).holeScores.length,9);
  await admin('updateRound',{...round,roundId,entryMode:'summary',summaryHoles:9,summaryPar:36,summaryScore:45});
  assert.equal((await history()).holeScores.length,0);
  assert.equal((await history()).rounds[0].SummaryScore,45);
  await admin('removePlayersFromYear',{yearId,tokens:[token]});
  assert.equal((await history()).rounds.length,0);
  assert.equal((await admin('adminData')).rounds.length,1);
  await admin('addPlayerToYear',{yearId,token});
  await admin('deletePlayer',{token});
  assert.equal((await admin('adminData')).rounds.length,0);
  await admin('adminLogout');
  await assert.rejects(admin('adminData'),/expired/);
  await db.exec('reset role; truncate golf.years, golf.players cascade; set role anon');
  const login = await call('adminLogin',{password:'test-password-only'});
  const data = { players:[{Token:token,Name:'Test'}], years:[{YearID:yearId,Label:'Fall'}],
    playerYears:[{PlayerToken:token,YearID:yearId}], rounds:[{RoundID:roundId,PlayerToken:token,
      Year:yearId,Date:'2026-08-01T06:00:00.000Z',HolesPlayed:'9F'}],
    holeScores:[{RoundID:roundId,Hole:1,Par:4,Score:5}] };
  await call('importData',{...login,data});
  assert.equal((await history()).holeScores[0].Score,5);
  await assert.rejects(call('importData',{...login,data}),/empty/);
  await db.exec("reset role; update golf.sessions set expires = now() - interval '1 minute'; set role anon");
  await assert.rejects(call('adminData',login),/expired/);
  await assert.rejects(setDefault({...login,yearId}),/expired/);
  await db.close();
  console.log('Golf API integration checks passed');
}
run().catch(e => {console.error(e.message,e.where,e.position);process.exitCode=1;});
