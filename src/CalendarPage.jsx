import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams, useParams } from 'react-router-dom';
import {
  ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Clock3, Plus, RefreshCw,
  Star, X,
} from 'lucide-react';
import { calendarRequest, dateFromKey, localDateKey } from './calendar/api';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CATEGORIES = [
  'Exam', 'Placement Drive', 'Technical Interview', 'HR Interview', 'Mock Test',
  'Aptitude Practice', 'Coding Practice', 'SQL Practice', 'Assignment', 'Personal Reminder',
];
const PRIORITIES = ['low', 'normal', 'high', 'urgent'];
const REMINDER_OPTIONS = [
  ['at_event', 'At event time'],
  ['10_minutes_before', '10 minutes before'],
  ['30_minutes_before', '30 minutes before'],
  ['1_hour_before', '1 hour before'],
  ['1_day_before', '1 day before'],
  ['3_days_before', '3 days before'],
  ['7_days_before', '7 days before'],
  ['custom', 'Custom time'],
];
const PRACTICE_PATHS = {
  sql_practice: '/sql',
  python_practice: '/dsa',
  aptitude_practice: '/aptitude',
  reasoning_practice: '/aptitude',
  coding_practice: '/dsa',
  mock_test: '/assessments',
  mock_interview: '/interviews',
  ai_mock_interview: '/ai-interview',
};

function monthLabel(date) {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
}

function mondayStart(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);
  return start;
}

function addDays(date, amount) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + amount);
  return result;
}

function dateList(start, count) {
  return Array.from({ length: count }, (_, index) => addDays(start, index));
}

function dateTimeLabel(dateTime, timeZone) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(dateTime));
}

function categoryClass(category) {
  if (category === 'Exam') return 'exam';
  if (category === 'Technical Interview' || category === 'HR Interview' || category === 'Placement Drive') return 'interview';
  if (category === 'Mock Test') return 'mock';
  if (category === 'Aptitude Practice' || category === 'Coding Practice' || category === 'SQL Practice') return 'practice';
  return 'reminder';
}

function eventForm(event, selectedDate, settings) {
  const start = event?.local_start ? new Date(event.local_start) : dateFromKey(selectedDate);
  const end = event?.local_end ? new Date(event.local_end) : new Date(start.getFullYear(), start.getMonth(), start.getDate(), 10);
  if (!event) {
    start.setHours(9, 0, 0, 0);
    end.setHours(10, 0, 0, 0);
  }
  const reminders = event?.reminders?.filter((item) => item.notification_status === 'scheduled') || [];
  return {
    title: event?.title || '',
    description: event?.description || '',
    category: event?.category || 'Personal Reminder',
    date: localDateKey(start),
    startTime: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`,
    endDate: localDateKey(end),
    endTime: `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`,
    timezone: event?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    priority: event?.priority || 'normal',
    isImportant: Boolean(event?.is_important),
    status: event?.status || 'scheduled',
    reminderTypes: reminders.map((item) => item.reminder_type),
    customReminder: reminders.find((item) => item.reminder_type === 'custom')?.local_datetime || '',
    emailEnabled: reminders.some((item) => item.email_enabled) || (!event && Boolean(settings?.email_reminders_enabled && settings?.smtp_delivery_ready)),
  };
}

function toEventPayload(form) {
  return {
    title: form.title,
    description: form.description,
    category: form.category,
    start_datetime: `${form.date}T${form.startTime}`,
    end_datetime: `${form.endDate}T${form.endTime}`,
    timezone: form.timezone,
    priority: form.priority,
    is_important: form.isImportant,
    status: form.status,
    reminders: form.status === 'cancelled' ? [] : form.reminderTypes.map((reminder_type) => ({
      reminder_type,
      custom_datetime: reminder_type === 'custom' ? form.customReminder : null,
      email_enabled: form.emailEnabled,
      in_app_enabled: true,
    })),
  };
}

function CalendarEventModal({ event, selectedDate, settings, onClose, onSave, saving, error }) {
  const [form, setForm] = useState(() => eventForm(event, selectedDate, settings));
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const toggleReminder = (reminderType) => setForm((current) => ({
    ...current,
    reminderTypes: current.reminderTypes.includes(reminderType)
      ? current.reminderTypes.filter((value) => value !== reminderType)
      : [...current.reminderTypes, reminderType],
  }));
  return (
    <div className="calendar-modal-scrim" role="presentation" onMouseDown={(click) => click.target === click.currentTarget && onClose()}>
      <section className="calendar-event-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-event-title">
        <div className="calendar-modal-heading">
          <div><p className="eyebrow">{event ? 'UPDATE YOUR SCHEDULE' : 'PLAN AHEAD'}</p><h2 id="calendar-event-title">{event ? 'Edit event' : 'Create event'}</h2></div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close event form"><X size={19} /></button>
        </div>
        <form className="calendar-event-form" onSubmit={(submit) => { submit.preventDefault(); onSave(toEventPayload(form)); }}>
          <label>Event title<input required maxLength={200} value={form.title} onChange={(change) => setField('title', change.target.value)} placeholder="e.g. Final SQL Assessment" /></label>
          <label>Description<textarea maxLength={4000} value={form.description} onChange={(change) => setField('description', change.target.value)} placeholder="Add preparation notes or event details" /></label>
          <div className="calendar-form-columns">
            <label>Category<select value={form.category} onChange={(change) => setField('category', change.target.value)}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
            <label>Priority<select value={form.priority} onChange={(change) => setField('priority', change.target.value)}>{PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}</select></label>
          </div>
          <div className="calendar-form-columns">
            <label>Date<input type="date" required value={form.date} onChange={(change) => setField('date', change.target.value)} /></label>
            <label>Start time<input type="time" required value={form.startTime} onChange={(change) => setField('startTime', change.target.value)} /></label>
            <label>End date<input type="date" required value={form.endDate} onChange={(change) => setField('endDate', change.target.value)} /></label>
            <label>End time<input type="time" required value={form.endTime} onChange={(change) => setField('endTime', change.target.value)} /></label>
          </div>
          <label className="calendar-important-toggle"><input type="checkbox" checked={form.isImportant} onChange={(change) => setField('isImportant', change.target.checked)} /><span><strong>Mark as an important day</strong><small>Show it in the calendar and upcoming important dates.</small></span><Star size={17} /></label>
          <fieldset className="calendar-reminder-options">
            <legend>Reminders</legend>
            <div className="calendar-reminder-grid">{REMINDER_OPTIONS.map(([value, label]) => (
              <label key={value}><input type="checkbox" checked={form.reminderTypes.includes(value)} onChange={() => toggleReminder(value)} />{label}</label>
            ))}</div>
            {form.reminderTypes.includes('custom') && <label>Custom reminder time<input type="datetime-local" value={form.customReminder} onChange={(change) => setField('customReminder', change.target.value)} required /></label>}
            <label className="calendar-email-toggle"><input type="checkbox" checked={form.emailEnabled} disabled={!settings?.smtp_delivery_ready || !settings?.email_reminders_enabled || !settings?.email_notifications_enabled} onChange={(change) => setField('emailEnabled', change.target.checked)} /><span>Email reminder{settings?.registered_email ? ` to ${settings.registered_email}` : ''}</span></label>
            {settings && !settings.smtp_delivery_ready
              ? <small className="calendar-muted">Email delivery is not configured on the server. Add SMTP settings to the project .env and restart the API.</small>
              : settings && (!settings.email_reminders_enabled || !settings.email_notifications_enabled) && <small className="calendar-muted">Enable account email reminders and registered-email notifications to send email.</small>}
          </fieldset>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="calendar-modal-actions">
            <button type="button" className="secondary-btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-btn" disabled={saving}>{saving ? 'Saving…' : event ? 'Save changes' : 'Create event'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function CalendarEventCard({ event, onEdit, onCancel, onDelete, compact = false }) {
  return (
    <article className={`calendar-event-card ${categoryClass(event.category)} ${event.status === 'cancelled' ? 'cancelled' : ''}`}>
      <div className="calendar-event-card-title">
        <span className="calendar-event-color" />
        <div><strong>{event.title}</strong><small>{event.category}{event.is_important ? ' · Important' : ''}{event.status === 'cancelled' ? ' · Cancelled' : ''}</small></div>
        {!compact && <span className={`calendar-priority ${event.priority}`}>{event.priority}</span>}
      </div>
      <p><Clock3 size={14} />{dateTimeLabel(event.start_datetime, event.timezone)} – {dateTimeLabel(event.end_datetime, event.timezone)}</p>
      {event.description && <small className="calendar-event-description">{event.description}</small>}
      {event.reminders?.length > 0 && <div className="calendar-event-reminders">{event.reminders.map((reminder) => (
        <span key={reminder.id}>{REMINDER_OPTIONS.find(([value]) => value === reminder.reminder_type)?.[1] || 'Custom reminder'} · {reminder.notification_status.replaceAll('_', ' ')}</span>
      ))}</div>}
      {!compact && <div className="calendar-event-actions">
        <button type="button" onClick={() => onEdit(event)}>Edit</button>
        {event.status !== 'cancelled' && <button type="button" onClick={() => onCancel(event)}>Cancel event</button>}
        <button type="button" className="calendar-delete-action" onClick={() => onDelete(event)}>Delete</button>
      </div>}
    </article>
  );
}

export default function CalendarPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const todayKey = localDateKey(new Date());
  const [selectedDate, setSelectedDate] = useState(() => {
    const requested = searchParams.get('date');
    return requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : todayKey;
  });
  const [selectedDayOpen, setSelectedDayOpen] = useState(() => Boolean(searchParams.get('date')));
  const [view, setView] = useState('month');
  const [events, setEvents] = useState([]);
  const [activities, setActivities] = useState([]);
  const [deliveryHistory, setDeliveryHistory] = useState([]);
  const [upcoming, setUpcoming] = useState({ events: [], important: [] });
  const [settings, setSettings] = useState(null);
  const [modalEvent, setModalEvent] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [error, setError] = useState('');
  const [modalError, setModalError] = useState('');
  const [notice, setNotice] = useState('');
  const selected = dateFromKey(selectedDate);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const visibleDates = useMemo(() => {
    if (view === 'day') return [selected];
    if (view === 'week') return dateList(mondayStart(selected), 7);
    return dateList(mondayStart(new Date(selected.getFullYear(), selected.getMonth(), 1)), 42);
  }, [selectedDate, view]);
  const visibleStart = localDateKey(visibleDates[0]);
  const visibleEnd = localDateKey(visibleDates[visibleDates.length - 1]);

  useEffect(() => {
    setSearchParams({ date: selectedDate }, { replace: true });
  }, [selectedDate, setSearchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      calendarRequest(`/api/calendar/events?start=${visibleStart}&end=${visibleEnd}`),
      calendarRequest(`/api/calendar/activities?start=${visibleStart}&end=${visibleEnd}`),
      calendarRequest(`/api/calendar/upcoming?timezone_name=${encodeURIComponent(timezone)}`),
      calendarRequest('/api/calendar/settings'),
      calendarRequest('/api/calendar/notifications?limit=20'),
    ]).then(([nextEvents, nextActivities, nextUpcoming, nextSettings, nextDeliveries]) => {
      if (!active) return;
      setEvents(nextEvents);
      setActivities(nextActivities);
      setUpcoming(nextUpcoming);
      setSettings(nextSettings);
      setDeliveryHistory(nextDeliveries);
    }).catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [visibleStart, visibleEnd, timezone]);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    events.forEach((event) => {
      if (!map.has(event.local_date)) map.set(event.local_date, []);
      map.get(event.local_date).push(event);
    });
    activities.forEach((activity) => {
      const current = map.get(activity.activity_date) || [];
      map.set(activity.activity_date, [...current, { ...activity, isActivity: true }]);
    });
    return map;
  }, [events, activities]);
  const selectedEvents = events.filter((event) => event.local_date === selectedDate);
  const selectedActivities = activities.filter((activity) => activity.activity_date === selectedDate);

  const navigateDates = (direction) => {
    let next;
    if (view === 'month') next = new Date(selected.getFullYear(), selected.getMonth() + direction, 1);
    else next = addDays(selected, direction * (view === 'week' ? 7 : 1));
    setSelectedDate(localDateKey(next));
  };

  const openNewEvent = () => {
    setModalError('');
    setModalEvent(null);
    setModalOpen(true);
  };

  const openEditEvent = async (event) => {
    setModalError('');
    try {
      const details = await calendarRequest(`/api/calendar/events/${event.id}`);
      setModalEvent(details);
      setModalOpen(true);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const saveEvent = async (payload) => {
    setSaving(true);
    setModalError('');
    try {
      if (modalEvent) await calendarRequest(`/api/calendar/events/${modalEvent.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      else await calendarRequest('/api/calendar/events', { method: 'POST', body: JSON.stringify(payload) });
      setNotice(modalEvent ? 'Event updated.' : 'Event created.');
      setModalOpen(false);
      setModalEvent(null);
      try {
        await refreshCalendar();
      } catch (refreshError) {
        setError(`Event saved, but the calendar could not refresh: ${refreshError.message}`);
      }
    } catch (requestError) {
      setModalError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  async function refreshCalendar() {
    const [nextEvents, nextActivities, nextUpcoming, nextDeliveries] = await Promise.all([
      calendarRequest(`/api/calendar/events?start=${visibleStart}&end=${visibleEnd}`),
      calendarRequest(`/api/calendar/activities?start=${visibleStart}&end=${visibleEnd}`),
      calendarRequest(`/api/calendar/upcoming?timezone_name=${encodeURIComponent(timezone)}`),
      calendarRequest('/api/calendar/notifications?limit=20'),
    ]);
    setEvents(nextEvents);
    setActivities(nextActivities);
    setUpcoming(nextUpcoming);
    setDeliveryHistory(nextDeliveries);
  }

  const cancelEvent = async (event) => {
    if (!window.confirm(`Cancel "${event.title}" and its pending reminders?`)) return;
    try {
      const details = await calendarRequest(`/api/calendar/events/${event.id}`);
      await calendarRequest(`/api/calendar/events/${event.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...details, status: 'cancelled', reminders: [] }),
      });
      setNotice('Event cancelled. Pending reminders were stopped.');
      try {
        await refreshCalendar();
      } catch (refreshError) {
        setError(`Event cancelled, but the calendar could not refresh: ${refreshError.message}`);
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteEvent = async (event) => {
    if (!window.confirm(`Permanently delete "${event.title}"?`)) return;
    try {
      await calendarRequest(`/api/calendar/events/${event.id}`, { method: 'DELETE' });
      setNotice('Event deleted.');
      try {
        await refreshCalendar();
      } catch (refreshError) {
        setError(`Event deleted, but the calendar could not refresh: ${refreshError.message}`);
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const updateEmailSetting = async (enabled) => {
    setSettingsSaving(true);
    setError('');
    try {
      const next = await calendarRequest('/api/calendar/settings', {
        method: 'PUT',
        body: JSON.stringify({ email_reminders_enabled: enabled }),
      });
      setSettings(next);
      setNotice(enabled ? 'Email reminders enabled.' : 'Email reminders disabled.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSettingsSaving(false);
    }
  };

  const groupedUpcoming = useMemo(() => {
    const today = new Date();
    const todayLocal = localDateKey(today);
    const tomorrowLocal = localDateKey(addDays(today, 1));
    const scheduled = upcoming.events.filter((event) => event.status === 'scheduled');
    return {
      today: scheduled.filter((event) => event.local_date === todayLocal),
      tomorrow: scheduled.filter((event) => event.local_date === tomorrowLocal),
      threeDays: scheduled.filter((event) => event.local_date >= todayLocal && event.local_date <= localDateKey(addDays(today, 3))),
      sevenDays: scheduled,
      important: upcoming.important,
    };
  }, [upcoming]);

  const activeMonth = view === 'month' ? new Date(selected.getFullYear(), selected.getMonth(), 1) : selected;

  return (
    <div className="calendar-page">
      <div className="calendar-page-heading">
        <div><p className="eyebrow">YOUR PREPARATION SCHEDULE</p><h1>Smart Calendar</h1><p>Plan events, keep important dates visible, and revisit recorded practice results.</p></div>
        <button type="button" className="primary-btn" onClick={openNewEvent}><Plus size={17} /> Add event</button>
      </div>
      {error && <p className="form-error calendar-page-message" role="alert">{error}</p>}
      {notice && <p className="calendar-success-message" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss message"><X size={14} /></button></p>}
      <div className="calendar-layout">
        <section className="calendar-main-panel">
          <div className="smart-calendar-toolbar">
            <div className="calendar-month-navigation">
              <button type="button" aria-label="Previous period" onClick={() => navigateDates(-1)}><ChevronLeft size={18} /></button>
              <h2>{monthLabel(activeMonth)}</h2>
              <button type="button" aria-label="Next period" onClick={() => navigateDates(1)}><ChevronRight size={18} /></button>
              <input aria-label="Navigate to month and year" type="month" value={`${activeMonth.getFullYear()}-${String(activeMonth.getMonth() + 1).padStart(2, '0')}`} onChange={(change) => change.target.value && setSelectedDate(`${change.target.value}-01`)} />
            </div>
            <div className="calendar-view-switch" role="group" aria-label="Calendar view">
              {['month', 'week', 'day'].map((item) => <button key={item} type="button" className={view === item ? 'active' : ''} onClick={() => setView(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}
              <button type="button" onClick={() => setSelectedDate(todayKey)}>Today</button>
            </div>
          </div>
          <div className="calendar-legend" aria-label="Event color legend">
            <span className="legend-exam">Exams and deadlines</span><span className="legend-interview">Interviews and drives</span>
            <span className="legend-mock">Mock tests</span><span className="legend-practice">Practice</span><span className="legend-reminder">Important reminders</span>
          </div>
          {view !== 'day' && <div className="smart-calendar-weekdays">{WEEKDAYS.map((day) => <span key={day}>{day}</span>)}</div>}
          <div className={`smart-calendar-grid ${view}`} role="grid" aria-label={`${view} calendar`}>
            {visibleDates.map((day) => {
              const key = localDateKey(day);
              const dayItems = eventsByDate.get(key) || [];
              const inMonth = day.getMonth() === selected.getMonth();
              return (
                <button
                  type="button"
                  role="gridcell"
                  aria-label={`${day.toLocaleDateString(undefined, { dateStyle: 'full' })}${dayItems.length ? `, ${dayItems.length} scheduled items` : ''}`}
                  aria-pressed={selectedDate === key}
                  key={key}
                  className={`smart-calendar-day ${selectedDate === key ? 'selected' : ''} ${todayKey === key ? 'today' : ''} ${inMonth || view !== 'month' ? '' : 'outside-month'}`}
                  onClick={() => { setSelectedDate(key); setSelectedDayOpen(true); }}
                >
                  <span className="smart-calendar-day-number">{day.getDate()}</span>
                  {dayItems.length > 0 && <span className="smart-calendar-dots" aria-hidden="true">{dayItems.slice(0, 4).map((item, index) => (
                    <i key={`${item.id}-${index}`} className={item.isActivity ? 'activity-dot' : categoryClass(item.category)} />
                  ))}</span>}
                  {view !== 'month' && <span className="smart-calendar-day-preview">{dayItems.slice(0, 2).map((item) => item.isActivity ? item.title : item.title).join(', ') || 'No events'}</span>}
                </button>
              );
            })}
          </div>
        </section>
        <aside className="calendar-side-panel">
          <details className="calendar-settings-card">
            <summary><div><p className="eyebrow">NOTIFICATIONS</p><h2>Reminder settings</h2></div></summary>
            <label className="calendar-settings-toggle"><span><strong>Email reminders</strong><small>{settings?.registered_email || 'Uses your registered email'}</small></span><input type="checkbox" checked={Boolean(settings?.email_reminders_enabled)} disabled={settingsSaving || !settings?.email_notifications_enabled || !settings?.smtp_delivery_ready} onChange={(change) => updateEmailSetting(change.target.checked)} /></label>
            {settings && !settings.email_notifications_enabled && <p className="calendar-muted">Email notifications are disabled for the registered address. In-app reminders remain available.</p>}
            {settings && !settings.smtp_delivery_ready && <div className="calendar-email-warning" role="status">
              <strong>Email reminders need setup</strong>
              <p>Replace the example SMTP values in the project-root .env with your provider's real settings, then restart the API.</p>
              <Link to="/settings?section=email">View email setup</Link>
            </div>}
            <p className="calendar-muted">Scheduled reminders are sent by the API worker, even when this page is closed.</p>
          </details>
          <details className="calendar-upcoming-card">
            <summary className="calendar-side-heading"><div><p className="eyebrow">LOOKING AHEAD</p><h2>Upcoming</h2></div><CalendarDays size={18} /></summary>
            {[
              ['Today', groupedUpcoming.today],
              ['Tomorrow', groupedUpcoming.tomorrow],
              ['Next 3 days', groupedUpcoming.threeDays],
              ['Next 7 days', groupedUpcoming.sevenDays],
              ['Important dates', groupedUpcoming.important],
            ].map(([label, items]) => <div className="calendar-upcoming-group" key={label}>
              <h3>{label}<span>{items.length}</span></h3>
              {items.length ? items.slice(0, label === 'Important dates' ? 5 : 4).map((event) => (
                <button type="button" key={`${label}-${event.id}`} className="calendar-upcoming-item" onClick={() => { setSelectedDate(event.local_date); setSelectedDayOpen(true); }}>
                  <i className={categoryClass(event.category)} /><span><strong>{event.title}</strong><small>{dateTimeLabel(event.start_datetime, event.timezone)}</small></span>
                </button>
              )) : <p className="calendar-upcoming-empty">Nothing scheduled.</p>}
            </div>)}
          </details>
          <details className="calendar-delivery-card">
            <summary className="calendar-side-heading"><div><p className="eyebrow">DELIVERY STATUS</p><h2>Reminder history</h2></div><RefreshCw size={17} /></summary>
            {deliveryHistory.length ? deliveryHistory.slice(0, 8).map((item) => (
              <article className="calendar-delivery-row" key={item.id}>
                <span className={`delivery-status ${item.status}`}>{item.status === 'retrying' ? 'Retrying' : item.status}</span>
                <div><strong>{item.title}</strong><small>{item.notification_type.replaceAll('_', ' ')} · {new Date(item.sent_at || item.created_at).toLocaleString()}</small></div>
              </article>
            )) : <p className="calendar-upcoming-empty">No reminder deliveries recorded yet.</p>}
          </details>
        </aside>
      </div>
      {selectedDayOpen && <div className="calendar-modal-scrim calendar-day-modal-scrim" role="presentation" onMouseDown={(click) => click.target === click.currentTarget && setSelectedDayOpen(false)}>
        <section className="calendar-day-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-day-title">
          <div className="calendar-modal-heading">
            <div><p className="eyebrow">DAILY ACTIVITY</p><h2 id="calendar-day-title">{selected.toLocaleDateString(undefined, { dateStyle: 'full' })}</h2><p>Events, practice, and preparation recorded for this day.</p></div>
            <div className="calendar-day-modal-actions">
              <button type="button" className="secondary-btn" onClick={openNewEvent}><Plus size={15} /> Add event</button>
              <button className="icon-btn" type="button" onClick={() => setSelectedDayOpen(false)} aria-label="Close day details"><X size={19} /></button>
            </div>
          </div>
          <div className="calendar-selection-panel">
            {loading ? <p className="empty-copy">Loading events and activity…</p> : (
              <>
                <section className="calendar-day-events">
                  <h3>Scheduled events</h3>
                  {selectedEvents.map((event) => <CalendarEventCard key={`event-${event.id}`} event={event} onEdit={openEditEvent} onCancel={cancelEvent} onDelete={deleteEvent} />)}
                  {!selectedEvents.length && <p className="calendar-empty-state">No events scheduled for this date.</p>}
                </section>
                <section className="calendar-activity-history">
                  <h3>What you practised</h3>
                  {selectedActivities.length ? selectedActivities.map((activity) => (
                    <article className="calendar-activity-card" key={activity.id}>
                      <div><span className="calendar-activity-icon"><RefreshCw size={15} /></span><div><strong>{activity.title}</strong><small>{activity.activity_type.replaceAll('_', ' ')} · {dateTimeLabel(activity.completed_at, activity.timezone)}</small></div></div>
                      <span className="calendar-activity-result">{activity.score == null ? 'Completed' : `${activity.score}%`}</span>
                      <p>{activity.questions_attempted} question{activity.questions_attempted === 1 ? '' : 's'}{activity.duration_seconds ? ` · ${Math.round(activity.duration_seconds / 60)} min` : ''}</p>
                      <div className="calendar-activity-actions"><Link to={`/calendar/activities/${activity.id}`}>Open detailed result</Link>{PRACTICE_PATHS[activity.activity_type] && <Link to={PRACTICE_PATHS[activity.activity_type]}>Practice again</Link>}</div>
                    </article>
                  )) : <p className="calendar-empty-state">No activities recorded on this date.</p>}
                </section>
              </>
            )}
          </div>
        </section>
      </div>}
      {modalOpen && <CalendarEventModal event={modalEvent} selectedDate={selectedDate} settings={settings} onClose={() => { setModalOpen(false); setModalEvent(null); }} onSave={saveEvent} saving={saving} error={modalError} />}
    </div>
  );
}

export function DashboardCalendarWidget() {
  const navigate = useNavigate();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [events, setEvents] = useState([]);
  const [loadError, setLoadError] = useState('');
  const todayKey = localDateKey(new Date());
  const dates = useMemo(() => dateList(mondayStart(month), 42), [month]);
  const start = localDateKey(dates[0]);
  const end = localDateKey(dates[dates.length - 1]);

  useEffect(() => {
    let active = true;
    calendarRequest(`/api/calendar/events?start=${start}&end=${end}`)
      .then((items) => { if (active) { setEvents(items); setLoadError(''); } })
      .catch((requestError) => { if (active) setLoadError(requestError.message); });
    return () => { active = false; };
  }, [start, end]);

  const daysWithEvents = new Set(events.filter((event) => event.status === 'scheduled').map((event) => event.local_date));
  return (
    <div className="calendar-card dashboard-calendar-card">
      <div className="calendar-heading"><button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button><strong>{monthLabel(month)}</strong><button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button></div>
      <div className="weekdays">{WEEKDAYS.map((day) => <span key={day}>{day.toUpperCase()}</span>)}</div>
      <div className="calendar-grid dashboard-calendar-grid">{dates.map((day) => {
        const key = localDateKey(day);
        return <button type="button" key={key} className={`${key === todayKey ? 'today' : ''} ${daysWithEvents.has(key) ? 'has-events' : ''} ${day.getMonth() !== month.getMonth() ? 'outside-month' : ''}`} onClick={() => navigate(`/calendar?date=${key}`)} aria-label={`Open ${day.toLocaleDateString(undefined, { dateStyle: 'full' })}${daysWithEvents.has(key) ? ', has events' : ''}`}>{day.getDate()}</button>;
      })}</div>
      {loadError && <p className="dashboard-calendar-error" role="status">Event markers unavailable: {loadError}</p>}
      <button type="button" className="dashboard-calendar-open" onClick={() => navigate('/calendar')}>Open full calendar <ChevronRight size={14} /></button>
    </div>
  );
}

export function CalendarActivityDetailPage() {
  const { activityId } = useParams();
  const navigate = useNavigate();
  const [activity, setActivity] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    calendarRequest(`/api/calendar/activities/${activityId}`)
      .then((record) => { if (active) setActivity(record); })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [activityId]);
  if (error) return <div className="calendar-page"><p className="form-error">{error}</p><button className="secondary-btn" onClick={() => navigate('/calendar')}>Back to calendar</button></div>;
  if (!activity) return <div className="calendar-page"><p className="empty-copy">Loading activity result…</p></div>;
  return (
    <div className="calendar-page calendar-result-page">
      <button type="button" className="secondary-btn" onClick={() => navigate(`/calendar?date=${activity.activity_date}`)}><ArrowLeft size={15} /> Back to calendar</button>
      <div className="calendar-page-heading"><div><p className="eyebrow">{activity.activity_type.replaceAll('_', ' ').toUpperCase()} RESULT</p><h1>{activity.title}</h1><p>{dateTimeLabel(activity.completed_at, activity.timezone)}</p></div><span className="calendar-result-score">{activity.score == null ? 'Completed' : `${activity.score}%`}</span></div>
      <section className="card calendar-result-summary">
        <div><strong>{activity.questions_attempted}</strong><span>Questions attempted</span></div>
        {activity.correct_count != null && <div><strong>{activity.correct_count}</strong><span>Correct answers</span></div>}
        <div><strong>{activity.duration_seconds ? `${Math.round(activity.duration_seconds / 60)} min` : '—'}</strong><span>Duration</span></div>
      </section>
      <section className="card calendar-result-details"><h2>Recorded result details</h2>{Object.keys(activity.details || {}).length
        ? <pre>{JSON.stringify(activity.details, null, 2)}</pre>
        : <p className="calendar-empty-state">This activity has no additional result details.</p>}</section>
      {PRACTICE_PATHS[activity.activity_type] && <Link className="primary-btn" to={PRACTICE_PATHS[activity.activity_type]}>Practice again</Link>}
    </div>
  );
}
