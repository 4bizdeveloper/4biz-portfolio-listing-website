const days = [
  ["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"],
  ["thu", "Thursday"], ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"],
] as const;

type Faq = { question: string; answer: string };

function parseSchedule(value?: string | null): Record<string, string[][]> {
  if (!value) return {};
  try { return JSON.parse(value) as Record<string, string[][]>; } catch { return {}; }
}

export function BusinessHoursFields({ value }: { value?: string | null }) {
  const schedule = parseSchedule(value);
  return <fieldset className="field schedule-fields"><legend>Business hours</legend><small>Select the days you’re open and set your usual opening and closing times.</small>
    {days.map(([key, label]) => {
      const range = schedule[key]?.[0];
      return <div className="hours-row" key={key}><label><input type="checkbox" name={`open_${key}`} defaultChecked={Boolean(range)} /> {label}</label><label htmlFor={`start_${key}`}>Opens</label><input id={`start_${key}`} name={`start_${key}`} type="time" defaultValue={range?.[0] ?? "09:00"} /><label htmlFor={`end_${key}`}>Closes</label><input id={`end_${key}`} name={`end_${key}`} type="time" defaultValue={range?.[1] ?? "17:00"} /></div>;
    })}
  </fieldset>;
}

export function FaqFields({ faqs = [], count = 3 }: { faqs?: Faq[]; count?: number }) {
  return <fieldset className="field faq-fields"><legend>Frequently asked questions</legend><small>Add common questions customers ask. You can leave any pair blank.</small>
    {Array.from({ length: count }, (_, index) => <div className="faq-row" key={index}><div className="field"><label htmlFor={`faqQuestion_${index}`}>Question {index + 1}</label><input id={`faqQuestion_${index}`} name={`faqQuestion_${index}`} defaultValue={faqs[index]?.question ?? ""} maxLength={180} placeholder="For example, Which areas do you serve?" /></div><div className="field"><label htmlFor={`faqAnswer_${index}`}>Answer</label><input id={`faqAnswer_${index}`} name={`faqAnswer_${index}`} defaultValue={faqs[index]?.answer ?? ""} maxLength={800} placeholder="Write a short, helpful answer" /></div></div>)}
  </fieldset>;
}

