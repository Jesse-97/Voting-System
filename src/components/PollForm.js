import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Modal from "./Modal.js";
import { PlusIcon, TrashIcon } from "./Icons.js";
import { api } from "../lib/api.js";
import { CATEGORIES } from "../lib/polls.js";

const DURATIONS = [
  { label: "1 hour", hours: 1 },
  { label: "1 day", hours: 24 },
  { label: "3 days", hours: 72 },
  { label: "1 week", hours: 168 },
  { label: "2 weeks", hours: 336 },
  { label: "30 days", hours: 720 },
  { label: "Custom…", hours: "custom" },
];
const MAX_OPTIONS = 10;
const MAX_TAGS = 8;

const toLocalInput = (date) => {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

let optionKey = 0;
const blankOption = () => ({ key: ++optionKey, text: "" });

export default function PollForm({ poll, onClose, onSaved }) {
  const editing = Boolean(poll);
  const [question, setQuestion] = useState(poll?.question || "");
  const [description, setDescription] = useState(poll?.description || "");
  const [options, setOptions] = useState(() => (editing ? poll.options.map((o) => ({ key: o.id, text: o.text })) : [blankOption(), blankOption()]));
  const [tags, setTags] = useState(poll?.tags || []);
  const [tagDraft, setTagDraft] = useState("");
  const [category, setCategory] = useState(poll?.category || "General");
  const [duration, setDuration] = useState(24);
  const [customEnd, setCustomEnd] = useState(() => toLocalInput(editing ? poll.expiresAt : Date.now() + 2 * 864e5));
  const [visibility, setVisibility] = useState(poll?.visibility || "public");
  const [allowMultiple, setAllowMultiple] = useState(poll?.allowMultiple || false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const optionRefs = useRef({});
  const [focusKey, setFocusKey] = useState(null);

  useEffect(() => {
    if (focusKey == null) return;
    optionRefs.current[focusKey]?.focus();
    setFocusKey(null);
  }, [focusKey, options]);

  const dirty = useMemo(
    () =>
      editing
        ? question !== poll.question || description !== (poll.description || "") || category !== poll.category || visibility !== poll.visibility || allowMultiple !== poll.allowMultiple || tags.join() !== poll.tags.join() || customEnd !== toLocalInput(poll.expiresAt)
        : Boolean(question.trim() || description.trim() || options.some((o) => o.text.trim()) || tags.length),
    [editing, poll, question, description, category, visibility, allowMultiple, tags, customEnd, options]
  );

  const requestClose = useCallback(() => {
    if (dirty && !busy) setConfirmDiscard(true);
    else onClose();
  }, [dirty, busy, onClose]);

  const filledOptions = options.map((o) => o.text.trim()).filter(Boolean);
  const duplicates = new Set(filledOptions.map((t) => t.toLowerCase()).filter((t, i, all) => all.indexOf(t) !== i));

  const updateOption = (key, text) => setOptions((list) => list.map((o) => (o.key === key ? { ...o, text } : o)));
  const addOption = (focus = true) => {
    if (options.length >= MAX_OPTIONS) return;
    const next = blankOption();
    setOptions((list) => [...list, next]);
    if (focus) setFocusKey(next.key);
  };
  const removeOption = (key) => setOptions((list) => (list.length <= 2 ? list : list.filter((o) => o.key !== key)));

  const commitTag = () => {
    const parts = tagDraft.split(",").map((t) => t.trim().toLowerCase().replace(/^#/, "")).filter(Boolean);
    if (parts.length) setTags((list) => [...new Set([...list, ...parts])].slice(0, MAX_TAGS));
    setTagDraft("");
  };

  const endDate = () => (duration === "custom" || editing ? new Date(customEnd) : new Date(Date.now() + duration * 3600 * 1000));

  const submit = async (e) => {
    e.preventDefault();
    const end = endDate();
    if (!question.trim()) return setError("Add a question.");
    if (!editing && filledOptions.length < 2) return setError("Add at least two options.");
    if (!editing && duplicates.size) return setError("Two options are the same. Make each one different.");
    if (Number.isNaN(end.getTime()) || (!editing && end <= new Date())) return setError("Pick an end time in the future.");

    const pendingTag = tagDraft.trim() ? [...new Set([...tags, ...tagDraft.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean)])] : tags;
    setBusy(true);
    setError("");
    try {
      const body = { question: question.trim(), description: description.trim(), category, visibility, allowMultiple, tags: pendingTag, expiresAt: end.toISOString() };
      const saved = editing
        ? await api(`/polls/${poll.id}`, { method: "PUT", body })
        : await api("/polls", { method: "POST", body: { ...body, options: filledOptions } });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={editing ? "Edit poll" : "Create a poll"}
      onClose={requestClose}
      size="lg"
      footer={
        <>
          <span className="muted small footer-hint">{editing ? "Options can't be changed once people can vote." : "Tip: press Enter in the last option to add another."}</span>
          <button className="btn btn-ghost" type="button" onClick={requestClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" form="poll-form" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save changes" : "Post poll"}
          </button>
        </>
      }
    >
      <form id="poll-form" className="form" onSubmit={submit} noValidate>
        <div className="field">
          <div className="field-label">
            <label htmlFor="pf-question">Question</label>
            <span className="counter">{question.length}/200</span>
          </div>
          <input id="pf-question" data-autofocus value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} placeholder="What do you want to ask?" />
        </div>

        <div className="field">
          <div className="field-label">
            <label htmlFor="pf-desc">
              Description <span className="muted">(optional)</span>
            </label>
            <span className="counter">{description.length}/500</span>
          </div>
          <textarea id="pf-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder="Add context for voters" />
        </div>

        <div className="field">
          <div className="field-label">
            <span>Options</span>
            <span className="counter">
              {options.length}/{MAX_OPTIONS}
            </span>
          </div>
          <div className="option-inputs">
            {options.map((option, index) => (
              <div className="option-input" key={option.key}>
                <span className="option-index">{index + 1}</span>
                <input
                  ref={(el) => (optionRefs.current[option.key] = el)}
                  value={option.text}
                  onChange={(e) => updateOption(option.key, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (index === options.length - 1) addOption();
                      else optionRefs.current[options[index + 1].key]?.focus();
                    }
                  }}
                  maxLength={100}
                  placeholder={`Option ${index + 1}`}
                  disabled={editing}
                  aria-invalid={duplicates.has(option.text.trim().toLowerCase())}
                  aria-label={`Option ${index + 1}`}
                />
                {!editing && (
                  <button type="button" className="icon-button" onClick={() => removeOption(option.key)} disabled={options.length <= 2} aria-label={`Remove option ${index + 1}`}>
                    <TrashIcon size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {!editing && options.length < MAX_OPTIONS && (
            <button type="button" className="btn btn-ghost btn-sm add-option" onClick={() => addOption()}>
              <PlusIcon size={15} /> Add option
            </button>
          )}
        </div>

        <div className="field">
          <div className="field-label">
            <label htmlFor="pf-tags">
              Tags <span className="muted">(optional)</span>
            </label>
            <span className="counter">
              {tags.length}/{MAX_TAGS}
            </span>
          </div>
          <div className="tag-input">
            {tags.map((tag) => (
              <button type="button" key={tag} className="tag tag-removable" onClick={() => setTags((list) => list.filter((t) => t !== tag))} aria-label={`Remove tag ${tag}`}>
                #{tag} ×
              </button>
            ))}
            {tags.length < MAX_TAGS && (
              <input
                id="pf-tags"
                value={tagDraft}
                onChange={(e) => (e.target.value.endsWith(",") ? (setTagDraft(e.target.value), setTimeout(commitTag, 0)) : setTagDraft(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commitTag();
                  } else if (e.key === "Backspace" && !tagDraft && tags.length) {
                    setTags((list) => list.slice(0, -1));
                  }
                }}
                onBlur={commitTag}
                placeholder={tags.length ? "Add another" : "e.g. campus, sports (press Enter)"}
                maxLength={30}
              />
            )}
          </div>
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="pf-category">Category</label>
            <select id="pf-category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>

          {editing ? (
            <div className="field">
              <label htmlFor="pf-end">Ends at</label>
              <input id="pf-end" type="datetime-local" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            </div>
          ) : (
            <div className="field">
              <label htmlFor="pf-duration">Duration</label>
              <select id="pf-duration" value={duration} onChange={(e) => setDuration(e.target.value === "custom" ? "custom" : Number(e.target.value))}>
                {DURATIONS.map((d) => (
                  <option key={d.label} value={d.hours}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!editing && duration === "custom" && (
            <div className="field field-span">
              <label htmlFor="pf-custom-end">Ends at</label>
              <input id="pf-custom-end" type="datetime-local" value={customEnd} min={toLocalInput(Date.now())} onChange={(e) => setCustomEnd(e.target.value)} />
            </div>
          )}
        </div>

        <div className="field">
          <span className="field-label">Who can see it</span>
          <div className="segmented" role="radiogroup" aria-label="Visibility">
            {[
              ["public", "Public", "Listed on the home page"],
              ["private", "Unlisted", "Only people with the link"],
            ].map(([value, label, hint]) => (
              <button type="button" key={value} role="radio" aria-checked={visibility === value} className={visibility === value ? "is-active" : ""} onClick={() => setVisibility(value)}>
                <strong>{label}</strong>
                <span>{hint}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="checkbox">
          <input type="checkbox" checked={allowMultiple} onChange={(e) => setAllowMultiple(e.target.checked)} />
          <span>Let people pick more than one option</span>
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>

      {confirmDiscard && (
        <Modal
          title="Discard changes?"
          size="sm"
          onClose={() => setConfirmDiscard(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setConfirmDiscard(false)}>
                Keep editing
              </button>
              <button className="btn btn-danger" onClick={onClose} data-autofocus>
                Discard
              </button>
            </>
          }
        >
          <p className="muted">What you've typed will be lost.</p>
        </Modal>
      )}
    </Modal>
  );
}
