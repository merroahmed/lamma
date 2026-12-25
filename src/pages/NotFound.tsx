import { Link } from 'react-router'
import { Empty } from './Home'
export const NotFound = () => <div className="wrap pt-14"><h1 className="sr-only">الصفحة مش موجودة</h1><Empty title="الصفحة دي مش موجودة" text="يمكن اللينك قديم أو اتكتب غلط."><Link to="/" viewTransition className="btn btn-main">ارجعي للرئيسية</Link></Empty></div>
