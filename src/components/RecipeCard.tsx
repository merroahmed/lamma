import { Link, useViewTransitionState } from 'react-router'
import { ING } from '../data/ingredients'
import { PHOTOS } from '../data/photos'
import type { Recipe } from '../data/types'
import type { Match } from '../lib/match'
import { minutes, num, people } from '../lib/quantity'
import { actions, useStore } from '../store/store'
import { Icon } from './Icon'

export function FavoriteButton({ recipe, big = false }: { recipe: Recipe; big?: boolean }) {
  const on = useStore(s => s.favorites.includes(recipe.id))
  return (
    <button type="button" aria-pressed={on} aria-label={big ? undefined : `${recipe.name}: ضيفيها للمفضلة`} onClick={() => actions.toggleFavorite(recipe.id)}
      className={big ? `btn ${on ? 'bg-tomato text-white' : 'btn-line'}` : `absolute top-0 left-0 z-10 grid size-12 place-items-center transition-colors ${on ? 'bg-tomato text-white' : 'bg-white text-ink hover:text-tomato'}`}>
      <Icon key={String(on)} name="heart" fill={on} className={on ? 'pop' : ''} />{big && (on ? 'في المفضلة' : 'ضيفيها للمفضلة')}
    </button>
  )
}

export function RecipeCard({ recipe, match, i = 0, h = 'h3' }: { recipe: Recipe; match?: Match; i?: number; h?: 'h2' | 'h3' }) {
  const to = `/recipe/${recipe.id}`, moving = useViewTransitionState(to), p = PHOTOS[recipe.id], H = h
  return (
    <article className="rise group relative flex flex-col" style={{ '--i': Math.min(i, 8) } as React.CSSProperties}>
      <div className="relative aspect-[4/3] overflow-hidden bg-shelf">
        <img src={p.src} alt={recipe.name} width={900} height={675} loading={i < 3 ? 'eager' : 'lazy'} decoding="async" className="size-full object-cover transition-transform duration-700 ease-settle motion-safe:group-hover:scale-105" style={{ objectPosition: p.focus, viewTransitionName: moving ? 'dish' : undefined }} />
        <FavoriteButton recipe={recipe} />
      </div>
      <div className="flex grow flex-col pt-4 pb-5">
        <H className="display text-[1.7rem]"><Link to={to} viewTransition className="outline-offset-4 transition-colors group-hover:text-tomato after:absolute after:inset-0">{recipe.name}</Link></H>
        <dl className="mt-1 flex flex-wrap gap-x-4 text-sm text-ink-soft">
          <div className="flex gap-1"><dt>تحضير</dt><dd className="font-medium text-ink">{minutes(recipe.prep)}</dd></div>
          {recipe.cook > 0 && <div className="flex gap-1"><dt>طبخ</dt><dd className="font-medium text-ink">{minutes(recipe.cook)}</dd></div>}
          <div className="flex gap-1"><dt className="sr-only">الكمية</dt><dd>لـ{people(recipe.serves)}</dd></div>
        </dl>
        {match ? (
          <div className="mt-3 text-sm">
            <div className="mb-2 flex gap-1" aria-hidden="true">{Array.from({ length: match.total }, (_, k) => <span key={k} className={`h-1.5 grow ${k < match.have.length ? 'bg-tomato' : k < match.have.length + match.swaps.length ? 'bg-orange' : 'bg-line'}`} />)}</div>
            <p className="font-medium">عندك {num(match.have.length)} من {num(match.total)} مكونات</p>
            {match.missing.length > 0 && <p className="text-tomato-deep">ناقصك: {match.missing.map(m => ING[m].name).join('، ')}</p>}
            {match.swaps.map(s => <p key={s.missing} className="text-ink-soft">بدل {ING[s.missing].name}: {ING[s.use].name}</p>)}
          </div>
        ) : <p className="mt-2 line-clamp-2 text-sm text-ink-soft">{recipe.blurb}</p>}
      </div>
      <div className="glass-edge" />
    </article>
  )
}
