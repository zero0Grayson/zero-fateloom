import { createRoot } from 'react-dom/client';
import App from './App';
import { DeckProvider } from './components/DeckProvider';
import LayoutEditor from './layout-editor/LayoutEditor';

import './styles/base.css';
import './styles/cover.css';
import './styles/cards.css';
import './styles/table.css';
import './styles/panels.css';
import './styles/editor.css';
import './styles/next.css';
import './styles/layout-editor.css';
import './styles/v03.css';
import './styles/v04.css';

const isLayoutEditor = new URLSearchParams(window.location.search).get('dev') === 'layout';

createRoot(document.getElementById('root')!).render(
  <DeckProvider>
    {isLayoutEditor ? <LayoutEditor /> : <App />}
  </DeckProvider>,
);
