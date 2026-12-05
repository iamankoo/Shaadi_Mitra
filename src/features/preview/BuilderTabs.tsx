/**
 * Form / Preview tabs for screens below 1024 px (from there both panels are side by side).
 * Both panels stay mounted, so switching never loses the step, typed values or error state.
 */
import { useRef } from 'preact/hooks';
import { strings } from '../../state/store';
import { builderTab, fitReport, type BuilderTab } from './state';

const TABS: readonly BuilderTab[] = ['form', 'preview'];

export function BuilderTabs() {
  const t = strings.value.preview;
  const active = builderTab.value;
  const overflow = fitReport.value.overflow;
  const list = useRef<HTMLDivElement>(null);
  /** Where the user was in the form, restored on the way back. */
  const formScroll = useRef(0);

  const select = (tab: BuilderTab) => {
    if (tab === builderTab.peek()) return;
    if (tab === 'preview') formScroll.current = window.scrollY;
    builderTab.value = tab;
    requestAnimationFrame(() => {
      if (tab === 'form') window.scrollTo({ top: formScroll.current, behavior: 'instant' });
      else {
        // Bring the top of the preview into view if the user had scrolled past it.
        const builder = list.current?.nextElementSibling;
        if (builder && builder.getBoundingClientRect().top < 0) builder.scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const next: BuilderTab = e.key === 'Home' ? 'form' : e.key === 'End' ? 'preview' : builderTab.peek() === 'form' ? 'preview' : 'form';
    select(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <div ref={list} class="builder-tabs" role="tablist" aria-label={t.tabsLabel}>
      {TABS.map((tab) => (
        <button
          key={tab}
          id={`tab-${tab}`}
          type="button"
          role="tab"
          class="builder-tabs__tab"
          aria-selected={active === tab}
          aria-controls={`panel-${tab}`}
          tabIndex={active === tab ? 0 : -1}
          onClick={() => select(tab)}
          onKeyDown={onKeyDown}
        >
          <span>{tab === 'form' ? t.formTab : t.previewTab}</span>
          {tab === 'preview' && overflow && (
            <span class="builder-tabs__flag" data-testid="overflow-flag">
              <span aria-hidden="true">!</span>
              <span class="visually-hidden">{t.tooLongTitle}</span>
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
