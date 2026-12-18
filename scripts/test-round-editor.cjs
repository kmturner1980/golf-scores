// Exercise the shared editor with the real controls on each page and no network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');
const read = path => fs.readFileSync(path, 'utf8');

function checkPage(coach) {
  const {window:w} = new JSDOM(read(coach ? 'admin.html' : 'round.html'), {runScripts:'outside-only'});
  const {editor, course, other} = w.eval(['stats','courses','holeTable','round-editor']
    .map(name => read('assets/js/' + name + '.js')).join('\n') +
    `\n({editor:createRoundEditor({coach:${coach}}),
      course:IDAHO_COURSES.find(c => c.pars?.length === 18 && c.tees?.length), other:OTHER_COURSE_VALUE})`);
  const field = name => w.document.getElementById(coach ? 'edit' + name[0].toUpperCase() + name.slice(1) : name);
  const change = (name, value, event = 'change') => {
    field(name).value = value;
    field(name).dispatchEvent(new w.Event(event, {bubbles:true}));
  };
  const rows = field('holeRows');
  editor.load();
  assert.equal(rows.children.length, 18);
  assert.throws(() => editor.collect(), /Course is required/);
  change('holesPlayed','9B');
  change('courseSelect',course.name);
  assert.equal(rows.children.length,9);
  assert.equal(rows.querySelector('.par').disabled,!coach);
  assert.throws(() => editor.collect(), /Hole 10/);
  for (const row of rows.children) row.querySelector('.score').value = '4';
  rows.querySelector('.score').dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(field('runningTotal').textContent,'36');
  const card = editor.collect();
  assert.equal(card.holesPlayed,'9B');
  assert.deepEqual(Array.from(card.holes,h=>h.hole), [10,11,12,13,14,15,16,17,18]);
  assert.deepEqual(Array.from(card.holes,h=>h.par), Array.from(course.pars.slice(9)));
  assert.equal(card.tees,course.tees[0].name);
  assert.equal(card.courseRating,course.tees[0].rating);
  assert.equal(card.slopeRating,course.tees[0].slope);

  field('entryModeSummary').click();
  assert(!rows.querySelector('.score').required);
  assert.throws(() => editor.collect(), /Total score/);
  assert.equal(+field('summaryPar').value, course.pars.slice(9).reduce((a,b)=>a+b));
  change('summaryScore','40');
  change('summaryFairwaysHit','0');
  change('summaryPars','5','input');
  change('summaryBogeys','4','input');
  assert.equal(field('summaryHoleCheck').textContent,'9');
  const summary = editor.collect();
  assert.equal(summary.summaryHoles,9);
  assert.equal(summary.summaryFairwaysHit,'0');
  assert.equal(summary.summaryPutts,'');
  assert.equal(summary.holes,undefined);
  field('entryModeHoles').click();
  assert(rows.querySelector('.score').required);
  assert.equal(editor.collect().holes[0].score,4);

  field('entryModeSummary').click();
  change('holesPlayed','18');
  assert.equal(+field('summaryPar').value, course.pars.reduce((a,b)=>a+b));
  change('summaryPar','35','input');
  change('holesPlayed','9F');
  assert.equal(field('summaryPar').value,'35');

  editor.load({RoundID:'old',HolesPlayed:'9',Course:course.name,Tees:course.tees[0].name},
    [{RoundID:'old',Hole:1,Score:5,Par:5,Putts:0,Penalties:0,FairwayHit:'N'}]);
  assert.equal(field('holesPlayed').value,'9F');
  assert.equal(rows.querySelector('.score').value,'5');
  assert.equal(rows.querySelector('.putts').value,'0');
  if (coach) assert.equal(rows.querySelector('.par').value,'5');

  editor.load();
  change('courseSelect',other);
  change('courseOther','  Test Club ');
  change('courseOtherCity','Boise');
  change('teeOther','Blue');
  change('courseRating','71.2');
  change('slopeRating','125');
  field('entryModeSummary').click();
  change('summaryScore','82');
  assert.throws(() => editor.collect(), /Total par/);
  change('summaryPar','72');
  const manual = editor.collect();
  assert.equal(manual.course,'Test Club (Boise)');
  assert.equal(manual.tees,'Blue');
  assert.equal(manual.courseRating,'71.2');
  assert.equal(manual.summaryFairwaysHit,'');
  w.close();
  return structuredClone({card,summary,manual});
}

assert.deepEqual(checkPage(true),checkPage(false));
console.log('Coach and player scorecards, summaries, manual courses and legacy nines passed');
