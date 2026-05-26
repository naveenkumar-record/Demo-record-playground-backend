type InvitationTemplateInput = {
  inviterEmail: string;
  orgName: string;
  role: string;
  loginUrl: string;
};

export const invitationTemplate = ({
  inviterEmail,
  orgName,
  role,
  loginUrl,
}: InvitationTemplateInput): string => {
  const roleLabel =
    role === "superadmin" ? "Super Admin" : role.charAt(0).toUpperCase() + role.slice(1);

  return `
<div style="
    background:#f5f5f5;
    padding:40px 0;
    font-family: Arial, sans-serif;
  ">
    <div style="
      max-width:520px;
      margin:0 auto;
      background:#ffffff;
      padding:32px 28px;
      border-radius:6px;
    ">

      <!-- Logo -->
      <div style=" margin-bottom:24px;">
        <img 
          src="https://storage.googleapis.com/record-logo/Record%20Logo.png"
          alt="Record"
          style="height:28px;"
        />
      </div>

      <!-- Title -->
      <p style="
        font-size:18px;
        color:#333;
        margin-bottom:12px;
        font-weight:600;
      ">
        You've been invited to join ${orgName}
      </p>

      <!-- Message -->
      <p style="
        color:#666;
        font-size:14px;
        margin-top:0;
        margin-bottom:24px;
        line-height:1.6;
      ">
${inviterEmail} from ${orgName} has invited you to join as a ${roleLabel}.      </p>

      <!-- Button -->
      <div style=" margin-bottom:24px;">
        <a
          href="${loginUrl}"
          style="
            display:inline-block;
            padding:12px 28px;
            background-color:#ff5723;
            color:#ffffff;
            text-decoration:none;
            border-radius:8px;
            font-size:14px;
            font-weight:500;
          "
        >
          Accept Invitation
        </a>
      </div>

      <!-- Info -->
      <p style="
        font-size:13px;
        color:#666;
        margin-bottom:24px;
      ">
        If you did not expect this invitation, you can safely ignore this email.
      </p>

      <!-- Regards -->
      <p style="
        font-size:13px;
        color:#555;
        margin-bottom:4px;
      ">
        Regards,<br/>
        Team Record
      </p>

      <a 
        href="https://www.getrecord.in"
        style="
          color:#2b6cb0;
          font-size:13px;
          text-decoration:none;
        "
      >
        www.getrecord.in
      </a>

      <!-- Footer -->
      <div style="
        margin-top:28px;
        background:#f7f7f7;
        padding:16px;
        font-size:11px;
        color:#888;
        border-radius:4px;
      ">
        This is a mandatory "system notification" that you cannot unsubscribe from.
        These email alerts are essential to ensure the integrity, privacy, and
        security of Record users. By default, Record will send you emails related
        to system, privacy, and security matters.
      </div>

    </div>
  </div>
  `;
};

export const verificationTemplate = (code: string, name: string = "User"): string => {
  return `
   <!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Record – Verification Code</title>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet"/>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'DM Sans',Arial,sans-serif;">

  <div style="background:#f5f5f5;padding:40px 0;">
    <div style="
      max-width:520px;
      margin:0 auto;
      background:#ffffff;
      padding:32px 28px;
      border-radius:6px;
    ">

      <!-- Logo -->
      <div style="margin-bottom:24px;">
        <img
          src="https://storage.googleapis.com/record-logo/Record%20Logo.png"
          alt="Record"
          style="height:28px;"
        />
      </div>

      <!-- Greeting -->
      <p style="font-size:16px;color:#333;margin-bottom:6px;margin-top:0;">
        Hi there,
      </p>

      <!-- Subtitle -->
      <p style="color:#666;font-size:14px;margin-top:0;margin-bottom:24px;">
        Enter this verification code to confirm your email address
      </p>

      <!-- OTP Code Box — no spaces between digits -->
      <div style="
        display:inline-block;
        background:#f3f3f3;
        border-radius:8px;
        padding:12px 16px;
        text-align:left;
        font-size:18px;
        color:#444;
        font-weight:500;
        margin-bottom:24px;
        letter-spacing:0;
        font-family:'DM Sans',Arial,sans-serif;
      ">
        ${code}
      </div>

      <!-- Expiry -->
      <p style="font-size:13px;color:#666;margin-bottom:14px;">
        This code expires in 10 minutes.
      </p>

      <!-- Sign-off -->
      <p style="font-size:13px;color:#555;margin-bottom:4px;">
        Regards,<br/>
        Team Record
      </p>
      <a
        href="https://www.getrecord.in"
        style="color:#2b6cb0;font-size:13px;text-decoration:none;"
      >
        www.getrecord.in
      </a>

      <!-- Footer -->
      <div style="
        margin-top:28px;
        background:#f7f7f7;
        padding:16px;
        font-size:12px;
        color:#888;
        border-radius:4px;
      ">
        This is a mandatory "system notification" that you cannot unsubscribe from.
        These email alerts are essential to ensure the integrity, privacy, and
        security of Record users. By default, Record will send you emails related
        to system, privacy, and security matters.
      </div>
    </div>
  </div>
</body>
</html>
  `;
};

type AssessmentInviteTemplateInput = {
  candidateName:  string;
  assessmentName: string;
  assessmentType: string;
  jobTitle:       string;
  duration:       number;
  totalMarks:     number;
  passMarks:      number;
  difficulty:     string;
  assessmentUrl:  string;
};

export const assessmentInviteTemplate = ({
  candidateName,
  assessmentName,
  assessmentType,
  jobTitle,
  duration,
  totalMarks,
  passMarks,
  difficulty,
  assessmentUrl,
}: AssessmentInviteTemplateInput): string => {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Assessment Invitation</title>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet"/>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'DM Sans',Arial,sans-serif;">

  <div style="background:#f5f5f5;padding:40px 0;">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;padding:32px 28px;border-radius:6px;">

      <!-- Logo -->
      <div style="margin-bottom:24px;">
        <img
          src="https://storage.googleapis.com/record-logo/Record%20Logo.png"
          alt="Record"
          style="height:28px;"
        />
      </div>

      <!-- Greeting -->
      <p style="font-size:16px;color:#333;margin-bottom:6px;margin-top:0;font-weight:600;">
        Hi ${candidateName},
      </p>

      <!-- Subtitle -->
      <p style="color:#666;font-size:14px;margin-top:0;margin-bottom:24px;line-height:1.6;">
        You have been invited to take an assessment. Please review the details below and click the button to get started.
      </p>

      <!-- Assessment Details Card -->
      <div style="background:#f9f9f9;border-radius:8px;padding:20px 20px;margin-bottom:24px;border:1px solid #ebebeb;">
        <p style="font-size:15px;font-weight:600;color:#1a1a1a;margin:0 0 16px 0;">${assessmentName}</p>

        <table style="width:100%;border-collapse:collapse;">
          <tr>
            <td style="font-size:12px;color:#888;padding:4px 0;width:140px;">Type</td>
            <td style="font-size:13px;color:#333;padding:4px 0;font-weight:500;">${assessmentType}</td>
          </tr>
          <tr>
            <td style="font-size:12px;color:#888;padding:4px 0;">Job Title</td>
            <td style="font-size:13px;color:#333;padding:4px 0;font-weight:500;">${jobTitle}</td>
          </tr>
          <tr>
            <td style="font-size:12px;color:#888;padding:4px 0;">Duration</td>
            <td style="font-size:13px;color:#333;padding:4px 0;font-weight:500;">${duration} minutes</td>
          </tr>
          <tr>
            <td style="font-size:12px;color:#888;padding:4px 0;">Total Marks</td>
            <td style="font-size:13px;color:#333;padding:4px 0;font-weight:500;">${totalMarks}</td>
          </tr>
          <tr>
            <td style="font-size:12px;color:#888;padding:4px 0;">Pass Marks</td>
            <td style="font-size:13px;color:#333;padding:4px 0;font-weight:500;">${passMarks}</td>
          </tr>
          <tr>
            <td style="font-size:12px;color:#888;padding:4px 0;">Difficulty</td>
            <td style="font-size:13px;color:#333;padding:4px 0;font-weight:500;">${difficulty}</td>
          </tr>
        </table>
      </div>

      <!-- CTA Button -->
      <div style="margin-bottom:24px;">
        <a
          href="${assessmentUrl}"
          style="
            display:inline-block;
            padding:12px 28px;
            background-color:#ff5723;
            color:#ffffff;
            text-decoration:none;
            border-radius:8px;
            font-size:14px;
            font-weight:500;
          "
        >
          Start Assessment
        </a>
      </div>

      <!-- Note -->
      <p style="font-size:13px;color:#666;margin-bottom:24px;line-height:1.6;">
        If the button above doesn't work, copy and paste this link into your browser:<br/>
        <a href="${assessmentUrl}" style="color:#ff5723;font-size:12px;word-break:break-all;">${assessmentUrl}</a>
      </p>

      <!-- Regards -->
      <p style="font-size:13px;color:#555;margin-bottom:4px;">
        Regards,<br/>
        Team Record
      </p>
      <a href="https://www.getrecord.in" style="color:#2b6cb0;font-size:13px;text-decoration:none;">
        www.getrecord.in
      </a>

      <!-- Footer -->
      <div style="margin-top:28px;background:#f7f7f7;padding:16px;font-size:11px;color:#888;border-radius:4px;">
        This is a mandatory "system notification" that you cannot unsubscribe from.
        These email alerts are essential to ensure the integrity, privacy, and
        security of Record users.
      </div>

    </div>
  </div>
</body>
</html>
  `;
};

export const resetPasswordTemplate = (code: string, name: string = "User"): string => {
  return `
   <div style="
    background:#f5f5f5;
    padding:40px 0;
    font-family: Arial, sans-serif;
  ">

    <div style="
      max-width:520px;
      margin:0 auto;
      background:#ffffff;
      padding:32px 28px;
      border-radius:6px;
    ">

      <div style="text-align:center; margin-right:480px; margin-bottom:24px;">
        <img 
          src="https://storage.googleapis.com/record-logo/Record%20Logo.png"
          alt="Record"
          style="height:28px;"
        />
      </div>
     

      <!-- Greeting -->
      <p style="
        font-size:16px;
        color:#333;
        margin-bottom:6px;
      ">
        Hi there,
      </p>

      <!-- Subtitle -->
      <p style="
        color:#666;
        font-size:14px;
        margin-top:0;
        margin-bottom:24px;
      ">
        Enter this verification code to continue
      </p>

      <!-- Code Box -->
      <div style="
        display:inline-block;
        background:#f3f3f3;
        border-radius:8px;
        padding:12px 16px;
        text-align:left;
        font-size:18px;
        color:#444;
        font-weight:500;
        margin-bottom:24px;
        letter-spacing:0;
        font-family:'DM Sans',Arial,sans-serif;
      ">
        ${code}
      </div>

      <!-- Ignore text -->
      <p style="
        font-size:13px;
        color:#666;
        margin-bottom:24px;
      ">
        Please ignore this email if you weren't trying to reset your password.
      </p>

      <!-- Regards -->
      <p style="
        font-size:13px;
        color:#555;
        margin-bottom:4px;
      ">
        Regards,<br/>
        Team Record
      </p>

      <a 
        href="https://www.getrecord.in"
        style="
          color:#2b6cb0;
          font-size:13px;
          text-decoration:none;
        "
      >
        www.getrecord.in
      </a>

      <!-- Footer -->
      <div style="
        margin-top:28px;
        background:#f7f7f7;
        padding:16px;
        font-size:11px;
        color:#888;
        border-radius:4px;
      ">
        This is a mandatory "system notification" that you cannot unsubscribe from.
        These email alerts are essential to ensure the integrity, privacy, and
        security of Record users. By default, Record will send you emails related
        to system, privacy, and security matters.
      </div>

    </div>
  </div>
  `;
};
