// Browser integration checks using synthetic players. Requires jsdom and Node 22+.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { webcrypto } = require('node:crypto');
const { JSDOM } = require('jsdom');
const read = path => fs.readFileSync(path,'utf8');
const origin = 'https://example.org/';
const entry = 'round.html?token=private-test-code&season=a';
const sleep = () => new Promise(resolve => setTimeout(resolve, 50));
let storage = {};
const secret = webcrypto.randomUUID();
const data = {
  player:{name:'Test'}, draftKey:secret, seasons:[{yearId:'a',label:'2027'},{yearId:'b',label:'2026'}],
  players:[{Name:'Test',Token:'private-test-code',Sex:'Girl',DraftKey:secret}],
  years:[{YearID:'a',Label:'2027',TeamType:'High School',IsDefault:true}],
  playerYears:[{YearID:'a',PlayerToken:'private-test-code',Team:'JV'}],
  rounds:[{RoundID:'edit',Year:'a',PlayerToken:'private-test-code',Date:'2026-04-01',Course:'Sample',
    HolesPlayed:'18',EntryMode:'summary',SummaryScore:81,SummaryPar:72}], holeScores:[]
};
const submissions = [];
let rotations = 0;
async function open(path, blocked = false) {
  const html = read(path.split('?')[0]).replace(/<script src="([^"?]+)[^"]*"><\/script>/g,
    (_,file) => '<script>' + read(file).replaceAll('location.replace(back.href)','window.destination = back.href')
      .replace('location.reload()', 'window.reloaded = true') + '</script>');
  const {window:w} = new JSDOM(html,{url:origin + path,runScripts:'dangerously',beforeParse(w) {
    Object.assign(w,{TextEncoder,TextDecoder,scrollTo(){},confirm:()=>true});
    Object.defineProperty(w,'crypto',{value:webcrypto});
    w.sessionStorage.setItem('adminSession','coach-session');
    for(const [k,v] of Object.entries(storage)) w.localStorage.setItem(k,v);
    if(blocked) Object.defineProperty(w,'localStorage',{get(){throw Error('blocked');}});
    w.fetch = async (_,options) => {
      const {payload} = JSON.parse(options.body);
      let result = data;
      if(payload.action === 'submitRound') {
        submissions.push(payload);
        if(submissions.length === 1) throw new w.TypeError('Lost response');
        result = {roundId:'new'};
      }
      if(payload.action === 'replacePlayerLink') {
        assert.equal(payload.session,'coach-session');
        rotations++;
        result = {token:webcrypto.randomUUID()};
        data.players[0].Token = data.playerYears[0].PlayerToken = data.rounds[0].PlayerToken = result.token;
        data.players[0].DraftKey = webcrypto.randomUUID();
      }
      return {ok:true,json:async()=>structuredClone(result)};
    };
  }});
  const q = selector => w.document.querySelector(selector);
  const set = (selector,value,event='input') => {
    q(selector).value = value;
    q(selector).dispatchEvent(new w.Event(event,{bubbles:true}));
  };
  const submit = () => q('#roundForm').dispatchEvent(new w.Event('submit',{cancelable:true}));
  function close() {
    if(!blocked) storage = {...w.localStorage};
    w.close();
  }
  await sleep();
  return {w,q,set,submit,close};
}

async function run() {
  let p = await open(entry);
  p.set('#holesPlayed','9B','change');
  p.q('#courseSelect').selectedIndex = 1;
  p.set('#courseSelect',p.q('#courseSelect').value,'change');
  p.set('.score','4');
  p.set('.putts','0');
  p.set('.putt-distance','10-20','change');
  p.set('#notes','Only visible after recovery');
  await sleep();
  assert.match(p.q('.draft-tools span').textContent,/saved/);
  p.close();
  assert.equal(Object.keys(storage).length,1);
  for(const value of [secret,'Only visible','private-test-code','coach-session']) assert(!JSON.stringify(storage).includes(value));
  p = await open(entry.replace('season=a','season=b'));
  assert(p.q('.resume-draft').hidden);
  p.close();
  p = await open('player.html?token=private-test-code');
  assert(p.q('#playerDrafts a').href.endsWith(entry));
  p.close();
  p = await open(entry);
  assert(p.q('#roundForm').hidden);
  p.q('.resume-draft').click();
  assert.equal(p.q('.score').value,'4');
  assert.equal(p.q('tr[data-hole="11"] .score').value,'');
  assert.equal(p.q('.putts').value,'0');
  assert.equal(p.q('.putt-distance').value,'10-20');
  assert.equal(p.q('#notes').value,'Only visible after recovery');
  p.q('#entryModeSummary').click();
  p.set('#summaryScore','41');
  p.set('#summaryPar','36');
  p.q('#isTournament').click();
  p.submit();
  p.submit();
  await sleep();
  assert.equal(submissions.length,1);
  assert.match(p.q('#formMessage').textContent,/retry this same draft/);
  p.close();
  p = await open(entry);
  p.q('.resume-draft').click();
  assert(p.q('#entryModeSummary').checked);
  assert(p.q('#isTournament').checked);
  assert.equal(p.q('#summaryScore').value,'41');
  p.submit();
  await sleep();
  assert.ok(submissions[0].submissionId);
  assert.deepEqual(submissions[1],submissions[0]);
  assert.match(p.w.destination,/#saved=new/);
  p.close();
  assert.equal(Object.keys(storage).length,0);
  p = await open(entry + '&edit=edit');
  p.set('#summaryScore','79');
  await sleep();
  p.close();
  p = await open(entry + '&edit=edit');
  p.q('.resume-draft').click();
  assert.equal(p.q('#summaryScore').value,'79');
  p.q('.discard-draft').click();
  p.close();
  assert.equal(Object.keys(storage).length,0);
  p = await open(entry,true);
  assert.match(p.q('.draft-tools span').textContent,/unavailable/);
  assert(!p.q('#roundForm').hidden);
  p.close();

  p = await open('admin.html');
  p.q('.roster-actions button').click();
  p.q('#addRoundBtn').click();
  await sleep();
  p.set('#editNotes','Coach draft');
  await sleep();
  p.close();
  p = await open('admin.html');
  p.q('#coachDrafts button').click();
  await sleep();
  p.q('.resume-draft').click();
  assert.equal(p.q('#editNotes').value,'Coach draft');
  p.q('.discard-draft').click();
  await sleep();
  p.w.confirm = () => false;
  p.q('#replaceLink').click();
  assert.equal(rotations,0);
  p.w.confirm = () => true;
  p.q('#replaceLink').click();
  await sleep();
  assert.equal(rotations,1);
  assert(p.q('#playerDetailLink').value.endsWith(data.players[0].Token));
  assert.match(p.q('#linkStatus').textContent,/revoked/);
  assert.equal(p.q('#playerDetailTiles .value').textContent,'1');
  p.close();
  console.log('Draft recovery, retry, discard, unavailable storage and coach link checks passed');
}
run().catch(err=>{console.error(err);process.exitCode=1;});
