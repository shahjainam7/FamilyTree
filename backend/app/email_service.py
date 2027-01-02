import json
import logging
import smtplib
import urllib.error
import urllib.request
from email.message import EmailMessage

from app.config import (
    APP_BASE_URL,
    BREVO_API_KEY,
    BREVO_FROM_EMAIL,
    BREVO_FROM_NAME,
    SMTP_FROM_EMAIL,
    SMTP_FROM_NAME,
    SMTP_HOST,
    SMTP_PASSWORD,
    SMTP_PORT,
    SMTP_USERNAME,
    SMTP_USE_TLS,
)

logger = logging.getLogger("familyroots.email")


def is_brevo_configured() -> bool:
    return bool(BREVO_API_KEY and BREVO_FROM_EMAIL)


def is_smtp_configured() -> bool:
    return bool(SMTP_HOST and SMTP_USERNAME and SMTP_PASSWORD and SMTP_FROM_EMAIL)


def _send_via_brevo(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str | None = None,
) -> bool:
    payload: dict[str, object] = {
        "sender": {
            "name": BREVO_FROM_NAME,
            "email": BREVO_FROM_EMAIL,
        },
        "to": [{"email": to_email}],
        "subject": subject,
        "textContent": text_body,
    }
    if html_body:
        payload["htmlContent"] = html_body

    req = urllib.request.Request(
        "https://api.brevo.com/v3/smtp/email",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "api-key": BREVO_API_KEY,
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "FamilyRoots/1.0",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            body = resp.read().decode("utf-8", errors="ignore")
            msg_out = f"[BREVO SENT] To: {to_email} | Status: {resp.status} | {body}"
            print(msg_out, flush=True)
            logger.info(msg_out)
            return 200 <= resp.status < 300
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="ignore")
        msg_out = f"[BREVO FAILED] To: {to_email} | Status: {exc.code} | {err_body}"
        print(msg_out, flush=True)
        logger.error(msg_out)
        return False
    except Exception as exc:
        msg_out = f"[BREVO FAILED] To: {to_email} | Error: {exc}"
        print(msg_out, flush=True)
        logger.error(msg_out)
        return False


def _send_via_smtp(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str | None = None,
) -> bool:
    msg = EmailMessage()
    msg["From"] = f"{SMTP_FROM_NAME} <{SMTP_FROM_EMAIL}>"
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(text_body)
    if html_body:
        msg.add_alternative(html_body, subtype="html")

    # Strip spaces in case the user pasted Google's 16-char App Password with spaces
    password = SMTP_PASSWORD.replace(" ", "")

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as server:
            if SMTP_USE_TLS:
                server.starttls()
            server.login(SMTP_USERNAME, password)
            server.send_message(msg)
        msg_out = f"[SMTP SENT] To: {to_email} | Subject: {subject}"
        print(msg_out, flush=True)
        logger.info(msg_out)
        return True
    except Exception as exc:
        msg_out = f"[SMTP FAILED] To: {to_email} | Error: {exc}"
        print(msg_out, flush=True)
        logger.error(msg_out)
        return False


def send_email(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str | None = None,
) -> bool:
    """
    Send an email using Brevo HTTPS API first (recommended for Render).
    Falls back to Google SMTP if Brevo is not configured or fails.
    Logs to console if neither provider is configured.
    """
    if is_brevo_configured():
        if _send_via_brevo(to_email, subject, text_body, html_body):
            return True
        if is_smtp_configured():
            print("[EMAIL FALLBACK] Brevo failed, trying Google SMTP...", flush=True)
            return _send_via_smtp(to_email, subject, text_body, html_body)
        return False

    if is_smtp_configured():
        return _send_via_smtp(to_email, subject, text_body, html_body)

    msg_out = (
        f"[EMAIL SKIPPED - NO EMAIL PROVIDER CONFIGURED] To: {to_email} | Subject: {subject}"
    )
    print(msg_out, flush=True)
    logger.warning("%s\n%s", msg_out, text_body)
    return False


def send_invitation_email(
    to_email: str,
    family_name: str,
    role: str,
    invited_by: str,
    invitation_id: str,
) -> bool:
    from urllib.parse import quote

    invite_url = (
        f"{APP_BASE_URL}/invitations/accept"
        f"?id={quote(invitation_id)}&email={quote(to_email)}"
    )
    subject = f"{invited_by} invited you to join {family_name} on FamilyRoots"
    text_body = (
        f"Hello,\n\n"
        f"{invited_by} has invited you to collaborate on the \"{family_name}\" "
        f"family tree on FamilyRoots as a {role.capitalize()}.\n\n"
        f"Get started here: {invite_url}\n\n"
        f"— FamilyRoots"
    )
    html_body = f"""
    <div style="font-family: Inter, Arial, sans-serif; background:#F7F5EF; padding:24px; color:#1F2623;">
      <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E3DFD4; border-radius:12px; padding:28px;">
        <h2 style="margin:0 0 12px; color:#233D35; font-family: Georgia, serif;">You're invited to FamilyRoots</h2>
        <p style="font-size:14px; line-height:1.6;">
          <strong>{invited_by}</strong> invited you to join
          <strong>{family_name}</strong> as a <strong>{role.capitalize()}</strong>.
        </p>
        <p style="margin:24px 0;">
          <a href="{invite_url}"
             style="display:inline-block; background:#233D35; color:#F7F5EF; text-decoration:none; padding:10px 20px; border-radius:8px; font-weight:600; font-size:14px;">
            Accept Invitation
          </a>
        </p>
        <p style="font-size:12px; color:#5C6660;">
          Or copy this link into your browser:<br />
          <a href="{invite_url}" style="color:#233D35;">{invite_url}</a>
        </p>
      </div>
    </div>
    """
    return send_email(to_email, subject, text_body, html_body)


def send_role_changed_email(
    to_email: str,
    member_name: str,
    family_name: str,
    old_role: str,
    new_role: str,
    changed_by: str,
) -> bool:
    app_url = f"{APP_BASE_URL}/"
    subject = f"Your role in {family_name} was updated on FamilyRoots"
    text_body = (
        f"Hello {member_name},\n\n"
        f"{changed_by} updated your role in \"{family_name}\" on FamilyRoots "
        f"from {old_role.capitalize()} to {new_role.capitalize()}.\n\n"
        f"Open FamilyRoots: {app_url}\n\n"
        f"— FamilyRoots"
    )
    html_body = f"""
    <div style="font-family: Inter, Arial, sans-serif; background:#F7F5EF; padding:24px; color:#1F2623;">
      <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E3DFD4; border-radius:12px; padding:28px;">
        <h2 style="margin:0 0 12px; color:#233D35; font-family: Georgia, serif;">Role Updated</h2>
        <p style="font-size:14px; line-height:1.6;">
          Hello <strong>{member_name}</strong>,<br /><br />
          <strong>{changed_by}</strong> updated your permission role in
          <strong>{family_name}</strong> from
          <strong>{old_role.capitalize()}</strong> to
          <strong>{new_role.capitalize()}</strong>.
        </p>
        <p style="margin:24px 0;">
          <a href="{app_url}"
             style="display:inline-block; background:#233D35; color:#F7F5EF; text-decoration:none; padding:10px 20px; border-radius:8px; font-weight:600; font-size:14px;">
            Open FamilyRoots
          </a>
        </p>
      </div>
    </div>
    """
    return send_email(to_email, subject, text_body, html_body)


def send_password_reset_email(to_email: str) -> bool:
    reset_url = f"{APP_BASE_URL}/login"
    subject = "Reset your FamilyRoots password"
    text_body = (
        f"Hello,\n\n"
        f"We received a request to reset the password for your FamilyRoots account ({to_email}).\n\n"
        f"Sign in page: {reset_url}\n\n"
        f"If you didn't request this, you can safely ignore this email.\n\n"
        f"— FamilyRoots"
    )
    html_body = f"""
    <div style="font-family: Inter, Arial, sans-serif; background:#F7F5EF; padding:24px; color:#1F2623;">
      <div style="max-width:520px; margin:0 auto; background:#FFFFFF; border:1px solid #E3DFD4; border-radius:12px; padding:28px;">
        <h2 style="margin:0 0 12px; color:#233D35; font-family: Georgia, serif;">Password Reset Request</h2>
        <p style="font-size:14px; line-height:1.6;">
          We received a request to reset the password for <strong>{to_email}</strong>.
        </p>
        <p style="margin:24px 0;">
          <a href="{reset_url}"
             style="display:inline-block; background:#233D35; color:#F7F5EF; text-decoration:none; padding:10px 20px; border-radius:8px; font-weight:600; font-size:14px;">
            Open FamilyRoots
          </a>
        </p>
        <p style="font-size:12px; color:#5C6660;">
          If you didn't request this, you can safely ignore this email.
        </p>
      </div>
    </div>
    """
    return send_email(to_email, subject, text_body, html_body)
