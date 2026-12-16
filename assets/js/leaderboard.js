// All rankings and minimums are applied by Supabase. No roster or player links are fetched.
(() => {
  const el = (id) => document.getElementById(id);
  const school = el('school');
  const year = el('season');
  const order = el('stat');
  const status = el('status');
  const teams = document.querySelectorAll('.filter button');
  let boards = {};
  let requestId = 0;

  // Key, column heading, ranking label, best-first direction, qualification note.
  const columns = [
    [
      'avg',
      'Avg / 18',
      'Scoring average',
      1,
      'Minimum 54 holes. Tournament rounds count double in the average.',
    ],
    ['low18', 'Low 18', 'Low 18', 1, 'Best score from a completed 18-hole round.'],
    ['low9', 'Low 9', 'Low 9', 1, 'Best score from a completed nine-hole round.'],
    [
      'fairways',
      'Fairways',
      'Fairways hit',
      -1,
      'Minimum 30 recorded fairway opportunities on par 4s and 5s.',
    ],
    ['gir', 'GIR', 'Greens in regulation', -1, 'Greens in regulation, with at least 54 holes tracked.'],
    ['putts', 'Putts / 18', 'Putts per 18', 1, 'Fewest putts per 18, with at least 54 holes tracked.'],
    ['birdies', 'Birdies', 'Most birdies', -1, 'Total birdies on recorded holes this season.'],
    [
      'gain',
      'Saved / 18',
      'Most improved',
      -1,
      'Strokes saved per 18 over the last five rounds compared with the previous five.',
    ],
  ];
  const awards = [
    ['low18', 'Low 18', '<path d="M5 20V3l13 3-13 5"/><path d="M2 20c1-2 7-3 12-2s7 2 6 3M16 14h5"/>'],
    [
      'low9',
      'Low 9',
      '<circle cx="12" cy="8.5" r="6.5"/><path d="M9 10l1 1m2 1 1-.1M6 15q6 1.5 6 7 0-5.5 6-7"/>',
    ],
    [
      'birdies',
      'Most birdies',
      '<path d="M2 5q8 0 12 8l4-3 4 1-3 2q-1 6-8 6l-8 2 5-5-3-3h4Q4 10 2 5Z"/><path d="m12 10 5-7-1 6"/>',
    ],
    ['gain', 'Most improved', '<path d="M2 6l7 7 4-4 9 10m-7 0h7v-7"/>'],
  ];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function format(value, key) {
    if (value == null) return '—';
    if (key === 'fairways' || key === 'gir') return value + '%';
    if (['avg', 'gain', 'putts'].includes(key)) return value.toFixed(1);
    return String(value);
  }

  function renderLeaders() {
    const highlights = el('highlights');
    highlights.replaceChildren();
    for (const [key, caption, icon] of awards) {
      const list = boards[key];
      if (!list?.length) continue;
      const article = element('article');
      const button = element('button', 'award');
      button.title = key === 'gain' ? 'Rank by strokes saved per 18' : 'Rank by ' + caption.toLowerCase();
      button.onclick = () => showBoard(key);
      const label = element('span', 'label');
      // Icon paths are constants above. All data from the API is rendered as text.
      label.innerHTML =
        '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none">' +
        icon +
        '</svg>';
      label.append(caption);
      const row = element('span', 'leader');
      const tied = list.filter((p) => p.rank === 1);
      row.append(
        element('span', 'value', format(list[0][key], key)),
        element(
          'span',
          'name',
          tied.length > 2 ? tied.length + ' tied' : tied.map((p) => p.name).join(' & '),
        ),
      );
      button.append(label, row);
      article.append(button);
      highlights.append(article);
    }
    el('leaders').hidden = !highlights.childElementCount;
  }

  function showBoard(key, focusHeader = false) {
    order.value = key;
    const list = boards[key];
    const [, , label, , note] = columns[order.selectedIndex];
    el('explain').textContent = note;
    const results = el('results');
    if (!list?.length) {
      results.replaceChildren(element('p', 'empty', 'This ranking needs at least three qualifying golfers.'));
      return;
    }
    const visible = columns.filter(([metric]) => boards[metric]?.length);
    const table = element('table');
    table.setAttribute('aria-label', 'Top five by ' + label.toLowerCase());
    const head = table.createTHead().insertRow();
    function heading(cls, text) {
      const cell = element('th', cls, text);
      cell.scope = 'col';
      head.append(cell);
      return cell;
    }
    heading('pos', 'Rank');
    heading('golfer', 'Player');
    heading('count', 'Rounds');
    function classes(metric) {
      let cls = 'metric ' + metric;
      if (['low18', 'low9', 'gir'].includes(metric)) cls += ' short';
      if (visible.length > 6 && ['birdies', 'gain'].includes(metric)) cls += ' extra';
      return cls + (key === metric ? ' chosen' : '');
    }
    for (const [metric, caption, name, direction] of visible) {
      const cell = heading(classes(metric));
      const button = element('button', '', caption);
      button.title = 'Rank by ' + name.toLowerCase();
      button.onclick = () => showBoard(metric, true);
      if (metric === key) {
        cell.setAttribute('aria-sort', direction === 1 ? 'ascending' : 'descending');
        const arrow = element('span', '', direction === 1 ? '↓' : '↑');
        arrow.setAttribute('aria-hidden', 'true');
        button.append(arrow);
      }
      cell.append(button);
    }
    const body = table.createTBody();
    list.forEach((player, i) => {
      const row = body.insertRow();
      if (player.rank === 1) row.className = 'first';
      const tied = player.rank === list[i - 1]?.rank || player.rank === list[i + 1]?.rank;
      const name = element('th', 'golfer', player.name);
      name.scope = 'row';
      row.append(
        element('td', 'pos', (tied ? 'T' : '') + player.rank),
        name,
        element('td', 'count', player.rounds),
      );
      for (const [metric] of visible)
        row.append(element('td', classes(metric), format(player[metric], metric)));
    });
    results.replaceChildren(table);
    if (focusHeader) head.querySelector('.chosen button').focus({ preventScroll: true });
  }

  function message(text, retry = false) {
    status.hidden = false;
    status.querySelector('span').textContent = text;
    el('retry').hidden = !retry;
  }

  async function load() {
    const id = ++requestId;
    const sex = document.querySelector('.filter button[aria-pressed=true]').value;
    const payload = { action: 'leaderboard', school: school.value, sex, year: year.value || null };
    el('leaders').hidden = el('standings').hidden = true;
    message('Loading standings…');
    try {
      const result = await Api.get(payload);
      // A slow response for a previous group must never overwrite the current one.
      if (id !== requestId) return;
      year.replaceChildren(...result.years.map((y) => new Option(y, y)));
      year.disabled = !result.years.length;
      if (year.disabled) {
        year.add(new Option('Year', ''));
        return message('No seasons have been added for ' + school.value + ' yet.');
      }
      if (!result.year) {
        year.replaceChildren(new Option('Year', ''));
        year.disabled = true;
        return message('This season is no longer available. Reload the default season.', true);
      }
      year.value = result.year;
      boards = result.boards;
      if (!Object.keys(boards).length) {
        return message(
          'Standings will appear when at least three golfers in this group qualify for a category.',
        );
      }
      renderLeaders();
      // Early in a season low nine may be available before anyone has 54 holes.
      const firstAvailable = columns.find(([metric]) => boards[metric]?.length);
      showBoard(boards[order.value]?.length ? order.value : firstAvailable[0]);
      el('asOf').textContent =
        'As of ' +
        new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });
      el('standings').hidden = false;
      status.hidden = true;
    } catch {
      if (id === requestId)
        message('Couldn’t load the standings. Check your connection and try again.', true);
    }
  }

  columns.forEach(([key, , name]) => order.add(new Option(name, key)));
  order.onchange = () => showBoard(order.value);
  year.onchange = load;
  school.onchange = () => {
    // Let the selected school's default choose the year, even for equal year labels.
    year.replaceChildren(new Option('Year', ''));
    year.disabled = true;
    load();
  };
  for (const button of teams) {
    button.onclick = () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      teams.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      load();
    };
  }
  el('rules').onclick = () => el('dialog').showModal();
  el('close').onclick = el('done').onclick = () => el('dialog').close();
  el('retry').onclick = load;
  load();
})();
