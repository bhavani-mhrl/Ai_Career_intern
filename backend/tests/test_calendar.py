from contextlib import closing
import io
import os
import tempfile
import unittest
import urllib.error
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

from app import main


class CalendarApiTests(unittest.TestCase):
    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.original_database_path = main.DATABASE_PATH
        main.DATABASE_PATH = Path(self.temporary_directory.name) / "calendar-test.db"
        main.init_database()
        now = datetime.now(timezone.utc)
        with closing(main.calendar_connection()) as connection, connection:
            for user_id, token, email in (
                ("calendar-user-a", "calendar-token-a", "student-a@example.test"),
                ("calendar-user-b", "calendar-token-b", "student-b@example.test"),
            ):
                connection.execute(
                    "INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (user_id, user_id, email, "test-hash", now.isoformat(), now.isoformat()),
                )
                connection.execute(
                    "INSERT INTO user_emails (user_id, email, notifications_enabled, registered_at) VALUES (?, ?, 1, ?)",
                    (user_id, email, now.isoformat()),
                )
                connection.execute(
                    "INSERT INTO auth_sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
                    (token, user_id, now.isoformat(), (now + timedelta(days=1)).isoformat()),
                )
                connection.execute(
                    "INSERT INTO notification_preferences (user_id, email_enabled, in_app_enabled) VALUES (?, 1, 1)",
                    (user_id,),
                )

    def tearDown(self):
        main.DATABASE_PATH = self.original_database_path
        self.temporary_directory.cleanup()

    def event_payload(self, **overrides):
        start = (datetime.now(timezone.utc) + timedelta(days=10)).replace(second=0, microsecond=0)
        values = {
            "title": "Final SQL Assessment",
            "description": "Review joins and indexes.",
            "category": "Exam",
            "start_datetime": start.strftime("%Y-%m-%dT%H:%M"),
            "end_datetime": (start + timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M"),
            "timezone": "UTC",
            "is_important": True,
            "priority": "high",
            "reminders": [],
        }
        values.update(overrides)
        return main.CalendarEventInput(**values), start

    def test_calendar_events_are_owned_and_reminders_are_persisted(self):
        reminder = main.CalendarReminderInput(reminder_type="3_days_before", email_enabled=True)
        payload, start = self.event_payload(reminders=[reminder])
        event = main.create_calendar_event(payload, "Bearer calendar-token-a")
        self.assertEqual(event["title"], "Final SQL Assessment")
        self.assertEqual(len(event["reminders"]), 1)
        reminder_at = datetime.fromisoformat(event["reminders"][0]["reminder_datetime"])
        self.assertEqual(reminder_at, start - timedelta(days=3))

        self.assertEqual(len(main.get_calendar_events(authorization="Bearer calendar-token-a")), 1)
        self.assertEqual(main.get_calendar_events(authorization="Bearer calendar-token-b"), [])
        with self.assertRaises(HTTPException) as error:
            main.update_calendar_event(event["id"], payload, "Bearer calendar-token-b")
        self.assertEqual(error.exception.status_code, 404)
        with self.assertRaises(HTTPException) as error:
            main.delete_calendar_event(event["id"], "Bearer calendar-token-b")
        self.assertEqual(error.exception.status_code, 404)

    def test_rescheduling_does_not_duplicate_a_reminder(self):
        payload, _ = self.event_payload(
            reminders=[main.CalendarReminderInput(reminder_type="1_day_before", in_app_enabled=True)]
        )
        event = main.create_calendar_event(payload, "Bearer calendar-token-a")
        main.update_calendar_event(event["id"], payload, "Bearer calendar-token-a")
        with closing(main.calendar_connection()) as connection, connection:
            active_count = connection.execute(
                "SELECT COUNT(*) FROM calendar_reminders WHERE event_id = ? AND notification_status = 'scheduled'",
                (event["id"],),
            ).fetchone()[0]
        self.assertEqual(active_count, 1)

    def test_event_update_cancel_and_delete_lifecycle(self):
        payload, start = self.event_payload(
            reminders=[main.CalendarReminderInput(reminder_type="1_day_before", in_app_enabled=True)]
        )
        event = main.create_calendar_event(payload, "Bearer calendar-token-a")
        rescheduled_start = start + timedelta(days=2)
        updated_payload = main.CalendarEventInput(
            **{
                **payload.model_dump(),
                "title": "Rescheduled SQL Assessment",
                "start_datetime": rescheduled_start.strftime("%Y-%m-%dT%H:%M"),
                "end_datetime": (rescheduled_start + timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M"),
            }
        )
        updated = main.update_calendar_event(event["id"], updated_payload, "Bearer calendar-token-a")
        self.assertEqual(updated["title"], "Rescheduled SQL Assessment")
        self.assertEqual(updated["local_date"], rescheduled_start.date().isoformat())

        cancelled_payload = main.CalendarEventInput(
            **{**updated_payload.model_dump(), "status": "cancelled", "reminders": []}
        )
        cancelled = main.update_calendar_event(event["id"], cancelled_payload, "Bearer calendar-token-a")
        self.assertEqual(cancelled["status"], "cancelled")
        self.assertTrue(all(item["notification_status"] == "cancelled" for item in cancelled["reminders"]))
        self.assertTrue(main.delete_calendar_event(event["id"], "Bearer calendar-token-a")["deleted"])
        with self.assertRaises(HTTPException) as error:
            main.get_calendar_event(event["id"], "Bearer calendar-token-a")
        self.assertEqual(error.exception.status_code, 404)

    def test_activity_is_idempotent_and_private(self):
        payload = main.CalendarActivityInput(
            activity_type="mock_test",
            title="Aptitude mock test",
            timezone="UTC",
            score=80,
            questions_attempted=10,
            correct_count=8,
            result_reference="assessment-session-123",
            details={"answers": [{"question": "Q1", "submitted": "A", "correct": "A"}]},
        )
        first = main.create_calendar_activity(payload, "Bearer calendar-token-a")
        second = main.create_calendar_activity(payload, "Bearer calendar-token-a")
        self.assertEqual(first["id"], second["id"])
        self.assertEqual(len(main.get_calendar_activities(authorization="Bearer calendar-token-a")), 1)
        self.assertEqual(main.get_calendar_activities(authorization="Bearer calendar-token-b"), [])
        with self.assertRaises(HTTPException) as error:
            main.get_calendar_activity(first["id"], "Bearer calendar-token-b")
        self.assertEqual(error.exception.status_code, 404)

    def test_due_email_reminder_is_sent_once_from_registered_address(self):
        due_at = (datetime.now(timezone.utc) - timedelta(minutes=2)).strftime("%Y-%m-%dT%H:%M")
        reminder = main.CalendarReminderInput(
            reminder_type="custom",
            custom_datetime=due_at,
            email_enabled=True,
            in_app_enabled=False,
        )
        payload, _ = self.event_payload(reminders=[reminder])
        event = main.create_calendar_event(payload, "Bearer calendar-token-a")
        with closing(main.calendar_connection()) as connection, connection:
            connection.execute("DELETE FROM user_emails WHERE user_id = 'calendar-user-a'")
        with patch.object(main, "send_email", return_value=True) as send_email:
            self.assertEqual(main.process_due_calendar_reminders(), 1)
            self.assertEqual(main.process_due_calendar_reminders(), 0)
        send_email.assert_called_once()
        self.assertEqual(send_email.call_args.args[0], "student-a@example.test")
        with closing(main.calendar_connection()) as connection:
            status = connection.execute(
                "SELECT notification_status FROM calendar_reminders WHERE event_id = ?",
                (event["id"],),
            ).fetchone()[0]
            history_count = connection.execute(
                "SELECT COUNT(*) FROM calendar_notification_history WHERE event_id = ? AND notification_type = 'email'",
                (event["id"],),
            ).fetchone()[0]
        self.assertEqual(status, "sent")
        self.assertEqual(history_count, 1)

    def test_reminder_history_is_owner_scoped_and_omits_recipient_address(self):
        due_at = (datetime.now(timezone.utc) - timedelta(minutes=2)).strftime("%Y-%m-%dT%H:%M")
        reminder = main.CalendarReminderInput(
            reminder_type="custom",
            custom_datetime=due_at,
            email_enabled=True,
            in_app_enabled=False,
        )
        payload, _ = self.event_payload(reminders=[reminder])
        main.create_calendar_event(payload, "Bearer calendar-token-a")
        with patch.object(main, "send_email", return_value=True):
            main.process_due_calendar_reminders()

        history = main.get_calendar_notifications(authorization="Bearer calendar-token-a")
        email_history = [item for item in history if item["notification_type"] == "email"]
        self.assertEqual(len(email_history), 1)
        self.assertEqual(email_history[0]["title"], "Final SQL Assessment")
        self.assertEqual(email_history[0]["status"], "delivered")
        self.assertTrue(all("recipient_email" not in item for item in history))
        self.assertEqual(main.get_calendar_notifications(authorization="Bearer calendar-token-b"), [])

    def test_temporary_email_failure_retries_without_duplicate_history(self):
        due_at = (datetime.now(timezone.utc) - timedelta(minutes=2)).strftime("%Y-%m-%dT%H:%M")
        reminder = main.CalendarReminderInput(
            reminder_type="custom",
            custom_datetime=due_at,
            email_enabled=True,
            in_app_enabled=False,
        )
        payload, _ = self.event_payload(reminders=[reminder])
        event = main.create_calendar_event(payload, "Bearer calendar-token-a")
        with patch.object(main, "send_email", return_value=False):
            self.assertEqual(main.process_due_calendar_reminders(), 1)
        with closing(main.calendar_connection()) as connection, connection:
            row = connection.execute(
                "SELECT notification_status, attempt_count, next_attempt_at FROM calendar_reminders WHERE event_id = ?",
                (event["id"],),
            ).fetchone()
            connection.execute(
                "UPDATE calendar_reminders SET next_attempt_at = ? WHERE event_id = ?",
                ((datetime.now(timezone.utc) - timedelta(seconds=1)).isoformat(), event["id"]),
            )
        self.assertEqual(row["notification_status"], "scheduled")
        self.assertEqual(row["attempt_count"], 1)

        with patch.object(main, "send_email", return_value=True) as send_email:
            self.assertEqual(main.process_due_calendar_reminders(), 1)
            self.assertEqual(main.process_due_calendar_reminders(), 0)
        send_email.assert_called_once()
        with closing(main.calendar_connection()) as connection:
            history = connection.execute(
                "SELECT status, attempt_count FROM calendar_notification_history WHERE event_id = ? AND notification_type = 'email'",
                (event["id"],),
            ).fetchone()
        self.assertEqual(history["status"], "delivered")
        self.assertEqual(history["attempt_count"], 2)

    def test_calendar_requires_a_valid_signed_in_user(self):
        with self.assertRaises(HTTPException) as error:
            main.get_calendar_events(authorization=None)
        self.assertEqual(error.exception.status_code, 401)

    def test_profile_and_notifications_are_scoped_to_signed_in_account(self):
        profile_a = main.get_student_profile("Bearer calendar-token-a")
        profile_b = main.get_student_profile("Bearer calendar-token-b")
        self.assertEqual(profile_a["user"]["email"], "student-a@example.test")
        self.assertEqual(profile_a["profile"]["full_name"], "calendar-user-a")
        self.assertEqual(profile_b["profile"]["full_name"], "calendar-user-b")

        updated = main.update_student_profile(
            main.ProfileUpdateRequest(full_name="Student A Updated", preferred_name="Student"),
            "Bearer calendar-token-a",
        )
        self.assertEqual(updated["user"]["name"], "Student A Updated")
        self.assertEqual(main.get_student_profile("Bearer calendar-token-b")["profile"]["full_name"], "calendar-user-b")

        main.create_notification(
            {"user_id": "calendar-user-b", "title": "Private", "message": "Owned by A"},
            "Bearer calendar-token-a",
        )
        self.assertEqual(len(main.notifications("Bearer calendar-token-a")), 1)
        self.assertEqual(main.notifications("Bearer calendar-token-b"), [])
        with self.assertRaises(HTTPException) as error:
            main.notifications(None)
        self.assertEqual(error.exception.status_code, 401)

    def test_test_email_uses_registered_email_and_reports_missing_provider_config(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(HTTPException) as error:
                main.send_account_test_email("Bearer calendar-token-a")
        self.assertEqual(error.exception.status_code, 503)

        smtp_environment = {
            "SMTP_HOST": "smtp.example.test",
            "SMTP_PORT": "587",
            "SMTP_USERNAME": "academy@example.test",
            "SMTP_PASSWORD": "test-password",
            "SMTP_FROM": "academy@example.test",
        }
        with closing(main.calendar_connection()) as connection, connection:
            connection.execute("DELETE FROM user_emails WHERE user_id = 'calendar-user-a'")
        with patch.dict(os.environ, smtp_environment, clear=True), patch.object(main, "send_email", return_value=True) as send_email:
            result = main.send_account_test_email("Bearer calendar-token-a")
        self.assertTrue(result["sent"])
        self.assertEqual(result["registered_email"], "s********@example.test")
        send_email.assert_called_once()
        self.assertEqual(send_email.call_args.args[0], "student-a@example.test")

    def test_resend_email_uses_https_api_and_configured_sender(self):
        resend_environment = {
            "EMAIL_PROVIDER": "resend",
            "RESEND_API_KEY": "re_test_api_key",
            "RESEND_FROM": "onboarding@resend.dev",
        }
        with patch.dict(os.environ, resend_environment, clear=True), patch.object(
            main.urllib.request, "urlopen"
        ) as urlopen:
            urlopen.return_value.__enter__.return_value.status = 200
            settings = main.get_calendar_settings("Bearer calendar-token-a")
            self.assertTrue(settings["email_delivery_ready"])
            self.assertTrue(main.send_email("student@example.test", "Test", "<p>Hello</p>"))

        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, "https://api.resend.com/emails")
        self.assertEqual(dict(request.header_items())["Authorization"], "Bearer re_test_api_key")
        self.assertEqual(
            main.json.loads(request.data),
            {
                "from": "onboarding@resend.dev",
                "to": ["student@example.test"],
                "subject": "Test",
                "html": "<p>Hello</p>",
            },
        )

    def test_resend_test_sender_rejection_has_actionable_error(self):
        resend_environment = {
            "EMAIL_PROVIDER": "resend",
            "RESEND_API_KEY": "re_test_api_key",
            "RESEND_FROM": "onboarding@resend.dev",
        }
        provider_error = urllib.error.HTTPError(
            "https://api.resend.com/emails",
            403,
            "Forbidden",
            {},
            io.BytesIO(b'{"message":"testing emails can only be sent to account owner"}'),
        )
        with patch.dict(os.environ, resend_environment, clear=True), patch.object(
            main.urllib.request, "urlopen", side_effect=provider_error
        ):
            with self.assertRaises(main.EmailProviderRejectedError) as error:
                main.send_email("student@example.test", "Test", "<p>Hello</p>")

        self.assertIn("onboarding@resend.dev", str(error.exception))
        self.assertIn("Resend account", str(error.exception))

    def test_gmail_app_password_formatting_spaces_are_removed(self):
        smtp_environment = {
            "EMAIL_PROVIDER": "smtp",
            "SMTP_HOST": "smtp.gmail.com",
            "SMTP_PORT": "587",
            "SMTP_USERNAME": "academy@gmail.com",
            "SMTP_PASSWORD": "abcd efgh ijkl mnop",
            "SMTP_FROM": "academy@gmail.com",
            "SMTP_USE_TLS": "true",
        }
        with patch.dict(os.environ, smtp_environment, clear=True), patch.object(main.smtplib, "SMTP") as smtp:
            main.send_smtp_email("student@example.test", "Test", "<p>Test</p>")

        smtp.return_value.__enter__.return_value.login.assert_called_once_with(
            "academy@gmail.com", "abcdefghijklmnop"
        )

    def test_smtp_provider_sends_through_gmail_without_a_custom_domain(self):
        smtp_environment = {
            "EMAIL_PROVIDER": "smtp",
            "SMTP_HOST": "smtp.gmail.com",
            "SMTP_PORT": "587",
            "SMTP_USERNAME": "academy@gmail.com",
            "SMTP_PASSWORD": "gmail-app-password",
            "SMTP_USE_TLS": "true",
        }
        with patch.dict(os.environ, smtp_environment, clear=True), patch.object(
            main.smtplib, "SMTP"
        ) as smtp:
            self.assertTrue(main.email_delivery_configured())
            self.assertTrue(main.send_email("student@example.test", "Test", "<p>Hello</p>"))

        smtp.assert_called_once_with("smtp.gmail.com", 587, timeout=15)
        smtp.return_value.__enter__.return_value.login.assert_called_once_with(
            "academy@gmail.com", "gmail-app-password"
        )


if __name__ == "__main__":
    unittest.main()
