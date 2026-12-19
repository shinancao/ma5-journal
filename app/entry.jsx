import {createRoot} from 'react-dom/client'
import Home from './desk'
import first from '../lib/first.json'
import './globals.css'
createRoot(document.getElementById('root')).render(<Home first={first}/>)
