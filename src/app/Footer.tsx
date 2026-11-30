import { strings } from '../state/store';
import { Icon } from './Icon';

/** Site footer: privacy statement (D8) and the ARIL Labs credit. */
export function Footer() {
  const t = strings.value;
  return (
    <footer class="site-footer">
      <p class="site-footer__privacy">
        <Icon name="lock" size={18} />
        <span>{t.footer.privacy}</span>
      </p>
      <p class="site-footer__credit">
        {t.footer.madeBy} · © {new Date().getFullYear()}
      </p>
    </footer>
  );
}
