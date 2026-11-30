import { render } from 'preact';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/shell.css';
import { App } from './app/App';
import { startRouter } from './app/router';
import { htmlLang } from './i18n';
import { initStore, uiLanguage } from './state/store';

initStore();
startRouter(import.meta.env.DEV || __PDF_LAB__);

// Set <html lang> before the first render (App keeps it in sync afterwards). Otherwise a
// Hindi page is first laid out with the English display font, downloading fonts it never
// shows and laying everything out twice — and screen readers briefly get the wrong language.
document.documentElement.lang = htmlLang[uiLanguage.value];

const root = document.getElementById('app');
if (root) render(<App />, root);
