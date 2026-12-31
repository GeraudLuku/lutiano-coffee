import { useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CONTACT_METHODS, REQUEST_STEPS, VENUE_TYPES, WANTS } from "@/lib/event-fields";
import { EVENT_GROUPS } from "@/lib/events";
import { useI18n, useSite } from "@/lib/i18n";
import {
  newDraft,
  requestLines,
  stepIssues,
  toRequest,
  today,
  type FieldIssues,
} from "@/lib/request-rules";
import { sendEventRequest } from "@/lib/site.functions";
import type { EventDraft } from "@/lib/types";
import { Counter } from "./counter";
import { ContactList, PageIntro } from "./shared";

/** A choice shown as a button that stays pressed. */
function Choice({
  chosen,
  onClick,
  children,
}: {
  chosen: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={chosen ? "secondary" : "outline"}
      aria-pressed={chosen}
      onClick={onClick}
    >
      {children}
      {chosen && <Check />}
    </Button>
  );
}

function HowItWorks() {
  const { t } = useI18n();
  return (
    <aside className="summary-panel">
      <h2>{t.events.howTitle}</h2>
      <ol className="how-list">
        {t.events.how.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <p className="text-sm">{t.events.notBooked}</p>
    </aside>
  );
}

function Form({ barista }: { barista: boolean }) {
  const { t } = useI18n();
  const [d, setD] = useState(() => newDraft(barista));
  const [step, setStep] = useState(0);
  const [issues, setIssues] = useState<FieldIssues>({});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState("");
  const [reference, setReference] = useState("");
  const busy = useRef(false);
  const top = useRef<HTMLDivElement>(null);
  const f = t.events.fields;
  const name = REQUEST_STEPS[step] ?? "event";

  /** Changes answers and clears what was wrong with them. */
  const patch = (change: Partial<EventDraft>) => {
    setD((old) => ({ ...old, ...change }));
    setIssues((old) =>
      Object.fromEntries(Object.entries(old).filter(([field]) => !(field in change))),
    );
  };
  const goTo = (next: number) => {
    setStep(next);
    setIssues({});
    setFailure("");
    top.current?.scrollIntoView({ block: "start" });
  };
  const next = () => {
    const found = stepIssues(d, name);
    setIssues(found);
    if (Object.keys(found).length === 0) return goTo(step + 1);
    // Wait for the messages to be drawn, then bring the first one into view.
    requestAnimationFrame(() =>
      top.current?.querySelector(".error-text")?.scrollIntoView({ block: "center" }),
    );
  };
  const submit = async () => {
    // A second click can arrive before the button is drawn as disabled.
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setFailure("");
    const result = await sendEventRequest({ data: toRequest(d, t) }).catch(() => null);
    setSending(false);
    busy.current = false;
    if (result?.ok) setReference(result.reference);
    else setFailure(result?.message ?? t.events.failed);
  };

  /**
   * A label, its control and, under it, what to correct. A counter names its own input: inside a label, a click on the
   * text would press its first button.
   */
  const field = (
    key: keyof typeof f,
    control: ReactNode,
    options: { optional?: boolean; full?: boolean; counter?: boolean } = {},
  ) => {
    const issue = issues[key as keyof EventDraft];
    const Box = options.counter ? "div" : "label";
    return (
      <Box className={options.full ? "field full-field" : "field"}>
        <span>
          {f[key]}
          {options.optional && <small> ({t.events.optional})</small>}
        </span>
        {control}
        {issue && (
          <span className="error-text" role="alert">
            {t.common.invalid[issue]}
          </span>
        )}
      </Box>
    );
  };
  const text = (
    key: "city" | "address" | "eventTypeOther" | "name" | "company" | "phone" | "email" | "date",
    props: React.ComponentProps<"input"> = {},
  ) => (
    <Input
      maxLength={150}
      aria-invalid={!!issues[key]}
      value={d[key]}
      onChange={(e) => patch({ [key]: e.target.value })}
      {...props}
    />
  );

  if (reference)
    return (
      <div className="success-page" role="status">
        <CheckCircle2 size={64} aria-hidden />
        <h2>{t.events.sentTitle}</h2>
        <p>{t.events.sentText}</p>
        <p>
          {t.events.reference}
          {t.common.colon}
          <strong>{reference}</strong>
        </p>
        <Button
          onClick={() => {
            setReference("");
            setD(newDraft(barista));
            goTo(0);
          }}
        >
          {t.events.another}
          <ArrowRight />
        </Button>
      </div>
    );

  return (
    <div className="workflow-layout">
      <div className="workflow" ref={top}>
        <ol className="steps">
          {REQUEST_STEPS.map((key, i) => (
            <li key={key} aria-current={i === step ? "step" : undefined}>
              <Button
                type="button"
                variant={i === step ? "secondary" : "ghost"}
                disabled={i > step || sending}
                onClick={() => goTo(i)}
              >
                <span>{i < step ? <Check size={16} /> : i + 1}</span>
                {t.events.steps[key]}
              </Button>
            </li>
          ))}
        </ol>
        <h2>{t.events.steps[name]}</h2>

        {name === "event" && (
          <>
            <fieldset className="event-types">
              <legend className="sr-only">{f.eventType}</legend>
              {EVENT_GROUPS.map((group) => (
                <div key={group.id}>
                  <h3>{t.eventCats[group.id]}</h3>
                  <div className="option-list">
                    {group.types.map((type) => (
                      <Choice
                        key={type}
                        chosen={d.eventType === type}
                        onClick={() => patch({ eventType: type })}
                      >
                        {t.eventCats[type]}
                      </Choice>
                    ))}
                  </div>
                </div>
              ))}
              {issues.eventType && (
                <p className="error-text full-field" role="alert">
                  {t.common.invalid[issues.eventType]}
                </p>
              )}
            </fieldset>
            <div className="form-grid">
              {d.eventType === "other_event" &&
                field("eventTypeOther", text("eventTypeOther", { maxLength: 100 }), { full: true })}
              {field("date", text("date", { type: "date", min: today() }))}
              {field(
                "startTime",
                <Counter
                  time
                  label={f.startTime}
                  invalid={!!issues.startTime}
                  value={d.startTime}
                  onChange={(startTime) => patch({ startTime })}
                />,
                { counter: true },
              )}
              {field(
                "hours",
                <Counter
                  label={f.hours}
                  invalid={!!issues.hours}
                  value={d.hours}
                  onChange={(hours) => patch({ hours })}
                />,
                { counter: true },
              )}
              {field(
                "guests",
                <Counter
                  label={f.guests}
                  invalid={!!issues.guests}
                  value={d.guests}
                  onChange={(guests) => patch({ guests })}
                />,
                { counter: true },
              )}
              {field("city", text("city"))}
              {field(
                "venue",
                <select
                  value={d.venue}
                  onChange={(e) => patch({ venue: e.target.value as EventDraft["venue"] })}
                >
                  <option value="">{t.events.choose}</option>
                  {VENUE_TYPES.map((v) => (
                    <option key={v} value={v}>
                      {t.events.venues[v]}
                    </option>
                  ))}
                </select>,
                { optional: true },
              )}
              {field("address", text("address"), { optional: true, full: true })}
            </div>
          </>
        )}

        {name === "needs" && (
          <div className="form-grid">
            <fieldset className="full-field">
              <legend>
                {f.wants} <small>({t.events.optional})</small>
              </legend>
              <div className="filter-buttons">
                {WANTS.map((want) => (
                  <Choice
                    key={want}
                    chosen={d.wants.includes(want)}
                    onClick={() =>
                      patch({
                        wants: d.wants.includes(want)
                          ? d.wants.filter((w) => w !== want)
                          : [...d.wants, want],
                      })
                    }
                  >
                    {t.events.wants[want]}
                  </Choice>
                ))}
              </div>
            </fieldset>
            <fieldset className="full-field">
              <legend>{t.events.needBarista}</legend>
              <div className="filter-buttons">
                {[true, false].map((yes) => (
                  <Choice
                    key={String(yes)}
                    chosen={d.barista === yes}
                    onClick={() => patch({ barista: yes })}
                  >
                    {yes ? t.common.yes : t.common.no}
                  </Choice>
                ))}
              </div>
            </fieldset>
            {d.barista &&
              field(
                "baristaCount",
                <Counter
                  label={f.baristaCount}
                  invalid={!!issues.baristaCount}
                  value={d.baristaCount}
                  onChange={(baristaCount) => patch({ baristaCount })}
                />,
                { counter: true },
              )}
            {field(
              "notes",
              <textarea
                rows={4}
                maxLength={1000}
                value={d.notes}
                onChange={(e) => patch({ notes: e.target.value })}
              />,
              { optional: true, full: true },
            )}
          </div>
        )}

        {name === "contact" && (
          <div className="form-grid">
            {field("name", text("name", { autoComplete: "name" }))}
            {field("phone", text("phone", { type: "tel", autoComplete: "tel", maxLength: 30 }))}
            {field("email", text("email", { type: "email", autoComplete: "email" }), {
              optional: d.method !== "email",
            })}
            {field("company", text("company", { autoComplete: "organization" }), {
              optional: true,
            })}
            <fieldset className="full-field">
              <legend>{f.method}</legend>
              <div className="filter-buttons">
                {CONTACT_METHODS.map((method) => (
                  <Choice
                    key={method}
                    chosen={d.method === method}
                    onClick={() => patch({ method })}
                  >
                    {t.events.methods[method]}
                  </Choice>
                ))}
              </div>
            </fieldset>
            <input
              className="trap"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={d.website}
              onChange={(e) => patch({ website: e.target.value })}
            />
            <p className="full-field text-sm">
              {t.events.privacy}{" "}
              <Link className="underline" to="/privacy" target="_blank">
                {t.events.privacyLink}
              </Link>
            </p>
          </div>
        )}

        {name === "review" &&
          (["event", "needs", "contact"] as const).map((part, i) => (
            <section className="review-part" key={part}>
              <h3>
                {t.events.steps[part]}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={sending}
                  aria-label={`${t.common.edit}${t.common.colon}${t.events.steps[part]}`}
                  onClick={() => goTo(i)}
                >
                  <Pencil />
                  {t.common.edit}
                </Button>
              </h3>
              <dl>
                {requestLines(d, t, part).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}

        {failure && (
          <p className="error-text" role="alert">
            {failure}
          </p>
        )}
        <div className="form-actions">
          <Button
            type="button"
            variant="outline"
            disabled={step === 0 || sending}
            onClick={() => goTo(step - 1)}
          >
            <ArrowLeft />
            {t.events.back}
          </Button>
          {name === "review" ? (
            <Button type="button" disabled={sending} onClick={() => void submit()}>
              {sending ? t.events.sending : t.events.submit}
              <Check />
            </Button>
          ) : (
            <Button type="button" onClick={next}>
              {t.events.next}
              <ArrowRight />
            </Button>
          )}
        </div>
      </div>
      <HowItWorks />
    </div>
  );
}

/**
 * The event request page. The form collects personal data, so it is online only together with the privacy policy; until
 * then the page says how to reach the team.
 */
export function EventRequestPage({ barista = false }: { barista?: boolean }) {
  const { t } = useI18n();
  const { legalReady } = useSite();
  return (
    <>
      <PageIntro
        title={barista ? t.events.bookTitle : t.events.title}
        text={barista ? t.events.bookText : t.events.text}
      />
      <div className="content pb-20">
        {legalReady ? (
          <Form barista={barista} />
        ) : (
          <div className="workflow-layout">
            <div className="contact-panel">
              <h2>{t.support.contactTitle}</h2>
              <p>{t.events.contactInstead}</p>
              <ContactList />
            </div>
            <HowItWorks />
          </div>
        )}
      </div>
    </>
  );
}
