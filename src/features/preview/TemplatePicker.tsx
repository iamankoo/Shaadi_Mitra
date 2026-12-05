/** The four original designs as a radio group. Choosing one only changes `templateId`. */
import { biodata, setTemplate, uiLanguage } from '../../state/store';
import { TEMPLATES } from '../../templates/registry';

export function TemplatePicker({ labelledBy }: { labelledBy: string }) {
  const ui = uiLanguage.value;
  const selected = biodata.value.templateId;
  return (
    <div class="template-picker" role="radiogroup" aria-labelledby={labelledBy}>
      {TEMPLATES.map((t) => (
        <label key={t.id} class="template-picker__option" data-template={t.id}>
          <input type="radio" name="template" value={t.id} checked={selected === t.id} onChange={() => setTemplate(t.id)} />
          <img src={t.art.thumb} alt="" width="480" height="671" />
          <span class="template-picker__name">{t.name[ui]}</span>
        </label>
      ))}
    </div>
  );
}
