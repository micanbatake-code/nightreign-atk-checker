'use strict';

const effects = {
  p3: { group: 'physical', label: '+3', rate: '（10.5%）', multiplier: 1.105 },
  p4: { group: 'physical', label: '+4', rate: '（12%）', multiplier: 1.12 },
  e1: { group: 'elemental', label: '+1', rate: '（8%）', multiplier: 1.08 },
  e2: { group: 'elemental', label: '+2', rate: '（10%）', multiplier: 1.10 },
};
const effectKeys = Object.keys(effects);
const capacity = 3;
const ratios = [
  { value: 1, label: '物理100%' },
  { value: 0.5, label: 'ちいかわ！' },
  { value: 0, label: '属性100%' },
];

function emptyBuild() {
  return { red: false, blue: false, invasions: 0, p3: 0, p4: 0, e1: 0, e2: 0 };
}

function initialState() {
  return { builds: [emptyBuild(), emptyBuild()], active: 0, ratio: 1 };
}

function usedSlots(build) {
  return effectKeys.reduce((total, key) => total + build[key], 0);
}

function setEffect(build, key, count) {
  const updated = { ...build, [key]: count };
  let excess = usedSlots(updated) - capacity;
  const siblings = effectKeys.filter(other => other !== key && effects[other].group === effects[key].group);
  const opposite = effectKeys.filter(other => effects[other].group !== effects[key].group);
  for (const other of [...siblings, ...opposite]) {
    if (excess <= 0) break;
    const remove = Math.min(updated[other], excess);
    updated[other] -= remove;
    excess -= remove;
  }
  return updated;
}

function calculate(build, ratio) {
  const hal = Number(build.red) + Number(build.blue);
  const invasion = 1.07 ** build.invasions;
  const common = 1.06 ** hal * invasion;
  const physical = effects.p3.multiplier ** build.p3 * effects.p4.multiplier ** build.p4;
  const elemental = effects.e1.multiplier ** build.e1 * effects.e2.multiplier ** build.e2;
  return {
    invasion, physical, elemental,
    melee: common * physical,
    skill: common * 1.15 ** hal * (physical * ratio + elemental * (1 - ratio)),
  };
}

function compare(a, b) {
  const difference = Math.max(a, b) / Math.min(a, b) - 1;
  // Ignore floating-point drift when two mathematical results coincide.
  if (difference <= Number.EPSILON * 4) return { winner: null, percent: 0 };
  return { winner: a > b ? 0 : 1, percent: difference * 100 };
}

function init() {
  let state = initialState();
  const find = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clone = id => find(id).content.firstElementChild.cloneNode(true);
  const write = (root, key, value) => { find(`[data-value="${key}"]`, root).textContent = value; };
  const multiplier = value => `${value.toFixed(3)}倍`;
  const gain = value => `+${((value - 1) * 100).toFixed(2)}%`;
  const names = ['BUILD A', 'BUILD B'];
  const holder = find('#build-cards');
  const buildButtons = all('[data-build]');
  const ratioButtons = all('[data-ratio]');
  const previous = find('#previous');
  const next = find('#next');

  const outputs = names.map(() => ({}));
  const cards = names.map((name, index) => {
    const card = clone('#build-template');
    card.classList.add(index === 0 ? 'side-a' : 'side-b');
    write(card, 'name', name);
    const clear = find('[data-clear]', card);
    clear.setAttribute('aria-label', `${name}をクリア`);
    clear.addEventListener('click', () => {
      state.builds[index] = emptyBuild();
      render();
    });
    const ranges = { invasions: { group: 'invasions', label: '', rate: '1体あたり ＋7%' }, ...effects };
    Object.entries(ranges).forEach(([key, { group, label, rate }]) => {
      const row = clone('#range-template');
      const input = find('input', row);
      input.id = `build-${index}-${key}`;
      input.dataset.field = key;
      input.max = key === 'invasions' ? 4 : capacity;
      const type = { invasions: '夜侵入撃破数', physical: '物理攻撃力上昇', elemental: '属性攻撃力上昇' }[group];
      input.setAttribute('aria-label', type + label);
      const rowLabel = find('label', row);
      rowLabel.htmlFor = input.id;
      find('span', rowLabel).textContent = label;
      find('small', rowLabel).textContent = rate;
      const output = find('output', row);
      output.setAttribute('for', input.id);
      outputs[index][key] = output;
      if (key === 'invasions') {
        find('.invasions .group-head', card).append(output);
        find('.range-heading', row).append(find('[data-value="invasionsGain"]', card));
      }
      const ticks = find('.range-ticks', row);
      for (let tick = 0; tick <= Number(input.max); tick++) {
        const mark = document.createElement('span');
        mark.textContent = tick;
        ticks.append(mark);
      }
      find(`[data-ranges="${group}"]`, card).append(row);
    });
    card.addEventListener('input', event => {
      const { field } = event.target.dataset;
      if (!field) return;
      const build = state.builds[index];
      if (field in effects) {
        state.builds[index] = setEffect(build, field, event.target.valueAsNumber);
      } else {
        build[field] = event.target.type === 'checkbox' ? event.target.checked : event.target.valueAsNumber;
      }
      render();
    });
    holder.append(card);
    return card;
  });

  const invaders = cards.map(card => all('.invader', card));

  const comparisons = [['melee', '近接攻撃'], ['skill', '戦技攻撃']].map(([type, title]) => {
    const card = clone('#comparison-template');
    find('h3 span', card).textContent = title;
    if (type === 'skill') find('use', card).setAttribute('href', '#icon-skill');
    find('#comparisons').append(card);
    return { type, card };
  });
  const tableRows = ratios.map(({ label }) => {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = label;
    row.append(name, document.createElement('td'), document.createElement('td'));
    find('#all-results').append(row);
    return row;
  });

  function render() {
    const results = state.builds.map(build => calculate(build, state.ratio));
    cards.forEach((card, index) => {
      const build = state.builds[index];
      const result = results[index];
      card.hidden = index !== state.active;
      buildButtons[index].setAttribute('aria-pressed', String(!card.hidden));
      all('[data-field]', card).forEach(input => {
        const value = build[input.dataset.field];
        if (input.type === 'checkbox') {
          input.checked = value;
        } else {
          input.value = value;
          input.style.setProperty('--progress', `${value / Number(input.max) * 100}%`);
          const unit = input.dataset.field === 'invasions' ? '体' : '個';
          const count = value + unit;
          outputs[index][input.dataset.field].value = count;
          input.setAttribute('aria-valuetext', count);
        }
      });
      const slots = usedSlots(build);
      write(card, 'slots', `${slots} / ${capacity} 枠`);
      find('[data-build-slots]', buildButtons[index]).textContent = '深層遺物 ' + slots + ' / ' + capacity + ' 枠';
      all('.slots i', card).forEach((slot, position) => slot.classList.toggle('filled', position < slots));
      invaders[index].forEach((character, position) => character.classList.toggle('counted', position < build.invasions));
      write(card, 'invasionsGain', gain(result.invasion));
      write(card, 'physicalGain', gain(result.physical));
      write(card, 'elementalGain', gain(result.elemental));
      write(card, 'melee', multiplier(result.melee));
      write(card, 'skill', multiplier(result.skill));
      write(card, 'meleeGain', gain(result.melee));
      write(card, 'skillGain', gain(result.skill));
    });

    previous.disabled = state.active === 0;
    next.disabled = state.active === 1;
    const dots = find('#dots');
    dots.setAttribute('aria-label', `${state.active + 1} / 2`);
    all('i', dots).forEach((dot, index) => dot.classList.toggle('active', index === state.active));

    const physical = state.ratio;
    const elemental = 1 - physical;
    for (const [type, image, ratio] of [['physical', '#wylder', physical], ['elemental', '#duchess', elemental]]) {
      const value = find('#' + type + '-ratio');
      const inactive = !(ratio > 0);
      value.textContent = ratio * 100 + '%';
      value.classList.toggle('inactive', inactive);
      find(image).classList.toggle('inactive', inactive);
    }
    find('#physical-bar').style.width = physical * 100 + '%';
    ratioButtons.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.ratio) === state.ratio)));

    comparisons.forEach(({ type, card }) => {
      const [a, b] = results.map(result => result[type]);
      const { winner, percent } = compare(a, b);
      const max = Math.max(a, b);
      [['a', 'gainA', a], ['b', 'gainB', b]].forEach(([side, gainKey, value], index) => {
        write(card, side, multiplier(value));
        write(card, gainKey, gain(value));
        find(`[data-value="${side}"]`, card).classList.toggle('winner', index === winner);
        find(`.side-${side} .bar div`, card).style.width = `${value / max * 100}%`;
      });
      const verdict = find('.verdict', card);
      verdict.classList.toggle('winner', winner !== null);
      find('strong span', verdict).textContent = winner === null ? '両ビルド同値' : `${names[winner]} 優勢`;
      find(':scope > div span', verdict).textContent = (winner === null ? '' : '+') + percent.toFixed(2) + '%';
    });
    tableRows.forEach((row, index) => {
      const values = state.builds.map(build => calculate(build, ratios[index].value).skill);
      const { winner } = compare(...values);
      values.forEach((value, side) => {
        const cell = row.cells[side + 1];
        cell.textContent = multiplier(value);
        cell.classList.toggle('winner', side === winner);
      });
    });
  }

  function showBuild(index) {
    state.active = index;
    render();
  }
  buildButtons.forEach((button, index) => button.addEventListener('click', () => showBuild(index)));
  previous.addEventListener('click', () => {
    showBuild(0);
    next.focus({ preventScroll: true });
  });
  next.addEventListener('click', () => {
    showBuild(1);
    previous.focus({ preventScroll: true });
  });
  ratioButtons.forEach(button => button.addEventListener('click', () => {
    state.ratio = Number(button.dataset.ratio);
    render();
  }));
  find('#reset').addEventListener('click', () => {
    state = initialState();
    find('#all-ratios').open = false;
    render();
  });

  let gesture = null;
  holder.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.pointerType === 'mouse' || event.target.closest('input, button, label')) {
      gesture = null;
      return;
    }
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  holder.addEventListener('pointercancel', () => { gesture = null; });
  holder.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    const x = event.clientX - gesture.x;
    const y = event.clientY - gesture.y;
    gesture = null;
    if (Math.abs(x) >= 48 && Math.abs(x) > Math.abs(y) * 1.4) showBuild(x < 0 ? 1 : 0);
  });
  render();
}

if (typeof module !== 'undefined') module.exports = { calculate, compare, initialState, setEffect, usedSlots };
if (typeof document !== 'undefined') {
  init();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Service worker:', error.message));
  }
}
