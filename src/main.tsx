import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import './styles.css'
import { Shell } from './components/Shell'
import { Home } from './pages/Home'
import { RecipePage } from './pages/RecipePage'
import { Favorites } from './pages/Favorites'
import { Shopping } from './pages/Shopping'
import { Credits } from './pages/Credits'
import { NotFound } from './pages/NotFound'
import { startCloud } from './store/cloud'

const router = createHashRouter([
  { element: <Shell />, children: [
    { path: '/', element: <Home /> },
    { path: '/recipe/:id', element: <RecipePage /> },
    { path: '/favorites', element: <Favorites /> },
    { path: '/shopping', element: <Shopping /> },
    { path: '/credits', element: <Credits /> },
    { path: '*', element: <NotFound /> },
  ] },
])

startCloud()
createRoot(document.getElementById('root')!).render(<StrictMode><RouterProvider router={router} /></StrictMode>)
