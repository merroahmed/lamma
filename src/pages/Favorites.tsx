import { useEffect } from 'react'
import { Link } from 'react-router'
import { RECIPE } from '../data/recipes'
import { useStore } from '../store/store'
import { RecipeCard } from '../components/RecipeCard'
import { Empty } from './Home'

export function Favorites() {
  const ids = useStore(s => s.favorites).filter(id => RECIPE[id])
  useEffect(() => { document.title = 'وصفاتي المفضلة | لَمّة' }, [])
  return (
    <div className="wrap pt-14">
      <h1 className="display text-[clamp(2.5rem,6vw,4.5rem)]">وصفاتي المفضلة</h1>
      {ids.length ? <div className="mt-8 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{[...ids].reverse().map((id, i) => <RecipeCard key={id} recipe={RECIPE[id]} i={i} h="h2" />)}</div>
        : <Empty title="لسه ما اخترتيش حاجة" text="دوسي على القلب في أي أكلة تعجبك، وهتلاقيها هنا."><Link to="/" state={{ discover: true }} viewTransition className="btn btn-main">شوفي الأكلات</Link></Empty>}
    </div>
  )
}
