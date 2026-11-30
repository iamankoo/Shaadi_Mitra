import { render } from 'preact';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/shell.css';
import { App } from './app/App';
import { startRouter } from './app/router';
import { initStore } from './state/store';

initStore();
startRouter(import.meta.env.DEV || __PDF_LAB__);

const root = document.getElementById('app');
if (root) render(<App />, root);
