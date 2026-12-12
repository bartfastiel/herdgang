// Start page. By default the person's favourites, the one not made for the longest time first; „Alle“ has the whole
// cookbook, the ones made most often first. Search, time („Wie viel Zeit hast du?“) and any number of tags narrow both
// down together; every choice shows how many recipes it would leave, and choices that would leave none are not offered.
import { link } from '../nav.ts';
import { photoImg } from '../photos.ts';
import { groupTags } from '../recipe/tags.ts';
import { fitsTime, fmtMinutes, LONG, TIME_LIMITS, totalMinutes } from '../recipe/time.ts';
import { cookedCounts, createRecipe, entries, favorites, lastCooked, parsed, setFavorite, type Entry } from '../state.ts';
import { canEdit, currentCookbook, currentMode } from '../sync.ts';
import { clear, h, toast } from '../ui/dom.ts';

declare const __SAMPLE__: string;

type Scope = 'fav' | 'all';

// the filter survives opening a recipe and coming back; a fresh start of the app begins with the favourites
let query = '';
let scope: Scope | null = null;
let limit = 0;
let tags: string[] = [];
let tagsOpen = false;

/** favourites made within this time are listed below the others */
const RECENT = 14 * 24 * 60 * 60 * 1000;

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const haystacks = new Map<string, string>();
function haystack(e: Entry): string {
  let s = haystacks.get(e.head.id);
  if (s === undefined) {
    const r = parsed(e.head).recipe;
    s = norm([r.title, r.subtitle || '', r.tags.join(' '), ...r.sections.flatMap((sec) => sec.steps.flatMap((st) => st.ingredients.map((i) => i.name)))].join(' '));
    haystacks.set(e.head.id, s);
  }
  return s;
}

function ago(t: number): string {
  const day = (x: number) => new Date(x).setHours(0, 0, 0, 0);
  const d = Math.round((day(Date.now()) - day(t)) / 86400000);
  if (d <= 0) return 'heute gemacht';
  if (d === 1) return 'gestern gemacht';
  if (d < 14) return `vor ${d} Tagen gemacht`;
  if (d < 60) return `vor ${Math.round(d / 7)} Wochen gemacht`;
  if (d < 730) return `vor ${Math.round(d / 30.4)} Monaten gemacht`;
  return `vor ${Math.floor(d / 365)} Jahren gemacht`;
}

export function homeView(root: HTMLElement): void {
  const scopeBar = h('div', { class: 'scope', role: 'group', 'aria-label': 'Welche Rezepte?' });
  const timeBar = h('div', { class: 'filter' });
  const tagBar = h('div', { class: 'filter' });
  const status = h('div', { class: 'hits row', 'aria-live': 'polite' });
  const list = h('div', null);

  const render = () => {
    const all = entries();
    const fav = favorites();
    const made = cookedCounts();
    const last = lastCooked();
    const favCount = all.filter((e) => fav[e.recipe.id]).length;
    const current: Scope = scope || (favCount ? 'fav' : 'all');
    const words = norm(query.trim()).split(/\s+/).filter(Boolean);

    // what matches search, time and tags; `skip` leaves one of them out, to count what another choice would leave
    const matches = (e: Entry, skip?: 'time') => {
      const r = parsed(e.head).recipe;
      return tags.every((t) => r.tags.indexOf(t) >= 0) && (skip === 'time' || fitsTime(totalMinutes(r), limit)) && words.every((w) => haystack(e).indexOf(w) >= 0);
    };
    const pool = current === 'fav' ? all.filter((e) => fav[e.recipe.id]) : all;
    const hits = pool.filter((e) => matches(e));

    // ---- favourites or all ----
    clear(scopeBar);
    for (const [s, label, n] of [['fav', '★ Favoriten', favCount], ['all', 'Alle', all.length]] as [Scope, string, number][])
      scopeBar.appendChild(
        h('button', { type: 'button', class: 'seg-btn' + (s === current ? ' on' : ''), 'aria-pressed': s === current ? 'true' : 'false', onclick: () => ((scope = s), render()) }, `${label} (${n})`),
      );

    const chip = (label: string, count: number | null, on: boolean, tap: () => void) =>
      h('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: () => (tap(), render()) }, label, count === null ? null : h('span', { class: 'n' }, String(count)));

    // ---- time ----
    clear(timeBar);
    const anyTime = pool.filter((e) => matches(e, 'time')).map((e) => totalMinutes(parsed(e.head).recipe));
    const times = h('div', { class: 'chips', role: 'group', 'aria-label': 'Wie viel Zeit hast du?' });
    for (const l of TIME_LIMITS.concat(LONG + 1)) {
      const n = anyTime.filter((m) => fitsTime(m, l)).length;
      if (n || l === limit) times.appendChild(chip(l > LONG ? 'über ' + fmtMinutes(LONG) : fmtMinutes(l).replace('1 h 30 min', '1½ h'), n, l === limit, () => (limit = l === limit ? 0 : l)));
    }
    if (times.childElementCount) timeBar.append(h('p', { class: 'filter-title' }, 'Wie viel Zeit hast du?'), times);

    // ---- tags: chosen ones always visible, the others in groups behind a button ----
    clear(tagBar);
    const counts = new Map<string, number>();
    for (const e of hits) for (const t of parsed(e.head).recipe.tags) counts.set(t, (counts.get(t) || 0) + 1);
    const free = new Map(Array.from(counts).filter(([t]) => tags.indexOf(t) < 0));
    const top = h('div', { class: 'chips' });
    if (free.size || tags.length)
      top.appendChild(
        h('button', { type: 'button', class: 'chip more', 'aria-expanded': tagsOpen ? 'true' : 'false', onclick: () => ((tagsOpen = !tagsOpen), render()) }, 'Schlagworte ' + (tagsOpen ? '▴' : '▾')),
      );
    for (const t of tags)
      top.appendChild(h('button', { type: 'button', class: 'chip on', 'aria-pressed': 'true', 'aria-label': t + ' entfernen', onclick: () => ((tags = tags.filter((x) => x !== t)), render()) }, t + ' ✕'));
    tagBar.appendChild(top);
    if (tagsOpen) {
      const box = h('div', { class: 'tag-groups' });
      for (const g of groupTags(free)) {
        box.appendChild(h('p', { class: 'filter-title' }, g.title));
        box.appendChild(h('div', { class: 'chips', role: 'group', 'aria-label': g.title }, g.tags.map((t) => chip(t, free.get(t) as number, false, () => (tags = tags.concat(t))))));
      }
      if (!free.size) box.appendChild(h('p', { class: 'muted small' }, 'Keine weiteren Schlagworte in dieser Auswahl.'));
      tagBar.appendChild(box);
    }

    // ---- result ----
    const filtered = !!(words.length || limit || tags.length);
    clear(status);
    if (filtered) {
      status.appendChild(h('b', null, hits.length === 1 ? '1 Rezept' : hits.length + ' Rezepte'));
      status.appendChild(
        h('button', {
          type: 'button',
          class: 'link',
          onclick: () => {
            query = search.value = '';
            limit = 0;
            tags = [];
            render();
          },
        }, 'Filter zurücksetzen'),
      );
    }

    const card = (e: Entry) => {
      const r = parsed(e.head).recipe;
      const minutes = totalMinutes(r);
      const on = !!fav[e.recipe.id];
      return h('div', { class: 'item' },
        h('a', { class: 'item-link', href: link('recipe', e.recipe.id) },
          e.photos.length ? photoImg(e.photos[0], 'thumb', 'item-photo') : null,
          h('h3', null, r.title),
          r.subtitle ? h('p', null, r.subtitle) : null,
          h('div', { class: 'meta' },
            minutes !== undefined ? h('span', { class: 'time' }, '⏱ ' + fmtMinutes(minutes)) : null,
            r.yieldText ? h('span', null, r.yieldText) : null,
            made[e.recipe.id] ? h('span', { class: 'badge' }, `${made[e.recipe.id]}× gemacht`) : null,
            last[e.recipe.id] ? h('span', null, ago(last[e.recipe.id])) : null,
            e.comments.length ? h('span', { class: 'badge warn' }, '💬 ' + e.comments.length) : null)),
        h('button', {
          type: 'button',
          class: 'icon-btn star' + (on ? ' on' : ''),
          'aria-pressed': on ? 'true' : 'false',
          'aria-label': 'Favorit: ' + r.title,
          onclick: () => {
            // stay in this list, also when the first favourite would make the favourites the default
            scope = current;
            void setFavorite(e.recipe.id, !on).then(() => {
              render();
              if (on) toast('Kein Favorit mehr.', { label: 'Rückgängig', run: () => void setFavorite(e.recipe.id, true).then(render) });
            });
          },
        }, on ? '★' : '☆'));
    };
    const cards = (items: Entry[]) => h('div', { class: 'list' }, items.map(card));

    clear(list);
    if (current === 'fav') {
      // never noted as made counts as the longest time; among those the one marked first
      const since = (e: Entry) => last[e.recipe.id] || 0;
      const sorted = hits.slice().sort((a, b) => since(a) - since(b) || fav[a.recipe.id] - fav[b.recipe.id]);
      const recent = sorted.filter((e) => Date.now() - since(e) < RECENT);
      const due = sorted.filter((e) => recent.indexOf(e) < 0);
      if (due.length) list.append(h('h2', { class: 'list-title' }, 'Lange nicht gekocht'), cards(due));
      if (recent.length) list.append(h('h2', { class: 'list-title' }, 'In den letzten zwei Wochen gekocht'), cards(recent));
      if (!favCount) list.appendChild(h('p', { class: 'muted' }, 'Noch keine Favoriten. Tippe unter „Alle“ bei deinen Lieblingsrezepten auf den Stern.'));
      const others = filtered ? all.filter((e) => !fav[e.recipe.id] && matches(e)).length : 0;
      if (!hits.length && favCount) list.appendChild(h('p', { class: 'muted' }, 'Kein Favorit passt dazu.'));
      if (others)
        list.appendChild(h('p', null, h('button', { type: 'button', class: 'wide more-all', onclick: () => ((scope = 'all'), render()) }, others === 1 ? '1 weiteres Rezept unter „Alle“' : `${others} weitere Rezepte unter „Alle“`)));
    } else {
      // most often made first; otherwise alphabetical (entries() is sorted by title, sort() is stable)
      if (hits.length) list.appendChild(cards(hits.slice().sort((a, b) => (made[b.recipe.id] || 0) - (made[a.recipe.id] || 0))));
      else if (all.length) list.appendChild(h('p', { class: 'muted' }, 'Nichts gefunden.'));
      if (all.length && !favCount) list.insertBefore(h('p', { class: 'notice info' }, 'Tippe bei deinen Lieblingsrezepten auf ☆. Dann siehst du hier zuerst die Favoriten, die du am längsten nicht gekocht hast.'), list.firstChild);
    }
  };

  const search = h('input', { type: 'search', placeholder: 'Rezept oder Zutat suchen …', 'aria-label': 'Suchen', value: query, enterkeyhint: 'search' }) as HTMLInputElement;
  search.addEventListener('input', () => {
    query = search.value;
    render();
  });
  root.appendChild(h('div', { class: 'search' }, search));
  if (entries().length) root.append(scopeBar, timeBar, tagBar, status);
  root.appendChild(list);
  if (!entries().length) {
    const cb = currentCookbook();
    root.appendChild(
      h('section', { class: 'card' },
        h('h2', null, 'Noch keine Rezepte'),
        h('p', null, cb ? `„${cb.name}“ ist noch leer.` : 'Hier erscheinen deine Rezepte.'),
        currentMode() === 'preview' && typeof __SAMPLE__ === 'string' && __SAMPLE__
          ? h('button', { type: 'button', class: 'primary', onclick: () => void createRecipe(__SAMPLE__, 'Beispiel').then(() => window.dispatchEvent(new Event('herdgang:render'))) }, 'Beispielrezept laden')
          : null),
    );
  }
  if (canEdit()) root.appendChild(h('p', null, h('a', { class: 'button wide', href: link('new') }, '＋ Neues Rezept')));
  render();
}
